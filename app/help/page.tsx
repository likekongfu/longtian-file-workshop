"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  MdApps,
  MdAutoAwesome,
  MdChevronRight,
  MdCloudQueue,
  MdDescription,
  MdHelpOutline,
  MdImage,
  MdMailOutline,
  MdOutlineSchool,
  MdPictureAsPdf,
  MdPlayCircleOutline,
  MdSearch,
  MdSupportAgent,
} from "react-icons/md";
import { IconType } from "react-icons";
import {
  HelpCategory,
  getArticlesByCategory,
  getFaqArticles,
  helpCategories,
  searchHelpArticles,
} from "@/lib/helpArticles";

const categoryIcons: Record<HelpCategory["icon"], IconType> = {
  ai: MdAutoAwesome,
  pdf: MdPictureAsPdf,
  image: MdImage,
  storage: MdCloudQueue,
  other: MdApps,
};

const colorStyles: Record<HelpCategory["color"], string> = {
  violet: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  green: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  blue: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
};

function HelpIllustration() {
  return <div aria-hidden="true" className="relative hidden h-44 min-w-[380px] flex-1 lg:block">
    <div className="absolute left-1/2 top-1/2 h-32 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-100/70 blur-2xl dark:bg-blue-900/20" />
    <div className="absolute left-1/2 top-1/2 grid h-28 w-28 -translate-x-1/2 -translate-y-1/2 -rotate-6 place-items-center rounded-[30px] bg-gradient-to-br from-blue-400 to-blue-700 text-7xl font-black text-white shadow-2xl shadow-blue-300/60 dark:shadow-none">?</div>
    <span className="absolute left-[16%] top-12 grid h-12 w-12 -rotate-12 place-items-center rounded-xl bg-white text-sky-500 shadow-lg dark:bg-slate-800"><MdPlayCircleOutline size={27}/></span>
    <span className="absolute bottom-5 left-[25%] grid h-12 w-16 rotate-6 place-items-center rounded-xl bg-blue-100 text-blue-500 shadow-lg dark:bg-blue-950"><MdDescription size={28}/></span>
    <span className="absolute right-[19%] top-10 grid h-14 w-14 rotate-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-300 to-blue-600 text-white shadow-lg"><MdHelpOutline size={31}/></span>
  </div>;
}

