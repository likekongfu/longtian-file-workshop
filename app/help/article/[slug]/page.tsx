import Link from "next/link";
import { notFound } from "next/navigation";
import { MdArrowBack, MdChevronRight, MdLightbulbOutline } from "react-icons/md";
import { getArticlesByCategory, getHelpArticle, getHelpCategory, helpArticles } from "@/lib/helpArticles";

export function generateStaticParams() {
  return helpArticles.map(article => ({ slug: article.slug }));
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getHelpArticle(slug);
  if (!article) notFound();
  const category = getHelpCategory(article.category);
  const relatedArticles = getArticlesByCategory(article.category).filter(item => item.slug !== article.slug).slice(0, 3);

  return <div className="mx-auto max-w-[920px] p-4 sm:p-6 lg:p-8">
    <Link href={`/help/${article.category}`} className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"><MdArrowBack />返回{category?.title || "帮助中心"}</Link>
    <article className="card mt-5 p-6 sm:p-8">
      <p className="text-sm font-semibold text-blue-600">{category?.title}</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{article.title}</h1>
      <p className="mt-4 border-l-4 border-blue-500 pl-4 leading-7 text-slate-600 dark:text-slate-300">{article.summary}</p>
      <div className="mt-8 space-y-5 text-sm leading-7 text-slate-600 dark:text-slate-300">
        {article.body.map((paragraph, index) => <p key={`${article.slug}-${index}`}>{paragraph}</p>)}
      </div>
      <div className="mt-8 rounded-2xl bg-blue-50 p-4 dark:bg-blue-950/30"><div className="flex gap-3"><MdLightbulbOutline className="mt-0.5 shrink-0 text-blue-600" size={21}/><div><h2 className="font-semibold text-slate-800 dark:text-slate-100">相关关键词</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{article.keywords.join("、")}</p></div></div></div>
    </article>
    {relatedArticles.length > 0 && <section className="card mt-6 p-5 sm:p-6"><h2 className="text-lg font-bold">同类文章</h2><div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">{relatedArticles.map(item => <Link key={item.slug} href={`/help/article/${item.slug}`} className="flex items-center justify-between gap-4 py-3 text-sm font-medium transition hover:text-blue-600"><span>{item.title}</span><MdChevronRight className="shrink-0" /></Link>)}</div></section>}
  </div>;
}
