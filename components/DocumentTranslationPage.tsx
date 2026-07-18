"use client";

import Link from "next/link";
import { DragEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  MdArrowBack, MdCheck, MdCloudUpload, MdContentCopy, MdDownload,
  MdErrorOutline, MdLanguage, MdRefresh, MdTranslate,
} from "react-icons/md";
import { useDocumentUpload } from "./DocumentUploadContext";
import { recordProcessingHistory } from "@/lib/processingHistory";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PDF_TRANSLATION_DISABLED_MESSAGE = "";
const PDF_TRANSLATION_ERROR_MESSAGE = "暂不支持 PDF 翻译，请上传 DOCX 文档";

type ActivePhase = "uploading" | "parsing" | "translating" | "generating";
type Phase = "idle" | ActivePhase | "completed" | "error";
type TranslationMode = "translation" | "bilingual";
type TranslationStyle = "general" | "business" | "legal" | "technical";
type Segment = {
  segment_id: string;
  source_text: string;
  translated_text: string;
  kind: "heading" | "paragraph";
};
type TranslationResult = {
  document_id: string;
  translation_id: string;
  source_language: string;
  detected_source_language?: string | null;
  target_language: string;
  mode: TranslationMode;
  style: TranslationStyle;
  segments: Segment[];
  cached: boolean;
};
type TranslationJob = {
  job_id: string;
  document_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress: {
    completed_batches: number;
    total_batches: number;
    percent: number;
  };
  request_id: string;
  error_code?: string | null;
  message?: string | null;
  result?: TranslationResult;
};

const ACTIVE_JOB_STORAGE_KEY = "document-translation-active-job";

class ApiError extends Error {
  status: number;
  errorCode?: string;
  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({})) as {
    detail?: string | { message?: string; error_code?: string };
    error_code?: string;
    msg?: string;
    message?: string;
  };
  if (!response.ok) {
    const errorCode = typeof payload.detail === "object"
      ? payload.detail?.error_code
      : payload.error_code;
    const message = errorCode === "PDF_LAYOUT_OVERFLOW"
      ? "译文过长，无法完整放入原版式区域"
      : (typeof payload.detail === "string" ? payload.detail : payload.detail?.message)
        || payload.msg || payload.message || `请求失败（${response.status}）`;
    throw new ApiError(
      message,
      response.status,
      errorCode,
    );
  }
  return payload as T;
}

const stages: { key: ActivePhase; label: string; description: string }[] = [
  { key: "uploading", label: "上传", description: "安全保存文档" },
  { key: "parsing", label: "解析", description: "提取标题和段落" },
  { key: "translating", label: "翻译", description: "AI 分块翻译" },
  { key: "generating", label: "生成文件", description: "准备预览与导出" },
];

const languages = [
  ["zh-CN", "简体中文"], ["zh-TW", "繁体中文"], ["en", "英语"],
  ["ja", "日语"], ["ko", "韩语"], ["fr", "法语"], ["de", "德语"],
  ["es", "西班牙语"], ["ru", "俄语"], ["pt", "葡萄牙语"],
] as const;

const languageName = (code?: string | null) => {
  if (!code) return "自动识别";
  return languages.find(([value]) => value.toLowerCase() === code.toLowerCase())?.[1] || code;
};

function parseGlossary(text: string) {
  return text.split("\n").map(line => line.trim()).filter(Boolean).map((line, index) => {
    const match = line.match(/^(.+?)(?:\s*=>\s*|\s*=\s*|\t+)(.+)$/);
    if (!match) throw new Error(`术语表第 ${index + 1} 行格式错误，请使用“原词 = 译词”`);
    return { source: match[1].trim(), target: match[2].trim() };
  });
}

