const CHANGE_SECTION = /\b(?:added|breaking|changes?|features?|fix(?:ed|es)?|improv(?:ed|ements?)|new|security|what.s new)\b/i;
const SIGNIFICANT_SECTION = /\b(?:breaking|security)\b/i;
const OTHER_SECTION = /^(?:assets?|builds?|checksums?|contributors?|downloads?|full changelog|installation|known issues|platform build results|requirements?|sources?|verification)\b/i;
const CHANGE_TEXT = /^(?:add(?:ed)?|chang(?:e|ed)|feat|fix(?:ed)?|improv(?:e|ed)|new|remov(?:e|ed)|support(?:ed)?|updat(?:e|ed))\b/i;
const BOILERPLATE = /^(?:built:|checksums?:|full changelog|install these|not an official|report bugs|source:|windows launcher packages)/i;
const MAX_LENGTH = 160;

function plainText(markdown: string) {
  return markdown
    .replace(/!\[[^\]]*]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    .replace(/<https?:\/\/[^>]+>/g, "")
    .replace(/\s+by\s+@[\w-]+\s+in\s+https?:\/\/\S+.*$/i, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/[`]/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(text: string) {
  if (text.length <= MAX_LENGTH) return text;
  const boundary = text.lastIndexOf(" ", MAX_LENGTH);
  return text.slice(0, boundary > MAX_LENGTH / 2 ? boundary : MAX_LENGTH).trimEnd() + "…";
}

export function releaseHighlights(markdown: string): string[] {
  const candidates: { text: string; priority: number }[] = [];
  const seen = new Set<string>();
  let section = "";
  let fence = "";
  let pending = "";

  const add = (raw: string, bullet: boolean) => {
    const text = plainText(raw);
    if (!text || BOILERPLATE.test(text) || OTHER_SECTION.test(section)) return;
    const key = text.toLowerCase().replace(/[.!]+$/, "");
    if (seen.has(key)) return;
    seen.add(key);
    const priority = SIGNIFICANT_SECTION.test(section) ? 0
      : CHANGE_SECTION.test(section) || CHANGE_TEXT.test(text) ? 1
      : bullet ? 2 : 3;
    candidates.push({ text, priority });
  };

  const flush = () => {
    if (pending) add(pending, true);
    pending = "";
  };

  for (const source of markdown.split(/\r?\n/)) {
    const line = source.trim();
    const delimiter = line.match(/^(```+|~~~+)/)?.[1][0];
    if (delimiter) {
      flush();
      if (!fence || fence === delimiter) fence = fence ? "" : delimiter;
      continue;
    }
    if (fence) continue;

    const heading = line.match(/^#{1,6}\s+(.+)/);
    const bullet = line.match(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]]\s*)?(.+)/);
    if (heading) {
      flush();
      section = plainText(heading[1]);
    } else if (bullet) {
      flush();
      pending = bullet[1];
    } else if (pending && /^\s{2,}\S/.test(source)) {
      pending += " " + line;
    } else {
      flush();
      if (line && !line.startsWith(">")) add(line, false);
    }
  }
  flush();

  return candidates.sort((a, b) => a.priority - b.priority).slice(0, 3).map(({ text }) => shorten(text));
}
