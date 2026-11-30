"use client";

import { useEffect, useRef } from "react";
import { UPSTREAM_URL } from "@/components/links";

const LETTER_INTERVAL = 7;
const PARAGRAPH_PAUSE = 100;

function typedText(text: string, start: number, linked = false) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {Array.from(text.matchAll(/\s+|\S+/gu), ({ 0: part, index }) => {
          if (/^\s/u.test(part)) return part;
          const offset = start + index;
          return (
            <span className="inline-block" key={index}>
              {Array.from(part, (letter, letterIndex) => (
                <span
                  key={letterIndex}
                  data-type-letter={(offset + letterIndex) * LETTER_INTERVAL}
                  className={linked ? "underline decoration-white/25 underline-offset-4" : undefined}
                >
                  {letter}
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </>
  );
}

export function AboutIntro({ lead, fork, newTab }: { lead: string; fork: string; newTab: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const forkParts = fork.split(/<upstream>(.*?)<\/upstream>/u);
  const forkStart = lead.length + Math.ceil(PARAGRAPH_PAUSE / LETTER_INTERVAL);

  useEffect(() => {
    const intro = ref.current;
    if (!intro || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (intro.dataset.typing === "complete") return;

    intro.dataset.typing = "waiting";
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (intro.dataset.typing !== "waiting") return;

      const letters = Array.from(intro.querySelectorAll<HTMLElement>("[data-type-letter]"));
      const start = performance.now();
      let next = 0;
      intro.dataset.typing = "running";
      const reveal = (now: number) => {
        if (intro.dataset.typing !== "running") return;
        while (next < letters.length && Number(letters[next].dataset.typeLetter) <= now - start) {
          letters[next].dataset.typed = "";
          next++;
        }
        if (next === letters.length) intro.dataset.typing = "complete";
        else frame = requestAnimationFrame(reveal);
      };
      frame = requestAnimationFrame(reveal);
    }, { threshold: 0.2 });
    observer.observe(intro);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="about-intro" onFocus={() => {
      if (ref.current) ref.current.dataset.typing = "complete";
    }}>
      <p className="text-lg leading-relaxed text-pretty text-muted">{typedText(lead, 0)}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-pretty text-white/55">
        {forkParts.map((part, index) => {
          const start = forkParts.slice(0, index).reduce((length, current) => length + current.length, forkStart);
          return index % 2 ? (
            <a key={index} href={UPSTREAM_URL} target="_blank" rel="noreferrer" className="transition-colors hover:text-white">
              {typedText(part, start, true)}
              <span className="sr-only"> {newTab}</span>
            </a>
          ) : <span key={index}>{typedText(part, start)}</span>;
        })}
      </p>
    </div>
  );
}
