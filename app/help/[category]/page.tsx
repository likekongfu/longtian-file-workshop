import Link from "next/link";
import { notFound } from "next/navigation";
import { MdArrowBack, MdChevronRight, MdHelpOutline } from "react-icons/md";
import { getArticlesByCategory, getHelpCategory, helpCategories } from "@/lib/helpArticles";

export function generateStaticParams() {
  return helpCategories.map(category => ({ category: category.slug }));
}

export default async function HelpCategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category: categorySlug } = await params;
  const category = getHelpCategory(categorySlug);
  if (!category) notFound();
  const articles = getArticlesByCategory(category.slug);

  return <div className="mx-auto max-w-[1120px] p-4 sm:p-6 lg:p-8">
    <Link href="/help" className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"><MdArrowBack />返回帮助中心</Link>
    <section className="mt-5 rounded-3xl bg-gradient-to-r from-blue-600 to-violet-600 p-6 text-white shadow-xl shadow-blue-200/40 dark:shadow-none sm:p-8">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><MdHelpOutline size={28} /></span>
      <h1 className="mt-4 text-3xl font-extrabold">{category.title}</h1>
      <p className="mt-2 text-sm text-blue-50 sm:text-base">{category.description}</p>
    </section>
    <section className="card mt-6 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">全部文章</h2><span className="text-sm text-slate-500">{articles.length} 篇</span></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {articles.map(article => <Link key={article.slug} href={`/help/article/${article.slug}`} className="group rounded-2xl border border-slate-200 p-5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-700 dark:hover:border-blue-700">
          <h3 className="font-bold group-hover:text-blue-600">{article.title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{article.summary}</p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-600">查看详情 <MdChevronRight className="transition group-hover:translate-x-1" /></span>
        </Link>)}
      </div>
    </section>
  </div>;
}
