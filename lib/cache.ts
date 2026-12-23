// What next/cache's "use cache" gave the loaders: one answer per arguments for the life of the process (a build, or a page in the browser).
const answers = new Map<string, Promise<unknown>>();

export function cached<A extends unknown[], R>(name: string, load: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return (...args: A) => {
    const key = `${name}:${JSON.stringify(args)}`;
    let answer = answers.get(key) as Promise<R> | undefined;
    if (!answer) {
      answer = load(...args);
      answers.set(key, answer);
      // A failure isn't an answer: the next call tries again.
      answer.catch(() => answers.delete(key));
    }
    return answer;
  };
}
