"use client";

import Link from "next/link";
import { DragEvent, ReactNode, useEffect, useRef, useState } from "react";
import { IconType } from "react-icons";
import {
  MdArrowBack,
  MdCheckCircle,
  MdCloudUpload,
  MdDeleteOutline,
  MdDownload,
  MdErrorOutline,
  MdInsertDriveFile,
  MdLockOutline,
  MdRefresh,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";

export type ConverterOperation = "word-to-pdf" | "pdf-to-word" | "pdf-to-images" | "pdf-compress" | "pdf-encrypt";

type ConverterConfig = {
  operation: ConverterOperation;
  title: string;
  description: string;
  icon: IconType;
  accept: string;
  extensions: string[];
  formatLabel: string;
  outputExtension: string;
  accent?: "blue" | "red" | "violet";
};

type Result = { url: string; filename: string };
const MAX_FILE_BYTES = 50 * 1024 * 1024;

const accentStyles = {
  blue: "from-blue-500 to-indigo-600 shadow-blue-200",
  red: "from-blue-500 to-indigo-600 shadow-blue-200",
  violet: "from-violet-500 to-purple-600 shadow-violet-200",
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function outputName(filename: string, extension: string) {
  const base = filename.replace(/\.[^.]+$/, "") || "converted-file";
  return `${base}.${extension}`;
}

function dispositionFilename(value: string | null) {
  if (!value) return "";
  const utf8 = value.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (utf8) {
    try { return decodeURIComponent(utf8); } catch { return utf8; }
  }
  return value.match(/filename="?([^";]+)"?/i)?.[1] || "";
}

function findStringByKeys(value: unknown, keys: string[]): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of keys) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  for (const nested of Object.values(record)) {
    const found = findStringByKeys(nested, keys);
    if (found) return found;
  }
  return "";
}

function remoteFilename(url: string) {
  try {
    const pathname = new URL(url, window.location.origin).pathname;
    const marker = "/files/";
    const index = pathname.lastIndexOf(marker);
    return index >= 0 ? decodeURIComponent(pathname.slice(index + marker.length)) : "";
  } catch { return ""; }
}

function downloadItemsFromPayload(value: unknown): Array<{ remoteFilename: string; displayFilename: string }> {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const downloadUrl = ["download_url", "downloadUrl", "file_url", "fileUrl", "url"].map(key => record[key]).find(item => typeof item === "string") as string | undefined;
  if (downloadUrl) {
    const remote = remoteFilename(downloadUrl);
    if (!remote) return [];
    const display = ["filename", "fileName", "file_name", "output_filename", "name"].map(key => record[key]).find(item => typeof item === "string") as string | undefined;
    return [{ remoteFilename: remote, displayFilename: display || remote }];
  }
  return Object.values(record).flatMap(downloadItemsFromPayload);
}

async function errorMessage(response: Response) {
  try {
    const payload = await response.json() as { detail?: string | Array<{ msg?: string }>; message?: string };
    if (typeof payload.detail === "string") return payload.detail;
    if (Array.isArray(payload.detail)) return payload.detail.map(item => item.msg).filter(Boolean).join("；");
    if (payload.message) return payload.message;
  } catch { /* The upstream may return a plain-text or empty error response. */ }
  return `处理失败（${response.status}）`;
}