export function DocumentTranslationPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [failedPhase, setFailedPhase] = useState<ActivePhase | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState({ completed_batches: 0, total_batches: 0, percent: 0 });
  const [restoredFile, setRestoredFile] = useState<{ name: string; size: number } | null>(null);
  const [sourceLanguage, setSourceLanguage] = useState("auto");
  const [targetLanguage, setTargetLanguage] = useState("zh-CN");
  const [mode, setMode] = useState<TranslationMode>("translation");
  const [style, setStyle] = useState<TranslationStyle>("general");
  const [glossaryText, setGlossaryText] = useState("");
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<"docx" | null>(null);
  const [cacheNotes, setCacheNotes] = useState<string[]>([]);
  const { pendingFile, clearPendingFile } = useDocumentUpload();

  const currentStage = phase === "completed" ? 4 : stages.findIndex(stage => stage.key === phase);
  const processing = ["uploading", "parsing", "translating", "generating"].includes(phase);
  const sourceFile = file || restoredFile;
  const isPdfSource = /\.pdf$/i.test(sourceFile?.name || "");
  const formattedSize = useMemo(
    () => sourceFile ? `${(sourceFile.size / 1024 / 1024).toFixed(2)} MB` : "",
    [sourceFile],
  );

  const validateFile = (nextFile: File) => {
    const extension = nextFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "docx") throw new Error(PDF_TRANSLATION_ERROR_MESSAGE);
    if (nextFile.size > MAX_FILE_BYTES) throw new Error("文件大小不能超过 5MB");
    if (!nextFile.size) throw new Error("文件不能为空");
  };

  const runTranslation = async (id: string, activeFile = sourceFile) => {
    if (/\.pdf$/i.test(activeFile?.name || "")) {
      setPhase("error");
      setFailedPhase("uploading");
      setError(PDF_TRANSLATION_ERROR_MESSAGE);
      return;
    }
    setPhase("translating");
    setFailedPhase(null);
    setError("");
    setResult(null);
    setJobProgress({ completed_batches: 0, total_batches: 0, percent: 0 });
    try {
      const glossary = parseGlossary(glossaryText);
      const job = await apiRequest<TranslationJob>(`/auth/documents/${id}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_language: sourceLanguage,
          target_language: targetLanguage,
          mode,
          style,
          glossary,
        }),
      });
      setJobId(job.job_id);
      setJobProgress(job.progress);
      window.localStorage.setItem(ACTIVE_JOB_STORAGE_KEY, JSON.stringify({
        jobId: job.job_id,
        documentId: id,
        fileName: activeFile?.name || "document",
        fileSize: activeFile?.size || 0,
      }));
    } catch (exception) {
      setFailedPhase("translating");
      setPhase("error");
      setError(exception instanceof Error ? exception.message : "文档翻译失败");
    }
  };

  const runParse = async (id: string, activeFile = sourceFile) => {
    setPhase("parsing");
    setFailedPhase(null);
    try {
      const parsed = await apiRequest<{ cached: boolean }>(`/auth/documents/${id}/parse`, { method: "POST" });
      if (parsed.cached) setCacheNotes(notes => [...notes, "解析文本已从缓存读取"]);
      await runTranslation(id, activeFile);
    } catch (exception) {
      setFailedPhase("parsing");
      setPhase("error");
      setError(exception instanceof Error ? exception.message : "文档解析失败");
    }
  };

  const runUpload = async (nextFile: File) => {
    setPhase("uploading");
    setFailedPhase(null);
    setError("");
    setResult(null);
    setJobId(null);
    setRestoredFile(null);
    window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    setCacheNotes([]);
    try {
      const formData = new FormData();
      formData.append("file", nextFile);
      const uploaded = await apiRequest<{ document_id: string; cached: boolean }>(
        "/auth/documents/upload", { method: "POST", body: formData },
      );
      setDocumentId(uploaded.document_id);
      if (uploaded.cached) setCacheNotes(["已识别到此前上传的文件，无需重复上传"]);
      await runParse(uploaded.document_id, nextFile);
    } catch (exception) {
      setFailedPhase("uploading");
      setPhase("error");
      setError(
        exception instanceof ApiError && exception.status === 401
          ? "请先登录后再上传文档"
          : exception instanceof Error ? exception.message : "上传失败",
      );
    }
  };

  const chooseFile = (nextFile?: File) => {
    if (!nextFile) return;
    try {
      validateFile(nextFile);
      parseGlossary(glossaryText);
      setFile(nextFile);
      setRestoredFile(null);
      void runUpload(nextFile);
    } catch (exception) {
      setFile(nextFile);
      setPhase("error");
      setFailedPhase("uploading");
      setError(exception instanceof Error ? exception.message : "文件不可用");
    }
  };

  useEffect(() => {
    if (!pendingFile) return;
    const queued = pendingFile;
    clearPendingFile();
    chooseFile(queued);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFile, clearPendingFile]);

  useEffect(() => {
    const stored = window.localStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
    if (!stored) return;
    try {
      const active = JSON.parse(stored) as {
        jobId?: string;
        documentId?: string;
        fileName?: string;
        fileSize?: number;
      };
      if (!active.jobId || !active.documentId) throw new Error("invalid job");
      setDocumentId(active.documentId);
      setRestoredFile({ name: active.fileName || "document", size: active.fileSize || 0 });
      if (/\.pdf$/i.test(active.fileName || "")) {
        setPhase("error");
        setFailedPhase("uploading");
        setError(PDF_TRANSLATION_ERROR_MESSAGE);
        window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
        return;
      }
      setPhase("translating");
      setJobId(active.jobId);
    } catch {
      window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    let timer: number | undefined;

    const poll = async () => {
      try {
        const job = await apiRequest<TranslationJob>(`/auth/documents/translation-jobs/${jobId}`);
        if (stopped) return;
        setJobProgress(job.progress);
        if (job.status === "completed" && job.result) {
          setResult(job.result);
          if (job.result.cached) setCacheNotes(notes => [...notes, "相同文件与翻译设置已从缓存读取"]);
          setPhase("generating");
          window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
          setJobId(null);
          if (sourceFile) void recordProcessingHistory({ sourceFilename: sourceFile.name, sourceFileSize: sourceFile.size, category: "ai", toolType: "document-translation", toolLabel: "文档翻译" });
          window.setTimeout(() => setPhase("completed"), 180);
          return;
        }
        if (job.status === "failed") {
          setFailedPhase("translating");
          setPhase("error");
          setError(`${job.message || "文档翻译失败"}${job.error_code ? `（${job.error_code}）` : ""} · 请求 ID：${job.request_id}`);
          window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
          setJobId(null);
          return;
        }
        timer = window.setTimeout(poll, 2000);
      } catch (exception) {
        if (stopped) return;
        if (exception instanceof ApiError && exception.status === 404) {
          setFailedPhase("translating");
          setPhase("error");
          setError(exception.message);
          window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
          setJobId(null);
          return;
        }
        setError("任务状态查询暂时失败，正在自动重试…");
        timer = window.setTimeout(poll, 2000);
      }
    };

    void poll();
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [jobId, sourceFile]);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  };

  const previewText = () => {
    if (!result) return "";
    return result.segments.map(segment => result.mode === "bilingual"
      ? `原文：\n${segment.source_text}\n\n译文：\n${segment.translated_text}`
      : segment.translated_text,
    ).join("\n\n");
  };

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(previewText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("复制失败，请检查浏览器剪贴板权限");
    }
  };

  const exportResult = async (format: "docx") => {
    if (!result) return;
    setExporting(format);
    setError("");
    try {
      const response = await fetch(
        `${API_BASE}/auth/documents/${result.document_id}/translations/${result.translation_id}/export?format=${format}`,
        { credentials: "include", cache: "no-store" },
      );
      if (!response.ok) {
        const payload = await response.json().catch(() => ({})) as {
          detail?: string | { message?: string; error_code?: string };
          error_code?: string;
          message?: string;
        };
        const errorCode = typeof payload.detail === "object"
          ? payload.detail?.error_code
          : payload.error_code;
        const message = errorCode === "PDF_LAYOUT_OVERFLOW"
          ? "译文过长，无法完整放入原版式区域"
          : (typeof payload.detail === "string" ? payload.detail : payload.detail?.message)
            || payload.message || `导出失败（${response.status}）`;
        throw new ApiError(message, response.status, errorCode);
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${(sourceFile?.name || "document").replace(/\.docx$/i, "")}-translated.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "导出失败");
    } finally {
      setExporting(null);
    }
  };

  return <div className="mx-auto max-w-6xl p-4 sm:p-8">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack />返回首页</Link>
    <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-600 p-6 text-white shadow-xl shadow-emerald-200/40 sm:p-9 dark:shadow-none">
      <MdTranslate size={40} />
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">文档翻译</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-emerald-50 sm:text-base">上传 DOCX，按标题和段落智能翻译，支持术语表、双语对照和多种专业风格。</p>
    </section>

    <section className="mt-6 grid grid-cols-4 gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-card sm:gap-3 sm:p-5 dark:border-slate-700 dark:bg-slate-900">
      {stages.map((stage, index) => {
        const done = phase === "completed" || currentStage > index;
        const active = currentStage === index;
        const failed = phase === "error" && failedPhase === stage.key;
        return <div key={stage.key} className={`rounded-xl p-2 transition sm:p-4 ${active ? "bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-950/30" : ""}`}>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${failed ? "bg-red-100 text-red-600" : done ? "bg-emerald-500 text-white" : active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400 dark:bg-slate-800"}`}>{failed ? <MdErrorOutline size={17} /> : done ? <MdCheck size={17} /> : index + 1}</span>
            <span className="text-[11px] font-semibold sm:text-sm">{stage.label}</span>
          </div>
          <p className="mt-2 hidden text-xs text-slate-400 sm:block">{stage.description}</p>
        </div>;
      })}
    </section>

    <section className="mt-6 grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7 lg:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">源语言
          <select value={sourceLanguage} onChange={event => setSourceLanguage(event.target.value)} disabled={processing} className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800">
            <option value="auto">自动识别</option>
            {languages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">目标语言
          <select value={targetLanguage} onChange={event => setTargetLanguage(event.target.value)} disabled={processing} className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800">
            {languages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">展示模式
          <select value={mode} onChange={event => setMode(event.target.value as TranslationMode)} disabled={processing} className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800">
            <option value="translation">仅译文</option><option value="bilingual">双语对照</option>
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">翻译风格
          <select value={style} onChange={event => setStyle(event.target.value as TranslationStyle)} disabled={processing} className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800">
            <option value="general">通用</option><option value="business">商务</option><option value="legal">法律</option><option value="technical">技术</option>
          </select>
        </label>
      </div>
      <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">术语表（可选，每行一条）
        <textarea value={glossaryText} onChange={event => setGlossaryText(event.target.value)} disabled={processing} placeholder={"Service Agreement = 服务协议\nAPI = 应用程序接口"} className="mt-2 min-h-32 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 font-normal leading-6 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800" />
        {documentId && result && !processing && <button type="button" disabled={isPdfSource} onClick={() => void runTranslation(documentId)} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 px-4 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30"><MdRefresh />按当前设置重新翻译</button>}
      </label>
    </section>

    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7 dark:border-slate-700 dark:bg-slate-900">
      <input ref={inputRef} hidden type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={event => chooseFile(event.target.files?.[0])} />
      <div onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={handleDrop} onClick={() => !processing && inputRef.current?.click()} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-9 text-center transition ${dragging ? "border-emerald-500 bg-emerald-100/70" : "border-emerald-300 bg-emerald-50/40 hover:border-emerald-500"} ${processing ? "cursor-wait opacity-80" : ""} dark:bg-emerald-950/20`}>
        <MdCloudUpload className="mx-auto text-emerald-600" size={52} />
        <h2 className="mt-3 text-lg font-bold">{sourceFile ? sourceFile.name : "点击上传或拖拽文档到这里"}</h2>
        <p className="mt-2 text-sm text-slate-500">{sourceFile ? `${formattedSize} · ${documentId ? `ID ${documentId.slice(0, 8)}` : "正在准备"}` : "支持 DOCX，文件大小不超过 5MB"}</p>
        {PDF_TRANSLATION_DISABLED_MESSAGE && <p className="mt-2 text-sm font-medium text-amber-600 dark:text-amber-400">{PDF_TRANSLATION_DISABLED_MESSAGE}</p>}
        {!processing && <button type="button" className="mt-5 h-11 rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white shadow-md shadow-emerald-200">{sourceFile ? "选择其他文件" : "选择文件并翻译"}</button>}
      </div>
      {processing && <div className="mt-5">
        <div className="flex items-center justify-center gap-3 text-sm font-medium text-emerald-700"><span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-600" />{phase === "uploading" ? "正在上传文档…" : phase === "parsing" ? "正在提取标题和段落…" : phase === "translating" ? `AI 正在分块翻译… ${jobProgress.completed_batches}/${jobProgress.total_batches || "-"} 批（${jobProgress.percent}%）` : "正在生成预览与导出文件…"}</div>
        {phase === "translating" && <div className="mx-auto mt-3 h-2 max-w-xl overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950"><div className="h-full rounded-full bg-emerald-500 transition-all duration-300" style={{ width: `${jobProgress.percent}%` }} /></div>}
      </div>}
      {cacheNotes.length > 0 && <div className="mt-4 flex flex-wrap justify-center gap-2">{cacheNotes.map(note => <span key={note} className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">{note}</span>)}</div>}
      {phase === "error" && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20} /><span>{error}</span></div>}
    </section>

    {result && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
        <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40"><MdLanguage size={25} /></span><div><h2 className="text-xl font-bold">翻译预览</h2><p className="text-xs text-slate-400">{languageName(result.detected_source_language || result.source_language)} → {languageName(result.target_language)} · {result.mode === "bilingual" ? "双语对照" : "仅译文"}</p></div></div>
        <div className="flex flex-wrap gap-2"><button onClick={copyResult} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium dark:border-slate-700"><MdContentCopy />{copied ? "已复制" : "复制"}</button><button onClick={() => void exportResult("docx")} disabled={Boolean(exporting) || isPdfSource} title={isPdfSource ? PDF_TRANSLATION_ERROR_MESSAGE : undefined} className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-45"><MdDownload />{exporting ? "导出中" : "下载译文 DOCX"}</button></div>
      </div>
      <div className="mt-5 max-h-[680px] space-y-4 overflow-y-auto pr-1">
        {result.segments.map(segment => <article key={segment.segment_id} className={`rounded-xl border border-slate-100 p-4 dark:border-slate-800 ${segment.kind === "heading" ? "bg-slate-50 dark:bg-slate-800/40" : ""}`}>
          {result.mode === "bilingual" && <div className="mb-3 border-b border-dashed border-slate-200 pb-3 dark:border-slate-700"><span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">原文 · {segment.segment_id}</span><p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-slate-500 dark:text-slate-400">{segment.source_text}</p></div>}
          <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600">译文 · {segment.segment_id}</span>
          <p className={`${segment.kind === "heading" ? "text-base font-bold" : "text-sm"} mt-1 whitespace-pre-wrap leading-7 text-slate-800 dark:text-slate-100`}>{segment.translated_text}</p>
        </article>)}
      </div>
      {(isPdfSource || error) && <div className="mt-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-300"><MdErrorOutline className="shrink-0" size={20} /><span>{isPdfSource ? PDF_TRANSLATION_ERROR_MESSAGE : error}</span></div>}
    </section>}
  </div>;
}
