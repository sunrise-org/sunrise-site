import Link from "@/components/link";
import { pageMetadata } from "@/components/site";
import { getNews, newsDate } from "@/lib/news";

export const metadata = pageMetadata({
  title: "News · Sunrise",
  description: "What's new in Sunrise: launches, big additions and changes worth knowing, newest first.",
  path: "/news",
});

export default async function NewsPage() {
  const posts = await getNews();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <p className="text-sm font-medium text-muted">News</p>
      <h1 className="mt-4 font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
        <span className="block">What&apos;s new</span>
        <span className="block pb-1 text-accent">in Sunrise.</span>
      </h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
        Launches, big additions and changes worth knowing, newest first. Follow along with the{" "}
        <a href="/news/feed.xml" className="sun-link text-accent-ink">RSS feed</a>.
      </p>
      <ol className="mt-12 space-y-5">
        {posts.map((post, i) => (
          <li key={post.slug} data-cat-visit={i === 0 ? "peek" : undefined} className="relative">
            <Link href={`/news/${post.slug}`} className="glass-panel soft-press block rounded-2xl border border-line/60 px-6 py-6 sm:px-8 sm:py-7">
              <time dateTime={post.date} className="text-sm text-muted">{newsDate(post.date)}</time>
              <h2 className="mt-2 font-display text-[1.6rem] leading-tight font-semibold tracking-[-0.02em] text-foreground">{post.title}</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-muted">{post.summary}</p>
              <span className="mt-4 inline-block text-sm font-medium text-accent-ink">Read the post →</span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
