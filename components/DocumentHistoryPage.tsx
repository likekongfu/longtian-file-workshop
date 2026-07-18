"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  MdArrowBack,
  MdChevronLeft,
  MdChevronRight,
  MdDeleteOutline,
  MdDescription,
  MdDownload,
  MdHistory,
  MdImage,
  MdPictureAsPdf,
  MdStar,
  MdStarBorder,
  MdVideoFile,
} from "react-icons/md";
import type { IconType } from "react-icons";
import {
  deleteProcessingHistory,
  type ProcessingHistoryRecord,
} from "@/lib/processingHistory";
import { readFavorites, toggleFavorite } from "@/lib/favorites";
import { DEFAULT_USER_PREFERENCES, readUserPreferences, type FilePreviewMode, USER_PREFERENCES_UPDATED_EVENT } from "@/lib/userPreferences";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";

const categoryStyle: Record<string, { icon: IconType; color: string }> = {
  ai: {
    icon: MdDescription,
    color: "bg-violet-100 text-violet-600 dark:bg-violet-950/40",
  },
  document: {
    icon: MdDescription,
    color: "bg-blue-100 text-blue-600 dark:bg-blue-950/40",
  },
  pdf: {
    icon: MdPictureAsPdf,
    color: "bg-blue-100 text-blue-600 dark:bg-blue-950/40",
  },
  image: {
    icon: MdImage,
    color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40",
  },
  video: {
    icon: MdVideoFile,
    color: "bg-orange-100 text-orange-600 dark:bg-orange-950/40",
  },
};

