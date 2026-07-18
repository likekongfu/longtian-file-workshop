"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MdDescription, MdHistory, MdImage, MdOpenInNew, MdPictureAsPdf, MdVideoFile } from "react-icons/md";
import type { IconType } from "react-icons";
import type { ProcessingHistoryRecord } from "@/lib/processingHistory";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";

const categoryStyle: Record<string, { icon: IconType; color: string; tag: string }> = {
  ai: { icon: MdDescription, color: "bg-violet-500", tag: "bg-violet-50 text-violet-600 dark:bg-violet-500/10" },
  document: { icon: MdDescription, color: "bg-blue-500", tag: "bg-blue-50 text-blue-600 dark:bg-blue-500/10" },
  pdf: { icon: MdPictureAsPdf, color: "bg-blue-500", tag: "bg-blue-50 text-blue-600 dark:bg-blue-500/10" },
  image: { icon: MdImage, color: "bg-emerald-500", tag: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" },
  video: { icon: MdVideoFile, color: "bg-orange-500", tag: "bg-orange-50 text-orange-600 dark:bg-orange-500/10" },
};

function formatSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatTime(timestamp: number) {
  const date = new Date(timestamp * 1000);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.round((date.getTime() - Date.now()) / 60000);
  const formatter = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" });
  if (Math.abs(minutes) < 1) return "刚刚";
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  const days = Math.round(hours / 24);
  return Math.abs(days) < 7 ? formatter.format(days, "day") : date.toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
}

export function RecentFiles() {
  const [items, setItems] = useState<ProcessingHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"ready" | "unauthorized" | "error">("ready");
  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/processing-history?limit=4`, { credentials: "include", cache: "no-store" });
      if (response.status === 401) { setItems([]); setStatus("unauthorized"); return; }
      const payload = await response.json().catch(() => ({})) as { history?: ProcessingHistoryRecord[] };
      if (!response.ok) throw new Error("history unavailable");
      setItems(payload.history || []); setStatus("ready");
    } catch { setItems([]); setStatus("error"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void loadHistory();
    const refresh = () => { if (document.visibilityState === "visible") void loadHistory(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("processing-history-updated", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("processing-history-updated", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [loadHistory]);

  return <section className="card min-w-0 p-4 sm:p-5">
    <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-bold">最近使用</h2><Link href="/history" className="text-xs font-semibold text-blue-600">查看全部 →</Link></div>
    {loading && <div className="space-y-2 py-2">{[0, 1, 2].map(item => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}</div>}
    {!loading && status === "unauthorized" && <EmptyState text="登录后可查看真实文件处理记录" />}
    {!loading && status === "error" && <EmptyState text="最近使用记录暂时无法加载" />}
    {!loading && status === "ready" && items.length === 0 && <EmptyState text="暂无文件处理记录" />}
    {!loading && items.length > 0 && <div>{items.map(item => {
      const style = categoryStyle[item.category] || categoryStyle.document; const Icon = style.icon;
      return <div key={item.id} className="flex items-center gap-3 border-t border-slate-100 py-2.5 first:border-0 dark:border-slate-800">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white ${style.color}`}><Icon size={20}/></span>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium" title={item.source_filename}>{item.source_filename}</p><p className="text-[11px] text-slate-400 sm:hidden">{formatSize(item.source_file_size)} · {formatTime(item.created_at)}</p></div>
        <span className="hidden w-20 text-xs text-slate-500 sm:block">{formatSize(item.source_file_size)}</span>
        <span className={`hidden max-w-32 truncate rounded-md px-2 py-1 text-[11px] font-medium md:block ${style.tag}`}>{item.tool_label}</span>
        <time className="hidden w-20 text-right text-xs text-slate-400 lg:block">{formatTime(item.created_at)}</time>
        <Link href="/history" aria-label={`查看 ${item.source_filename} 的处理记录`} className="text-slate-400 transition hover:text-blue-500"><MdOpenInNew size={18}/></Link>
      </div>;
    })}</div>}
  </section>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="grid min-h-52 place-items-center rounded-2xl border-2 border-dashed border-slate-100 text-center dark:border-slate-800"><div><MdHistory className="mx-auto text-slate-300 dark:text-slate-600" size={34}/><p className="mt-2 text-sm text-slate-400">{text}</p></div></div>;
}
