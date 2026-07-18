"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { IconType } from "react-icons";
import {
  MdAutoAwesome,
  MdChevronLeft,
  MdChevronRight,
  MdDescription,
  MdFilterList,
  MdGridView,
  MdImage,
  MdMoreHoriz,
  MdPictureAsPdf,
  MdSearch,
  MdShare,
  MdStar,
  MdVideoFile,
  MdViewList,
  MdVisibility,
} from "react-icons/md";
import { FAVORITES_UPDATED_EVENT, readFavorites, toggleFavorite, type FavoriteEntry } from "@/lib/favorites";
import type { ProcessingHistoryRecord } from "@/lib/processingHistory";
import { DEFAULT_USER_PREFERENCES, readUserPreferences, type FilePreviewMode, USER_PREFERENCES_UPDATED_EVENT } from "@/lib/userPreferences";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";
type CategoryFilter = "all" | "pdf" | "image" | "ai";
type ViewMode = "grid" | "list";

const categoryVisual: Record<string, { icon: IconType; color: string; label: string }> = {
  pdf: { icon: MdPictureAsPdf, color: "bg-red-50 text-red-500 dark:bg-red-950/30", label: "PDF" },
  image: { icon: MdImage, color: "bg-emerald-50 text-emerald-500 dark:bg-emerald-950/30", label: "图片" },
  ai: { icon: MdAutoAwesome, color: "bg-violet-50 text-violet-500 dark:bg-violet-950/30", label: "AI 处理" },
  video: { icon: MdVideoFile, color: "bg-orange-50 text-orange-500 dark:bg-orange-950/30", label: "视频" },
  document: { icon: MdDescription, color: "bg-blue-50 text-blue-500 dark:bg-blue-950/30", label: "文档" },
};

function formatBytes(bytes: number) {
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
}

function formatTime(seconds: number) {
  return new Date(seconds * 1000).toLocaleString("zh-CN", { hour12: false }).replaceAll("/", "-");
}

function badgeColor(category: string) {
  return category === "image" ? "bg-blue-50 text-blue-600" : category === "ai" ? "bg-violet-50 text-violet-600" : category === "video" ? "bg-orange-50 text-orange-600" : "bg-emerald-50 text-emerald-600";
}