export default function HelpPage() {
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const keyword = query.trim();
  const searchResults = useMemo(() => searchHelpArticles(keyword), [keyword]);
  const faqResults = useMemo(() => {
    const matched = new Set(searchResults.map(article => article.slug));
    return getFaqArticles().filter(article => !keyword || matched.has(article.slug));
  }, [keyword, searchResults]);

  return <div className="mx-auto max-w-[1480px] p-4 sm:p-6 lg:p-8">
    <section className="flex min-h-[210px] items-center justify-between gap-8 rounded-3xl bg-gradient-to-r from-transparent via-blue-50/30 to-blue-50/80 px-2 sm:px-4 dark:via-blue-950/10 dark:to-blue-950/30">
      <div className="w-full max-w-xl">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">帮助中心</h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">为您提供详细的使用指南和常见问题解答</p>
        <label className="mt-7 flex h-14 items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 shadow-sm focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:ring-blue-950">
          <input value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" placeholder="搜索问题或关键词..." />
          <MdSearch className="text-slate-500" size={24} />
        </label>
      </div>
      <HelpIllustration />
    </section>

    <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,.95fr)]">
      <div className="space-y-5">
        {!keyword ? <section className="card p-5">
          <h2 className="text-lg font-bold">使用指南</h2>
          <div className="mt-4 grid auto-rows-fr gap-4 md:grid-cols-2 lg:grid-cols-3">
            {helpCategories.map(category => {
              const Icon = categoryIcons[category.icon];
              const count = getArticlesByCategory(category.slug).length;
              return <Link href={`/help/${category.slug}`} key={category.slug} className="group flex min-h-[168px] h-full flex-col rounded-2xl border border-slate-200 p-4 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg dark:border-slate-700 dark:hover:border-blue-700">
                <span className={`grid h-11 w-11 place-items-center rounded-xl ${colorStyles[category.color]}`}><Icon size={25} /></span>
                <h3 className="mt-3 font-bold">{category.title}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{category.description}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-blue-600">{count} 个问题 <MdChevronRight className="transition group-hover:translate-x-1" /></span>
              </Link>;
            })}
          </div>
        </section> : <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">搜索结果</h2><span className="text-sm text-slate-500">找到 {searchResults.length} 条相关内容</span></div>
          {searchResults.length > 0 ? <div className="mt-4 space-y-3">{searchResults.map(article => <Link key={article.slug} href={`/help/article/${article.slug}`} className="block rounded-xl border border-slate-200 p-4 transition hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700 dark:hover:border-blue-700 dark:hover:bg-blue-950/20"><p className="text-xs font-medium text-blue-600">{helpCategories.find(category => category.slug === article.category)?.title}</p><h3 className="mt-1 font-semibold">{article.title}</h3><p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{article.summary}</p></Link>)}</div> : <div className="py-14 text-center text-sm text-slate-500"><MdSearch className="mx-auto mb-2" size={30}/>没有找到相关问题，请尝试更换关键词。</div>}
        </section>}

        <section className="card grid overflow-hidden md:grid-cols-2">
          <div className="flex min-h-[250px] flex-col p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-bold"><span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdOutlineSchool size={22}/></span>新手入门</h2>
            <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <li>•　<Link href="/pdf-tools" className="hover:text-blue-600 hover:underline">如何上传和处理文件</Link></li>
              <li>•　<Link href="/history" className="hover:text-blue-600 hover:underline">如何查看和管理历史记录</Link></li>
              <li>•　<Link href="/favorites" className="hover:text-blue-600 hover:underline">如何收藏常用处理结果</Link></li>
            </ul>
            <Link href="/help/file-storage" className="mt-auto flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-blue-600 transition hover:bg-blue-50 dark:border-slate-700 dark:hover:bg-blue-950/30">查看新手指南 <MdChevronRight /></Link>
          </div>
          <div className="flex min-h-[250px] flex-col border-t border-slate-200 p-5 sm:p-6 md:border-l md:border-t-0 dark:border-slate-700">
            <h2 className="flex items-center gap-2 font-bold"><span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15"><MdSupportAgent size={22}/></span>联系客服</h2>
            <p className="ml-11 mt-1 text-xs text-slate-500">如果您遇到其他问题，可以通过邮件联系我们</p>
            <div className="mt-4 text-sm text-slate-600 dark:text-slate-300"><a href="mailto:2256498040@qq.com" className="flex items-center gap-3 hover:text-blue-600"><MdMailOutline/>邮件支持：2256498040@qq.com</a></div>
            <a href="mailto:2256498040@qq.com" className="mt-auto flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-blue-600 transition hover:bg-blue-50 dark:border-slate-700 dark:hover:bg-blue-950/30">立即联系 <MdChevronRight /></a>
          </div>
        </section>
      </div>

      <section className="card overflow-hidden p-5 xl:sticky xl:top-20">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold">常见问题</h2><button onClick={() => setQuery("")} className="text-sm font-semibold text-blue-600">查看全部 <MdChevronRight className="inline" /></button></div>
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {faqResults.map(article => {
            const open = openFaq === article.slug;
            return <button key={article.slug} onClick={() => setOpenFaq(open ? null : article.slug)} className="flex w-full gap-3 py-4 text-left">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-blue-600 dark:bg-blue-500/15">Q</span>
              <span className="min-w-0 flex-1"><b className="block text-sm">{article.title}</b>{open && <span className="mt-2 block text-xs leading-5 text-slate-500 dark:text-slate-400">{article.body[0]}</span>}</span>
              <MdChevronRight className={`mt-2 shrink-0 text-slate-400 transition ${open ? "rotate-90" : ""}`} />
            </button>;
          })}
          {faqResults.length === 0 && <div className="py-14 text-center text-sm text-slate-500"><MdSearch className="mx-auto mb-2" size={30}/>没有找到相关问题</div>}
        </div>
        <button onClick={() => setQuery("")} className="mt-3 h-11 w-full rounded-xl border border-slate-200 text-sm font-semibold text-blue-600 transition hover:bg-blue-50 dark:border-slate-700 dark:hover:bg-blue-950/30">查看所有问题 <MdChevronRight className="inline" /></button>
      </section>
    </div>
  </div>;
}