function formatBytes(bytes: number) {
  return bytes < 1048576
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1048576).toFixed(2)} MB`;
}

export function DocumentHistoryPage() {
  const [items, setItems] = useState<ProcessingHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needLogin, setNeedLogin] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState(DEFAULT_USER_PREFERENCES.pageSize);
  const [previewMode, setPreviewMode] = useState<FilePreviewMode>(DEFAULT_USER_PREFERENCES.filePreviewMode);
  const [page, setPage] = useState(1);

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

  useEffect(() => {
    setFavoriteIds(new Set(readFavorites().map(item => item.id)));

    let active = true;

    fetch(`${API_BASE}/auth/processing-history?limit=1000`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async response => {
        const payload = (await response.json().catch(() => ({}))) as {
          detail?: string;
          history?: ProcessingHistoryRecord[];
        };

        if (!active) return;

        if (response.status === 401) {
          setNeedLogin(true);
          setItems([]);
          setError("");
          return;
        }

        if (!response.ok) {
          throw new Error(payload.detail || "历史记录加载失败");
        }

        setNeedLogin(false);
        setError("");
        setItems(payload.history || []);
      })
      .catch(exception => {
        if (!active) return;
        setNeedLogin(false);
        setError(
          exception instanceof Error
            ? exception.message
            : "历史记录加载失败",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const toggle = (id: string) => {
    setFavoriteIds(new Set(toggleFavorite(id).map(item => item.id)));
  };

  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const visibleItems = items.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => setPage(1), [pageSize]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  const remove = async (item: ProcessingHistoryRecord) => {
    if (
      !window.confirm(
        `确定删除“${item.source_filename}”的历史记录吗？此操作无法撤销。`,
      )
    ) {
      return;
    }

    setDeletingId(item.id);
    setError("");

    try {
      await deleteProcessingHistory(item.id);
      setItems(current =>
        current.filter(record => record.id !== item.id),
      );

      if (favoriteIds.has(item.id)) {
        setFavoriteIds(
          new Set(toggleFavorite(item.id).map(entry => entry.id)),
        );
      }
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : "历史记录删除失败",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"
      >
        <MdArrowBack />
        返回首页
      </Link>

      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-950/40">
          <MdHistory size={27} />
        </span>
        <div>
          <h1 className="text-2xl font-bold">文件处理历史</h1>
          <p className="mt-1 text-sm text-slate-500">
            PDF、文档、图片和视频的真实处理记录
          </p>
        </div>
      </div>

      {loading && (
        <p className="mt-10 text-center text-sm text-slate-400">
          正在加载…
        </p>
      )}

      {!loading && needLogin && (
        <div className="mt-8 rounded-2xl border-2 border-dashed border-slate-200 py-16 text-center dark:border-slate-700">
          <MdHistory className="mx-auto text-slate-300" size={48} />
          <h2 className="mt-3 font-bold">登录后查看处理历史</h2>
          <p className="mt-2 text-sm text-slate-400">
            登录后可查看 PDF、文档、图片和视频的处理记录，请点击右上角登录。
          </p>
        </div>
      )}

      {!loading && !needLogin && error && (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-700">
          {error}
        </div>
      )}

      {!loading && !needLogin && !error && items.length === 0 && (
        <div className="mt-8 rounded-2xl border-2 border-dashed border-slate-200 py-16 text-center dark:border-slate-700">
          <MdHistory className="mx-auto text-slate-300" size={48} />
          <p className="mt-3 font-medium">还没有文件处理记录</p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white"
          >
            开始处理文件
          </Link>
        </div>
      )}

      {!loading && !needLogin && !error && items.length > 0 && (
        <div className="mt-7 space-y-3">
          {visibleItems.map(item => {
            const style = categoryStyle[item.category] || categoryStyle.document;
            const Icon = style.icon;
            const expired =
              !!item.output_expires_at &&
              item.output_expires_at <= Math.floor(Date.now() / 1000);

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-700 dark:bg-slate-900 sm:p-5"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${style.color}`}
                  >
                    <Icon size={23} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate font-bold">
                          {item.source_filename}
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">
                          {formatBytes(item.source_file_size)} · {item.tool_label}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <time className="text-xs text-slate-400">
                          {new Date(item.created_at * 1000).toLocaleString(
                            "zh-CN",
                          )}
                        </time>
                        <button
                          onClick={() => toggle(item.id)}
                          aria-label={
                            favoriteIds.has(item.id) ? "取消收藏" : "收藏"
                          }
                          className={`rounded-lg p-1.5 transition ${
                            favoriteIds.has(item.id)
                              ? "text-amber-400"
                              : "text-slate-300 hover:text-amber-400"
                          }`}
                        >
                          {favoriteIds.has(item.id) ? (
                            <MdStar size={22} />
                          ) : (
                            <MdStarBorder size={22} />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          item.status === "completed"
                            ? "bg-emerald-50 text-emerald-600"
                            : item.status === "failed"
                              ? "bg-red-50 text-red-600"
                              : "bg-blue-50 text-blue-600"
                        }`}
                      >
                        {item.status === "completed"
                          ? "处理完成"
                          : item.status === "failed"
                            ? "处理失败"
                            : "处理中"}
                      </span>

                      {item.output_filename && (
                        <span className="truncate text-xs text-slate-500">
                          输出：{item.output_filename}
                        </span>
                      )}

                      <button
                        onClick={() => void remove(item)}
                        disabled={deletingId === item.id}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-wait disabled:opacity-50 dark:hover:bg-red-950/30"
                        aria-label={`删除 ${item.source_filename} 的历史记录`}
                      >
                        <MdDeleteOutline size={17} />
                        {deletingId === item.id ? "删除中" : "删除"}
                      </button>
                    </div>

                    {item.error_message && (
                      <p className="mt-2 text-sm text-red-500">
                        {item.error_message}
                      </p>
                    )}
                  </div>

                  {item.output_url && !expired && (
                    <a
                      href={item.output_url}
                      target={previewMode === "new-tab" ? "_blank" : undefined}
                      rel={previewMode === "new-tab" ? "noreferrer" : undefined}
                      download={previewMode === "download" ? item.output_filename || true : undefined}
                      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"
                    >
                      <MdDownload />
                      下载
                    </a>
                  )}

                  {item.output_url && expired && (
                    <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-400 dark:bg-slate-800">
                      下载已过期
                    </span>
                  )}
                </div>
              </article>
            );
          })}
          {items.length > pageSize && <div className="flex items-center justify-center gap-2 pt-4"><button disabled={page === 1} onClick={() => setPage(value => value - 1)} aria-label="上一页" className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 disabled:opacity-30"><MdChevronLeft/></button><span className="text-sm text-slate-500">{page} / {pageCount}</span><button disabled={page === pageCount} onClick={() => setPage(value => value + 1)} aria-label="下一页" className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 disabled:opacity-30"><MdChevronRight/></button></div>}
        </div>
      )}
    </div>
  );
}
