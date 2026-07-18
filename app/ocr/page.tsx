"use client";

import Link from "next/link";
import { DragEvent, useEffect, useRef, useState } from "react";
import {
  MdArrowBack,
  MdCheckCircle,
  MdCloudUpload,
  MdContentCopy,
  MdDeleteOutline,
  MdDownload,
  MdErrorOutline,
  MdImageSearch,
  MdInsertDriveFile,
  MdPictureAsPdf,
  MdRefresh,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";
import { useDocumentUpload } from "@/components/DocumentUploadContext";

type OcrProvider = "parse-video" | "longtian";

const PROVIDER_SWITCH_ENABLED =
  process.env.NEXT_PUBLIC_OCR_PROVIDER_SWITCH_ENABLED === "true";
const DEFAULT_PROVIDER: OcrProvider =
  process.env.NEXT_PUBLIC_OCR_DEFAULT_PROVIDER === "longtian"
    ? "longtian"
    : "parse-video";
const PROVIDER_RULES = {
  "parse-video": {
    label: "远程 OCR",
    extensions: ["jpg", "jpeg", "png", "pdf"],
    maxBytes: 20 * 1024 * 1024,
    description: "JPG、PNG、PDF，单个文件不超过 20MB",
  },
  longtian: {
    label: "本地 OCR",
    extensions: ["jpg", "jpeg", "png", "webp", "pdf"],
    maxBytes: 10 * 1024 * 1024,
    description: "JPG、PNG、WebP、PDF，单个文件不超过 10MB",
  },
} as const;

type OcrLine = { text: string; confidence: number | null; bounding_box: unknown };
type OcrPage = { page_number: number; text: string; lines: OcrLine[] };
type OcrResult = {
  filename: string;
  file_size: number;
  file_type: string;
  engine: string;
  total_pages: number;
  total_lines: number;
  page_count?: number;
  line_count?: number;
  average_confidence: number | null;
  duration_ms?: number | null;
  full_text: string;
  pages: OcrPage[];
};
type OcrTask = {
  job_id: string;
  status: "processing" | "completed" | "failed";
  result?: OcrResult;
  error?: string;
};

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function outputName(filename: string) {
  return `${filename.replace(/\.[^.]+$/, "") || "ocr-result"}_ocr.txt`;
}

async function responseError(response: Response) {
  const payload = await response.json().catch(() => ({})) as { detail?: string };
  if (response.status === 401) return "请先登录后再使用 OCR 文字识别";
  return payload.detail || `识别失败（${response.status}）`;
}

function wait(milliseconds: number) {
  return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

async function waitForResult(jobId: string, provider: OcrProvider): Promise<OcrResult> {
  const deadline = Date.now() + 15 * 60 * 1000;
  while (Date.now() < deadline) {
    await wait(1500);
    const response = await fetch(`/api/auth/ocr?job_id=${encodeURIComponent(jobId)}&provider=${provider}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!response.ok) throw new Error(await responseError(response));
    const task = await response.json() as OcrTask;
    if (task.status === "completed" && task.result) return task.result;
    if (task.status === "failed") throw new Error(task.error || "OCR 识别失败，请稍后重试");
  }
  throw new Error("OCR 处理超时，请减少 PDF 页数后重试");
}

export default function OcrPage() {
  const [provider, setProvider] = useState<OcrProvider>(DEFAULT_PROVIDER);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<"idle" | "recognizing" | "success" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<OcrResult | null>(null);
  const [selectedPage, setSelectedPage] = useState<number | "all">(1);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { pendingFile, clearPendingFile } = useDocumentUpload();

  useEffect(() => {
    if (!file || file.type === "application/pdf") { setPreview(""); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectFile = (selected?: File) => {
    if (!selected) return;
    const rules = PROVIDER_RULES[provider];
    const extension = selected.name.split(".").pop()?.toLowerCase();
    if (!extension || !(rules.extensions as readonly string[]).includes(extension)) { setError(`${rules.label}仅支持 ${rules.description.split("，")[0]} 文件`); setPhase("error"); return; }
    if (!selected.size) { setError("文件不能为空"); setPhase("error"); return; }
    if (selected.size > rules.maxBytes) { setError(`${rules.label}文件大小超出限制：${rules.description}`); setPhase("error"); return; }
    setFile(selected); setResult(null); setSelectedPage(1); setError(""); setCopied(false); setProgress(0); setPhase("idle");
  };

  useEffect(() => {
    if (!pendingFile) return;
    const queuedFile = pendingFile;
    clearPendingFile();
    selectFile(queuedFile);
    // Consume a file forwarded from another document tool only once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFile, clearPendingFile]);

  const drop = (event: DragEvent) => {
    event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0]);
  };

  const recognize = async () => {
    if (!file) return;
    const rules = PROVIDER_RULES[provider];
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    if (!(rules.extensions as readonly string[]).includes(extension) || file.size > rules.maxBytes) {
      setPhase("error"); setError(`当前文件不符合${rules.label}要求：${rules.description}`); return;
    }
    setPhase("recognizing"); setProgress(12); setError(""); setResult(null); setCopied(false);
    const timer = window.setInterval(() => setProgress(value => Math.min(92, value + Math.max(1, Math.round((94 - value) / 10)))), 600);
    try {
      const form = new FormData(); form.set("file", file, file.name);
      const response = await fetch(`/api/auth/ocr?provider=${provider}`, { method: "POST", credentials: "include", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      const created = await response.json() as OcrTask | OcrResult;
      const recognized = "job_id" in created
        ? await waitForResult(created.job_id, provider)
        : created;
      setResult(recognized); setSelectedPage(recognized.pages[0]?.page_number || "all"); setProgress(100); setPhase("success");
      void recordProcessingHistory({
        sourceFilename: file.name,
        sourceFileSize: file.size,
        category: file.name.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
        toolType: "ocr",
        toolLabel: "OCR 文字识别",
        outputFilename: outputName(file.name),
      });
    } catch (exception) {
      setPhase("error"); setError(exception instanceof Error ? exception.message : "OCR 识别失败，请稍后重试");
    } finally { window.clearInterval(timer); }
  };

  const reset = () => {
    setFile(null); setResult(null); setSelectedPage(1); setError(""); setCopied(false); setProgress(0); setPhase("idle");
    if (input.current) input.current.value = "";
  };

  const changeProvider = (nextProvider: OcrProvider) => {
    if (nextProvider === provider) return;
    setProvider(nextProvider);
    setFile(null); setResult(null); setSelectedPage(1); setError(""); setCopied(false); setProgress(0); setPhase("idle");
    if (input.current) input.current.value = "";
  };

  const copyText = async () => {
    if (!result?.full_text) return;
    await navigator.clipboard.writeText(result.full_text); setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const downloadText = () => {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([result.full_text], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = outputName(result.filename); anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const busy = phase === "recognizing";
  const activePage = result && selectedPage !== "all"
    ? result.pages.find(page => page.page_number === selectedPage) || result.pages[0]
    : null;
  const displayedText = selectedPage === "all" ? result?.full_text : activePage?.text;
  const displayedLines = selectedPage === "all" ? result?.total_lines : activePage?.lines.length;
  const displayedConfidence = activePage
    ? (() => {
        const values = activePage.lines.map(line => line.confidence).filter((value): value is number => value !== null);
        return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
      })()
    : result?.average_confidence;
  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/pdf-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 PDF 与文档工具</Link>
    <section>
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 p-7 text-white shadow-lg shadow-blue-200/50 dark:shadow-none sm:p-9"><MdImageSearch size={40}/><h1 className="mt-4 text-3xl font-extrabold">OCR 文字识别</h1><p className="mt-2 max-w-2xl text-blue-50">使用开源 PaddleOCR 识别图片和扫描版 PDF，支持中文、英文与数字，结果可复制和导出。</p></div>
      <div className="card mt-5 p-5 sm:p-6">
        {PROVIDER_SWITCH_ENABLED && <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-900/40">
          <div><p className="text-sm font-semibold">OCR 服务</p><p className="mt-1 text-xs text-slate-500">两个服务独立运行，切换服务会清空当前文件。</p></div>
          <div className="inline-flex rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
            {(["parse-video", "longtian"] as OcrProvider[]).map(item => <button key={item} type="button" onClick={() => changeProvider(item)} disabled={busy} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${provider === item ? "bg-white text-blue-600 shadow-sm dark:bg-slate-700 dark:text-blue-400" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}>{PROVIDER_RULES[item].label}</button>)}
          </div>
        </div>}
        {result && file ? <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdInsertDriveFile size={28}/></span>
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)} · {result.total_pages} 页 · {result.file_type.toUpperCase()}</p></div>
          <div className="flex gap-3"><button onClick={reset} className="h-10 rounded-xl border border-slate-200 px-5 text-sm font-semibold hover:border-blue-300 hover:text-blue-600 dark:border-slate-700">重新上传</button><button onClick={recognize} disabled={busy} className="h-10 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-md shadow-blue-200 disabled:opacity-60 dark:shadow-none">重新识别</button></div>
        </div> : <>
        {!file ? <div onClick={() => input.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-14 text-center transition ${dragging ? "border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500"} dark:bg-blue-950/20`}>
          <input ref={input} type="file" accept={provider === "longtian" ? ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" : ".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"} hidden onChange={event => selectFile(event.target.files?.[0])}/>
          <MdCloudUpload className="mx-auto text-blue-600" size={60}/><h2 className="mt-3 text-lg font-bold">点击上传或拖拽文件到这里</h2><p className="mt-2 text-sm text-slate-500">{PROVIDER_RULES[provider].label}：{PROVIDER_RULES[provider].description}，PDF 最多 20 页</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white">选择文件</span>
        </div> : <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="grid min-h-64 place-items-center overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">{preview ? <img src={preview} alt="待识别文件预览" className="max-h-80 max-w-full object-contain"/> : <div className="text-center"><MdPictureAsPdf className="mx-auto text-blue-500" size={64}/><p className="mt-2 text-sm text-slate-500">PDF 文档</p></div>}</div>
          <div><div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdInsertDriveFile size={25}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</p></div><button onClick={reset} disabled={busy} aria-label="移除文件" className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={22}/></button></div>
            <div className="mt-4 rounded-2xl border border-slate-200 p-5 text-sm leading-6 text-slate-500 dark:border-slate-700"><b className="text-slate-800 dark:text-slate-100">识别说明</b><p className="mt-2">扫描件越清晰，识别准确率越高。倾斜、模糊、低分辨率图片可能影响结果；首次识别需要加载 PaddleOCR 模型，耗时会更长。</p></div>
            <button onClick={recognize} disabled={busy} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:cursor-wait disabled:opacity-60">{busy ? <><MdRefresh className="animate-spin"/>正在识别文字...</> : <><MdImageSearch/>开始识别</>}</button>
          </div>
        </div>}
        </>}

        {busy && <div className="mt-5"><div className="flex justify-between text-sm"><span>正在使用 PaddleOCR 分析页面...</span><span className="text-blue-600">{progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }}/></div></div>}
        {error && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20}/>{error}</div>}
      </div>
    </section>

    {result && <>
    <section className="card mt-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><MdCheckCircle className="text-emerald-500" size={34}/><div><h2 className="text-xl font-bold">识别完成</h2><p className="mt-1 text-xs text-slate-500">{result.engine} · {result.total_pages} 页 · {result.total_lines} 行{result.average_confidence !== null ? ` · 平均置信度 ${(result.average_confidence * 100).toFixed(1)}%` : ""}</p></div></div><div className="flex gap-2"><button onClick={copyText} disabled={!result.full_text} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold disabled:opacity-40 dark:border-slate-700"><MdContentCopy/>{copied ? "已复制" : "复制全文"}</button><button onClick={downloadText} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><MdDownload/>导出 TXT</button></div></div>
      {!result.full_text && <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-700">未识别到文字，请尝试上传更清晰的图片或提高扫描分辨率。</div>}
      <div className="mt-6 grid min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 lg:grid-cols-[180px_minmax(0,1fr)] dark:border-slate-700">
        <nav className="border-b border-slate-200 bg-slate-50/70 p-3 lg:border-b-0 lg:border-r dark:border-slate-700 dark:bg-slate-900/40">
          <button onClick={() => setSelectedPage("all")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${selectedPage === "all" ? "bg-blue-100 text-blue-600 dark:bg-blue-500/15" : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"}`}><MdInsertDriveFile className="shrink-0"/><span><b className="block">全部页面</b><small className="mt-1 block font-normal text-slate-400">{result.total_lines} 行</small></span></button>
          <div className="mt-2 max-h-[570px] space-y-1 overflow-y-auto pr-1">{result.pages.map(page => <button key={page.page_number} onClick={() => setSelectedPage(page.page_number)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${selectedPage === page.page_number ? "bg-blue-100 text-blue-600 dark:bg-blue-500/15" : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"}`}><MdInsertDriveFile className="shrink-0"/><span><b className="block">第 {page.page_number} 页</b><small className="mt-1 block font-normal text-slate-400">{page.lines.length} 行</small></span></button>)}</div>
        </nav>
        <article className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-700"><h3 className="font-bold">{selectedPage === "all" ? "全部页面" : `第 ${activePage?.page_number || 1} 页`}</h3><span className="text-xs text-slate-400">{displayedLines || 0} 行{displayedConfidence !== null && displayedConfidence !== undefined ? ` · 置信度 ${(displayedConfidence * 100).toFixed(1)}%` : ""}</span></div>
          <div className="mt-4 min-h-[420px] rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"><pre className="whitespace-pre-wrap break-words font-sans text-sm leading-8 text-slate-700 dark:text-slate-200">{displayedText || "本页未识别到文字"}</pre></div>
        </article>
      </div>
    </section>
    <div className="mt-5 flex gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-5 text-slate-500 dark:border-blue-900 dark:bg-blue-950/20"><MdErrorOutline className="shrink-0 text-blue-500" size={18}/><span>提示：识别结果可能存在个别错字，请仔细核对。如需更高识别效果，可尝试提高图片清晰度或调整 PDF 渲染精度。</span></div>
    </>}
  </div>;
}