export function DocumentConverterPage({ config, options }: { config: ConverterConfig; options?: ReactNode }) {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const Icon = config.icon;
  const accent = accentStyles[config.accent || "blue"];

  useEffect(() => () => { for (const result of results) if (result.url.startsWith("blob:")) URL.revokeObjectURL(result.url); }, [results]);

  const clearResults = () => {
    for (const result of results) if (result.url.startsWith("blob:")) URL.revokeObjectURL(result.url);
    setResults([]);
  };

  const selectFile = (selected?: File) => {
    if (!selected) return;
    const extension = selected.name.split(".").pop()?.toLowerCase() || "";
    if (!config.extensions.includes(extension)) {
      setError(`仅支持 ${config.formatLabel} 文件`);
      return;
    }
    if (selected.size === 0) { setError("文件不能为空"); return; }
    if (selected.size > MAX_FILE_BYTES) { setError("文件大小不能超过 50MB"); return; }
    clearResults();
    setFile(selected);
    setStatus("idle");
    setProgress(0);
    setError("");
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files[0]);
  };

  const processFile = async () => {
    if (!file || !formRef.current) return;
    clearResults();
    setStatus("uploading");
    setProgress(15);
    setError("");
    const timer = window.setInterval(() => setProgress(value => Math.min(value + Math.max(1, Math.round((90 - value) / 8)), 90)), 450);
    try {
      const formData = new FormData(formRef.current);
      formData.set("file", file, file.name);
      const response = await fetch(`/api/document-converter/${config.operation}`, { method: "POST", body: formData });
      if (!response.ok) throw new Error(await errorMessage(response));

      let filename = dispositionFilename(response.headers.get("content-disposition")) || outputName(file.name, config.outputExtension);
      const contentType = response.headers.get("content-type") || "";
      let completedResults: Result[];
      if (contentType.includes("application/json")) {
        const payload: unknown = await response.json();
        const items = downloadItemsFromPayload(payload);
        if (!items.length) {
          const message = findStringByKeys(payload, ["detail", "message", "msg", "error"]);
          throw new Error(message || "服务未返回可下载的文件");
        }
        completedResults = items.map(item => ({
          filename: item.displayFilename,
          url: `/api/document-converter/download?filename=${encodeURIComponent(item.remoteFilename)}&name=${encodeURIComponent(item.displayFilename)}`,
        }));
      } else {
        completedResults = [{ url: URL.createObjectURL(await response.blob()), filename }];
      }
      setResults(completedResults);
      setProgress(100);
      setStatus("success");
      const firstResult = completedResults[0];
      void recordProcessingHistory({
        sourceFilename: file.name,
        sourceFileSize: file.size,
        category: "pdf",
        toolType: config.operation,
        toolLabel: config.title,
        outputFilename: completedResults.length > 1 ? `${completedResults.length} 个输出文件` : firstResult.filename,
        outputUrl: firstResult.url.startsWith("blob:") ? undefined : firstResult.url,
        outputExpiresAt: firstResult.url.startsWith("blob:") ? undefined : Math.floor(Date.now() / 1000) + 7200,
      });
    } catch (processingError) {
      setStatus("error");
      setError(processingError instanceof Error ? processingError.message : "处理失败，请稍后重试");
    } finally {
      window.clearInterval(timer);
    }
  };

  const reset = () => {
    clearResults();
    setFile(null);
    setStatus("idle");
    setProgress(0);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  return <div className="mx-auto max-w-5xl p-5 sm:p-8">
    <Link href="/pdf-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 PDF 与文档工具</Link>
    <section className="card overflow-hidden">
      <div className={`bg-gradient-to-r ${accent} p-7 text-white shadow-lg sm:p-9`}>
        <Icon size={42}/><h1 className="mt-4 text-3xl font-extrabold">{config.title}</h1><p className="mt-2 max-w-2xl text-sm text-white/80 sm:text-base">{config.description}</p>
      </div>
      <form ref={formRef} onSubmit={event => { event.preventDefault(); processFile(); }} className="p-5 sm:p-8">
        {!file ? <div onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={onDrop} onClick={() => inputRef.current?.click()} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-14 text-center transition ${dragging ? "scale-[1.01] border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500 hover:bg-blue-50"} dark:bg-blue-950/20`}>
          <input ref={inputRef} name="file" type="file" accept={config.accept} hidden onChange={event => selectFile(event.target.files?.[0])}/>
          <MdCloudUpload className="mx-auto text-blue-600" size={60}/><h2 className="mt-3 text-lg font-bold">{dragging ? "松开鼠标上传文件" : "点击上传或拖拽文件到这里"}</h2><p className="mt-2 text-sm text-slate-500">支持 {config.formatLabel}，单个文件不超过 50MB</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-200 dark:shadow-none">选择文件</span>
        </div> : <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="flex items-center gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdInsertDriveFile size={26}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</p></div><button type="button" disabled={status === "uploading"} onClick={reset} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={22}/></button></div>
        </div>}

        {file && options && <div className="mt-5 rounded-2xl border border-slate-200 p-5 dark:border-slate-700">{options}</div>}

        {status === "uploading" && <div className="mt-5"><div className="flex justify-between text-sm"><span className="font-medium">正在处理文件...</span><span className="text-blue-600">{progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }}/></div><p className="mt-2 text-xs text-slate-500">大文件处理可能需要一些时间，请勿关闭页面</p></div>}
        {error && <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/30"><MdErrorOutline className="mt-0.5 shrink-0" size={20}/><span>{error}</span></div>}
        {results.length > 0 && <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/20"><div className="flex items-center gap-3"><MdCheckCircle className="shrink-0 text-emerald-500" size={34}/><div><p className="font-bold">处理完成</p><p className="mt-1 text-sm text-slate-500">{results.length > 1 ? `已生成 ${results.length} 个文件` : "文件已生成，可以下载到本地"}</p></div></div><div className="mt-4 space-y-2">{results.map((result, index) => <div key={`${result.filename}-${index}`} className="flex items-center gap-3 rounded-xl border border-emerald-200/70 bg-white/70 p-3 dark:border-emerald-900 dark:bg-slate-900/50"><span className="min-w-0 flex-1 truncate text-sm font-medium">{result.filename}</span><a href={result.url} download={result.filename} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white"><MdDownload size={18}/>下载</a></div>)}</div></div>}

        {file && <div className="mt-6 flex flex-col gap-3 sm:flex-row"><button type="submit" disabled={status === "uploading"} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60 dark:shadow-none">{status === "uploading" ? <><MdRefresh className="animate-spin"/>处理中...</> : <><MdLockOutline className="hidden"/>{config.title}</>}</button><button type="button" onClick={() => inputRef.current?.click()} disabled={status === "uploading"} className="h-12 rounded-xl border border-slate-200 px-5 text-sm font-semibold transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800">更换文件</button><input ref={inputRef} type="file" accept={config.accept} hidden onChange={event => selectFile(event.target.files?.[0])}/></div>}
      </form>
    </section>
    <div className="mt-5 grid gap-4 text-sm text-slate-500 sm:grid-cols-3"><div className="card p-4"><b className="block text-slate-800 dark:text-slate-100">安全处理</b><span className="mt-1 block text-xs leading-5">文件仅用于本次处理，请勿上传包含重要隐私的资料。</span></div><div className="card p-4"><b className="block text-slate-800 dark:text-slate-100">格式校验</b><span className="mt-1 block text-xs leading-5">上传前会检查格式、文件大小和空文件。</span></div><div className="card p-4"><b className="block text-slate-800 dark:text-slate-100">处理后下载</b><span className="mt-1 block text-xs leading-5">完成后请及时将生成的文件保存到本地。</span></div></div>
  </div>;
}
