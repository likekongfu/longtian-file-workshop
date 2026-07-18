"use client";

import Link from "next/link";
import { DragEvent, ReactNode, useEffect, useRef, useState } from "react";
import { IconType } from "react-icons";
import { MdArrowBack, MdCheckCircle, MdCloudUpload, MdDeleteOutline, MdDownload, MdErrorOutline, MdInsertDriveFile, MdRefresh } from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";

export type MediaOperation = "extract-audio" | "add-text-watermark" | "to-gif";
type Config = { operation: MediaOperation; title: string; description: string; icon: IconType; outputExtension: string; buttonText: string };
type Result = { url: string; filename: string };
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const allowedExtensions = ["mp4", "mov", "webm", "mkv", "avi", "m4v"];

function findString(value: unknown, keys: string[]): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of keys) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  for (const nested of Object.values(record)) { const found = findString(nested, keys); if (found) return found; }
  return "";
}

function findBoolean(value: unknown, key: string): boolean | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record[key] === "boolean") return record[key] as boolean;
  for (const nested of Object.values(record)) { const found = findBoolean(nested, key); if (found !== undefined) return found; }
  return undefined;
}

async function responseError(response: Response) {
  try {
    const payload: unknown = await response.json();
    const message = findString(payload, ["message", "msg", "detail", "error"]);
    if (message) return message;
  } catch { /* Ignore non-JSON upstream errors. */ }
  return `请求失败（${response.status}）`;
}

function filenameFromUrl(url: string) {
  try { const path = new URL(url, window.location.origin).pathname; const marker = "/files/"; const index = path.lastIndexOf(marker); return index >= 0 ? decodeURIComponent(path.slice(index + marker.length)) : ""; } catch { return ""; }
}

function formatBytes(bytes: number) { return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }
function baseName(name: string) { return name.replace(/\.[^.]+$/, "") || "media"; }
const wait = (milliseconds: number) => new Promise(resolve => window.setTimeout(resolve, milliseconds));