export default function FavoritesPage() {
  const [records, setRecords] = useState<ProcessingHistoryRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteEntry[]>([]);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [completedOnly, setCompletedOnly] = useState(false);
  const [sort, setSort] = useState<"newest" | "oldest" | "name">("newest");
  const [view, setView] = useState<ViewMode>("grid");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_USER_PREFERENCES.pageSize);
  const [previewMode, setPreviewMode] = useState<FilePreviewMode>(DEFAULT_USER_PREFERENCES.filePreviewMode);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const syncFavorites = () => setFavorites(readFavorites());
    syncFavorites();
    window.addEventListener(FAVORITES_UPDATED_EVENT, syncFavorites);
    fetch(`${API_BASE}/auth/processing-history?limit=1000`, { credentials: "include", cache: "no-store" })
      .then(async response => {
        const payload = await response.json().catch(() => ({})) as { detail?: string; history?: ProcessingHistoryRecord[] };

        if (response.status === 401) {
          setAuthRequired(true);
          setRecords([]);
          setError("");
          return;
        }

        if (!response.ok) throw new Error(payload.detail || "收藏夹加载失败");

        setAuthRequired(false);
        setError("");
        setRecords(payload.history || []);
      })
      .catch(exception => {
        setAuthRequired(false);
        setError(exception instanceof Error ? exception.message : "收藏夹加载失败");
      })
      .finally(() => setLoading(false));
    return () => window.removeEventListener(FAVORITES_UPDATED_EVENT, syncFavorites);
  }, []);

  useEffect(() => {
    const syncPreferences = () => {
      const preferences = readUserPreferences();
      setPageSize(preferences.pageSize);
      setPreviewMode(preferences.filePreviewMode);
    };
    syncPreferences();
    window.addEventListener(USER_PREFERENCES_UPDATED_EVENT, syncPreferences);
    return () => window.removeEventListener(USER_PREFERENCES_UPDATED_EVENT, syncPreferences);
  }, []);

  const favoriteTime = useMemo(() => new Map(favorites.map(item => [item.id, item.favoritedAt])), [favorites]);
  const items = useMemo(() => records.filter(item => favoriteTime.has(item.id)), [records, favoriteTime]);
  const counts = useMemo(() => ({
    all: items.length,
    pdf: items.filter(item => item.category === "pdf").length,
    image: items.filter(item => item.category === "image").length,
    ai: items.filter(item => item.category === "ai").length,
  }), [items]);
  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return items
      .filter(item => category === "all" || item.category === category)
      .filter(item => !completedOnly || item.status === "completed")
      .filter(item => !keyword || `${item.source_filename} ${item.output_filename || ""} ${item.tool_label}`.toLowerCase().includes(keyword))
      .sort((a, b) => sort === "name" ? a.source_filename.localeCompare(b.source_filename, "zh-CN") : sort === "oldest" ? (favoriteTime.get(a.id) || 0) - (favoriteTime.get(b.id) || 0) : (favoriteTime.get(b.id) || 0) - (favoriteTime.get(a.id) || 0));
  }, [items, category, completedOnly, query, sort, favoriteTime]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => setPage(1), [category, completedOnly, query, sort, pageSize]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  const remove = (id: string) => setFavorites(toggleFavorite(id));
  const share = async (item: ProcessingHistoryRecord) => {
    const text = item.output_url || item.output_filename || item.source_filename;
    if (navigator.share) await navigator.share({ title: item.source_filename, text, url: item.output_url || undefined }).catch(() => undefined);
    else await navigator.clipboard.writeText(text);
  };
  const tabs: { key: CategoryFilter; label: string; icon: IconType; tone: string }[] = [
    { key: "all", label: "全部", icon: MdStar, tone: "bg-blue-50 text-blue-600" },
    { key: "pdf", label: "PDF 文档", icon: MdPictureAsPdf, tone: "bg-red-50 text-red-500" },
    { key: "image", label: "图片", icon: MdImage, tone: "bg-blue-50 text-blue-500" },
    { key: "ai", label: "AI 处理结果", icon: MdAutoAwesome, tone: "bg-violet-50 text-violet-500" },
  ];

  return <div className="mx-auto max-w-[1320px] p-4 sm:p-8">
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-7 py-10 text-white shadow-lg shadow-indigo-200/40 dark:shadow-none sm:px-9">
      <MdStar className="absolute left-8 top-5 text-white/15" size={42}/>
      <div className="relative z-10"><h1 className="text-3xl font-extrabold">收藏夹</h1><p className="mt-3 text-blue-100">集中查看你收藏的文件和处理结果</p></div>
      <div className="absolute -bottom-8 right-10 hidden h-32 w-52 rounded-3xl bg-blue-400/50 shadow-2xl sm:block"><div className="absolute -top-7 left-8 h-12 w-24 rotate-12 rounded-2xl bg-violet-300/40"/><span className="absolute right-5 top-7 grid h-16 w-16 place-items-center rounded-full bg-orange-200/90 text-white shadow-lg"><MdStar size={38}/></span></div>
    </section>

    <section className="mt-6 flex flex-col gap-4 xl:flex-row xl:items-center">
      <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{tabs.map(tab => <button key={tab.key} onClick={() => setCategory(tab.key)} className={`flex items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left transition dark:bg-slate-900 ${category === tab.key ? "border-blue-500 ring-1 ring-blue-500" : "border-slate-200 hover:border-blue-300 dark:border-slate-700"}`}><span className={`grid h-9 w-9 place-items-center rounded-xl ${tab.tone}`}><tab.icon size={20}/></span><span><b className={category === tab.key ? "text-blue-600" : ""}>{tab.label}</b><small className="mt-0.5 block text-slate-400">{counts[tab.key]}</small></span></button>)}</div>
      <div className="flex gap-3"><label className="relative min-w-0 flex-1 xl:w-72"><MdSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索文件名称或内容..." className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900"/></label><button onClick={() => setCompletedOnly(value => !value)} className={`inline-flex h-12 items-center gap-2 rounded-xl border px-4 text-sm font-medium ${completedOnly ? "border-blue-500 bg-blue-50 text-blue-600" : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"}`}><MdFilterList size={20}/>筛选</button></div>
    </section>

    <section className="card mt-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl font-bold">{tabs.find(tab => tab.key === category)?.label}（{filtered.length}）</h2><div className="flex items-center gap-3"><select value={sort} onChange={event => setSort(event.target.value as typeof sort)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none dark:border-slate-700 dark:bg-slate-900"><option value="newest">按收藏时间</option><option value="oldest">最早收藏</option><option value="name">按文件名称</option></select><div className="flex rounded-xl border border-slate-200 p-1 dark:border-slate-700"><button onClick={() => setView("grid")} aria-label="网格视图" className={`grid h-8 w-8 place-items-center rounded-lg ${view === "grid" ? "bg-blue-50 text-blue-600" : "text-slate-400"}`}><MdGridView/></button><button onClick={() => setView("list")} aria-label="列表视图" className={`grid h-8 w-8 place-items-center rounded-lg ${view === "list" ? "bg-blue-50 text-blue-600" : "text-slate-400"}`}><MdViewList/></button></div></div></div>

      {loading && <div className="py-20 text-center text-sm text-slate-400">正在加载收藏夹…</div>}
      {!loading && authRequired && <div className="py-20 text-center"><MdStar className="mx-auto text-slate-200" size={58}/><h3 className="mt-3 font-bold">登录后查看收藏内容</h3><p className="mt-2 text-sm text-slate-400">登录后可查看和管理已收藏的文件及处理结果，请点击右上角登录。</p></div>}
      {!loading && !authRequired && error && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">{error}</div>}
      {!loading && !authRequired && !error && items.length === 0 && <div className="py-20 text-center"><MdStar className="mx-auto text-slate-200" size={58}/><h3 className="mt-3 font-bold">收藏夹还是空的</h3><p className="mt-2 text-sm text-slate-400">在历史记录中点击星标，即可把真实处理记录收藏到这里。</p><Link href="/history" className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">前往历史记录</Link></div>}
      {!loading && !authRequired && !error && items.length > 0 && visible.length === 0 && <div className="py-20 text-center text-sm text-slate-400">没有符合当前筛选条件的收藏</div>}

      {view === "grid" ? <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">{visible.map(item => {
        const visual = categoryVisual[item.category] || categoryVisual.document; const Icon = visual.icon;
        const expired = !!item.output_expires_at && item.output_expires_at <= Math.floor(Date.now() / 1000);
        return <article key={item.id} className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900"><div className="flex items-start gap-3"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${visual.color}`}><Icon size={24}/></span><div className="min-w-0 flex-1"><h3 className="truncate font-bold" title={item.source_filename}>{item.source_filename}</h3><p className="mt-1 truncate text-xs text-slate-400">{visual.label} · {formatBytes(item.source_file_size)}</p></div><button onClick={() => remove(item.id)} aria-label="取消收藏" className="text-amber-400"><MdStar size={22}/></button></div><span className={`mt-4 inline-flex rounded-lg px-2.5 py-1 text-xs font-medium ${badgeColor(item.category)}`}>{item.tool_label}</span><p className="mt-4 text-xs text-slate-400">{formatTime(favoriteTime.get(item.id) || item.created_at)} 收藏</p><div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-slate-500 dark:border-slate-800">{item.output_url && !expired ? <a href={item.output_url} target={previewMode === "new-tab" ? "_blank" : undefined} rel={previewMode === "new-tab" ? "noreferrer" : undefined} download={previewMode === "download" ? item.output_filename || true : undefined} aria-label="查看结果" className="rounded-lg p-1.5 hover:bg-blue-50 hover:text-blue-600"><MdVisibility size={20}/></a> : <span className="p-1.5 text-slate-300"><MdVisibility size={20}/></span>}<button onClick={() => void share(item)} aria-label="分享" className="rounded-lg p-1.5 hover:bg-blue-50 hover:text-blue-600"><MdShare size={20}/></button><button onClick={() => remove(item.id)} aria-label="更多操作" className="rounded-lg p-1.5 hover:bg-red-50 hover:text-red-500"><MdMoreHoriz size={21}/></button></div></article>;
      })}</div> : <div className="mt-6 space-y-3">{visible.map(item => { const visual = categoryVisual[item.category] || categoryVisual.document; const Icon = visual.icon; return <article key={item.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><span className={`grid h-11 w-11 place-items-center rounded-xl ${visual.color}`}><Icon size={23}/></span><div className="min-w-0 flex-1"><h3 className="truncate font-bold">{item.source_filename}</h3><p className="mt-1 text-xs text-slate-400">{formatBytes(item.source_file_size)} · {item.tool_label}</p></div><time className="text-xs text-slate-400">{formatTime(favoriteTime.get(item.id) || item.created_at)}</time><button onClick={() => void share(item)} className="p-2 text-slate-400 hover:text-blue-600"><MdShare size={20}/></button><button onClick={() => remove(item.id)} className="p-2 text-amber-400"><MdStar size={21}/></button></article>; })}</div>}

      {filtered.length > pageSize && <div className="mt-8 flex items-center justify-center gap-2"><button disabled={page === 1} onClick={() => setPage(value => value - 1)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 disabled:opacity-30"><MdChevronLeft/></button>{Array.from({ length: pageCount }, (_, index) => index + 1).map(value => <button key={value} onClick={() => setPage(value)} className={`h-9 min-w-9 rounded-lg text-sm ${page === value ? "bg-blue-100 font-semibold text-blue-600" : "text-slate-500"}`}>{value}</button>)}<button disabled={page === pageCount} onClick={() => setPage(value => value + 1)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 disabled:opacity-30"><MdChevronRight/></button></div>}
    </section>
  </div>;
}
