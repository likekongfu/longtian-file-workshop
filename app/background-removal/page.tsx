"use client";

import Link from "next/link";
import { DragEvent, useEffect, useRef, useState } from "react";
import {
  MdArrowBack,
  MdAutoFixHigh,
  MdCheckCircle,
  MdCloudUpload,
  MdDeleteOutline,
  MdDownload,
  MdErrorOutline,
  MdImage,
  MdRefresh,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function formatBytes(bytes: number) {
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
}

function outputName(filename: string) {
  return `${filename.replace(/\.[^.]+$/, "") || "image"}_no-background.png`;
}

async function responseError(response: Response) {
  const payload = await response.json().catch(() => ({})) as { detail?: string };
  return payload.detail || `抠图失败（${response.status}）`;
}

export default function BackgroundRemovalPage() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [resultUrl, setResultUrl] = useState("");
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) { setSourceUrl(""); return; }
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => () => { if (resultUrl) URL.revokeObjectURL(resultUrl); }, [resultUrl]);

  const choose = (selected?: File) => {
    if (!selected) return;
    if (!ALLOWED_TYPES.has(selected.type)) { setError("仅支持 JPG、PNG、WebP 图片"); return; }
    if (!selected.size) { setError("图片文件不能为空"); return; }
    if (selected.size > MAX_FILE_BYTES) { setError("图片不能超过 10MB"); return; }
    setFile(selected); setResultUrl(""); setResultBlob(null); setError("");
  };
  const drop = (event: DragEvent) => {
    event.preventDefault(); setDragging(false); choose(event.dataTransfer.files[0]);
  };
  const reset = () => {
    setFile(null); setResultUrl(""); setResultBlob(null); setError("");
    if (input.current) input.current.value = "";
  };
  const process = async () => {
    if (!file) return;
    setBusy(true); setError(""); setResultUrl(""); setResultBlob(null);
    try {
      const form = new FormData(); form.set("file", file, file.name);
      const response = await fetch("/api/ai/remove-background", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      const blob = await response.blob();
      if (!blob.size || !blob.type.startsWith("image/png")) throw new Error("抠图服务返回了无效图片");
      setResultBlob(blob); setResultUrl(URL.createObjectURL(blob));
      void recordProcessingHistory({ sourceFilename: file.name, sourceFileSize: file.size, category: "ai", toolType: "background-removal", toolLabel: "AI 抠图", outputFilename: outputName(file.name) });
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "AI 抠图失败，请稍后重试");
    } finally { setBusy(false); }
  };
  const download = () => {
    if (!resultBlob || !file) return;
    const url = URL.createObjectURL(resultBlob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = outputName(file.name); anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/ai-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 AI 工具</Link>
    <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 p-7 text-white shadow-xl shadow-indigo-200/40 dark:shadow-none sm:p-9"><MdAutoFixHigh size={42}/><h1 className="mt-4 text-3xl font-extrabold">AI 抠图</h1><p className="mt-2 text-blue-100">智能识别图片主体，一键移除背景并导出透明 PNG 图片。</p></section>

    <section className="card mt-5 p-5 sm:p-7">
      {!file ? <div onClick={() => input.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-16 text-center transition ${dragging ? "border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500"} dark:bg-blue-950/20`}><input ref={input} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden onChange={event => choose(event.target.files?.[0])}/><MdCloudUpload className="mx-auto text-blue-600" size={60}/><h2 className="mt-3 text-lg font-bold">点击上传或拖拽图片到这里</h2><p className="mt-2 text-sm text-slate-500">支持 JPG、PNG、WebP，单张图片不超过 10MB</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white">选择图片</span></div> : <>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdImage size={25}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</p></div><button onClick={reset} disabled={busy} aria-label="移除图片" className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={22}/></button></div>
        <div className={`mt-5 grid gap-4 ${resultUrl ? "lg:grid-cols-2" : ""}`}><div><div className="mb-2 flex items-center justify-between"><h3 className="font-bold">原始图片</h3><span className="text-xs text-slate-400">处理前</span></div><div className="grid min-h-[380px] place-items-center overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">{sourceUrl ? <img src={sourceUrl} alt="原始图片" className="max-h-[520px] max-w-full object-contain"/> : <span className="text-sm text-slate-400">正在生成预览...</span>}</div></div>{resultUrl && <div><div className="mb-2 flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><MdCheckCircle className="text-emerald-500"/>透明背景结果</h3><span className="text-xs text-emerald-500">处理完成</span></div><div className="grid min-h-[380px] place-items-center overflow-hidden rounded-2xl p-4" style={{ backgroundColor: "#fff", backgroundImage: "linear-gradient(45deg,#e5e7eb 25%,transparent 25%),linear-gradient(-45deg,#e5e7eb 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e5e7eb 75%),linear-gradient(-45deg,transparent 75%,#e5e7eb 75%)", backgroundSize: "24px 24px", backgroundPosition: "0 0,0 12px,12px -12px,-12px 0" }}><img src={resultUrl} alt="透明背景结果" className="max-h-[520px] max-w-full object-contain"/></div></div>}</div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">{resultUrl ? <><button onClick={reset} className="h-12 flex-1 rounded-xl border border-slate-200 font-semibold hover:border-blue-300 hover:text-blue-600 dark:border-slate-700">重新上传</button><button onClick={process} disabled={busy} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 font-semibold text-blue-600 disabled:opacity-50"><MdRefresh className={busy ? "animate-spin" : ""}/>{busy ? "正在重新处理..." : "重新抠图"}</button><button onClick={download} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white"><MdDownload/>下载透明 PNG</button></> : <button onClick={process} disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:cursor-wait disabled:opacity-60">{busy ? <><MdRefresh className="animate-spin"/>AI 正在识别主体...</> : <><MdAutoFixHigh/>开始 AI 抠图</>}</button>}</div>
      </>}
      {error && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20}/>{error}</div>}
    </section>
  </div>;
}
