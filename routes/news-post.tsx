import Link from "@/components/link";
import { markdown } from "@/components/docs-markdown";
import { DocsProse } from "@/components/docs-page-tools";
import type { Metadata } from "@/lib/head";
import { notFound } from "@/lib/navigation";
import { pageMetadata } from "@/components/site";
import { getNews, newsDate } from "@/lib/news";

type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
  return (await getNews()).map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = (await getNews()).find((p) => p.slug === slug);
  if (!post) return { title: "News · Sunrise" };
  return pageMetadata({ title: `${post.title} · Sunrise news`, description: post.summary, path: `/news/${post.slug}`, type: "article" });
}

export default async function NewsPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = (await getNews()).find((p) => p.slug === slug);
  if (!post) notFound();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <Link href="/news" className="text-sm font-medium text-muted transition-colors hover:text-foreground">
        ← All news
      </Link>
      <article className="mt-5">
        <time dateTime={post.date} className="text-sm text-muted">{newsDate(post.date)}</time>
        <h1 className="mt-3 font-display text-[clamp(2.1rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-foreground">{post.title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">{post.summary}</p>
        <div className="mt-8">
          <DocsProse html={markdown(post.body)} />
        </div>
      </article>
    </main>
  );
}