export function MediaConverterPage({ config, options }: { config: Config; options?: ReactNode }) {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<"idle" | "uploading" | "processing" | "reviewing" | "success" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const active = useRef(true);
  const Icon = config.icon;
  useEffect(() => () => { active.current = false; }, []);

  const selectFile = (selected?: File) => {
    if (!selected) return;
    const extension = selected.name.split(".").pop()?.toLowerCase() || "";
    if (!allowedExtensions.includes(extension)) { setError("仅支持 MP4、MOV、WebM、MKV、AVI、M4V 视频"); return; }
    if (!selected.size) { setError("视频文件不能为空"); return; }
    if (selected.size > MAX_VIDEO_BYTES) { setError("视频文件不能超过 200MB"); return; }
    setFile(selected); setError(""); setResult(null); setPhase("idle"); setProgress(0);
  };
  const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0]); };

  const finishFromPayload = (payload: unknown, sourceFile: File) => {
    const downloadUrl = findString(payload, ["downloadUrl", "download_url", "fileUrl", "file_url", "url"]);
    if (!downloadUrl) return false;
    const remoteFilename = filenameFromUrl(downloadUrl);
    const displayFilename = findString(payload, ["fileName", "filename", "file_name", "outputFileName", "name"]) || `${baseName(sourceFile.name)}.${config.outputExtension}`;
    const url = remoteFilename ? `/api/media-converter/download?filename=${encodeURIComponent(remoteFilename)}&name=${encodeURIComponent(displayFilename)}` : downloadUrl;
    setResult({ url, filename: displayFilename }); setProgress(100); setPhase("success");
    void recordProcessingHistory({ sourceFilename: sourceFile.name, sourceFileSize: sourceFile.size, category: "video", toolType: config.operation, toolLabel: config.title, outputFilename: displayFilename, outputUrl: url, outputExpiresAt: Math.floor(Date.now() / 1000) + 7200 });
    return true;
  };

  const poll = async (jobId: string, sourceFile: File) => {
    for (let attempt = 0; attempt < 150 && active.current; attempt++) {
      await wait(attempt ? 2000 : 800);
      const response = await fetch(`/api/media-converter/${config.operation}/status/${encodeURIComponent(jobId)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await responseError(response));
      const payload: unknown = await response.json();
      if (findBoolean(payload, "success") === false) throw new Error(findString(payload, ["message", "msg", "detail", "error"]) || "媒体处理失败");
      if (finishFromPayload(payload, sourceFile)) return;
      const status = findString(payload, ["status", "state", "auditStatus", "audit_status"]).toLowerCase();
      if (/fail|error|reject|block|unsafe|denied|cancel/.test(status)) throw new Error(findString(payload, ["message", "msg", "detail", "reason", "error"]) || "内容审核未通过或任务处理失败");
      setPhase(/audit|review|check|pending_review/.test(status) ? "reviewing" : "processing");
      setProgress(value => Math.min(92, value + 2));
    }
    throw new Error("处理时间过长，请稍后重新提交");
  };

  const submit = async () => {
    if (!file || !form.current) return;
    active.current = true; setPhase("uploading"); setProgress(18); setError(""); setResult(null);
    try {
      const data = new FormData(form.current); data.set("file", file, file.name);
      const response = await fetch(`/api/media-converter/${config.operation}`, { method: "POST", body: data });
      if (!response.ok) throw new Error(await responseError(response));
      setProgress(48); setPhase("processing");
      const payload: unknown = await response.json();
      if (findBoolean(payload, "success") === false) throw new Error(findString(payload, ["message", "msg", "detail", "error"]) || "任务创建失败");
      if (finishFromPayload(payload, file)) return;
      const jobId = findString(payload, ["jobId", "job_id", "taskId", "task_id"]);
      if (!jobId) throw new Error(findString(payload, ["message", "msg", "detail", "error"]) || "服务未返回任务编号");
      await poll(jobId, file);
    } catch (caught) { if (!active.current) return; setPhase("error"); setError(caught instanceof Error ? caught.message : "处理失败，请稍后重试"); }
  };

  const reset = () => { setFile(null); setResult(null); setError(""); setPhase("idle"); setProgress(0); if (input.current) input.current.value = ""; };
  const busy = ["uploading", "processing", "reviewing"].includes(phase);
  const phaseText = phase === "uploading" ? "正在上传视频..." : phase === "reviewing" ? "正在进行内容安全审核..." : "正在处理视频...";

  return <div className="mx-auto max-w-5xl p-5 sm:p-8"><Link href="/media-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回媒体工具</Link><section className="card overflow-hidden"><div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-7 text-white sm:p-9"><Icon size={42}/><h1 className="mt-4 text-3xl font-extrabold">{config.title}</h1><p className="mt-2 max-w-2xl text-blue-50">{config.description}</p></div><form ref={form} onSubmit={event => { event.preventDefault(); submit(); }} className="p-5 sm:p-8">{!file ? <div onClick={() => input.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-14 text-center ${dragging ? "border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40"} dark:bg-blue-950/20`}><input ref={input} type="file" accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v" hidden onChange={event => selectFile(event.target.files?.[0])}/><MdCloudUpload className="mx-auto text-blue-600" size={60}/><h2 className="mt-3 font-bold">点击上传或拖拽视频到这里</h2><p className="mt-2 text-sm text-slate-500">支持常用视频格式，单个文件不超过 200MB</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white">选择视频</span></div> : <><div className="flex items-center gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdInsertDriveFile size={25}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</p></div><button type="button" disabled={busy} onClick={reset} className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={21}/></button></div>{options && <div className="mt-5 rounded-2xl border border-slate-200 p-5 dark:border-slate-700">{options}</div>}<button type="submit" disabled={busy} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:cursor-wait disabled:opacity-60">{busy ? <><MdRefresh className="animate-spin"/>{phaseText}</> : config.buttonText}</button></>}
      {busy && <div className="mt-5"><div className="flex justify-between text-sm"><span>{phaseText}</span><span className="text-blue-600">{progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }}/></div><p className="mt-2 text-xs text-slate-500">上传、转码和内容审核可能需要几分钟，请保持页面打开。</p></div>}
      {error && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20}/>{error}</div>}
      {result && <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center dark:border-emerald-900 dark:bg-emerald-950/20"><MdCheckCircle className="text-emerald-500" size={34}/><div className="min-w-0 flex-1"><p className="font-bold">处理和内容审核已完成</p><p className="truncate text-sm text-slate-500">{result.filename}</p></div><a href={result.url} download={result.filename} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white"><MdDownload/>下载文件</a></div>}
    </form></section></div>;
}
