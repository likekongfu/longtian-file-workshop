"use client";

import Link from "next/link";
import { DragEvent, useEffect, useRef, useState } from "react";
import {
  MdArrowBack,
  MdAutoFixHigh,
  MdBlurOn,
  MdCheckCircle,
  MdCloudUpload,
  MdDeleteOutline,
  MdDownload,
  MdErrorOutline,
  MdImage,
  MdPalette,
  MdPhotoLibrary,
  MdRefresh,
  MdWallpaper,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";

type BackgroundMode = "color" | "image" | "blur";
type OutputFormat = "png" | "jpg";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const COLOR_PRESETS = [
  { label: "白色", value: "#FFFFFF" },
  { label: "红色", value: "#FF0000" },
  { label: "蓝色", value: "#438EDB" },
];

function validateFile(file: File, label: string) {
  if (!ALLOWED_TYPES.has(file.type)) return `${label}仅支持 JPG、PNG、WebP 图片`;
  if (!file.size) return `${label}不能为空`;
  if (file.size > MAX_FILE_BYTES) return `${label}不能超过 10MB`;
  return "";
}

function formatBytes(bytes: number) {
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
}

function outputName(filename: string, format: OutputFormat) {
  return `${filename.replace(/\.[^.]+$/, "") || "image"}_new-background.${format}`;
}

async function responseError(response: Response) {
  const payload = await response.json().catch(() => ({})) as { detail?: string };
  return payload.detail || `背景替换失败（${response.status}）`;
}

function useObjectUrl(file: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    const nextUrl = URL.createObjectURL(file);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);
  return url;
}

export default function BackgroundReplacePage() {
  const [image, setImage] = useState<File | null>(null);
  const [background, setBackground] = useState<File | null>(null);
  const [mode, setMode] = useState<BackgroundMode>("color");
  const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
  const [blurRadius, setBlurRadius] = useState(20);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("png");
  const [result, setResult] = useState<Blob | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const backgroundInput = useRef<HTMLInputElement>(null);
  const sourceUrl = useObjectUrl(image);
  const backgroundUrl = useObjectUrl(background);
  const resultUrl = useObjectUrl(result);

  const chooseImage = (selected?: File) => {
    if (!selected) return;
    const message = validateFile(selected, "原图");
    if (message) { setError(message); return; }
    setImage(selected); setResult(null); setError("");
  };

  const chooseBackground = (selected?: File) => {
    if (!selected) return;
    const message = validateFile(selected, "背景图");
    if (message) { setError(message); return; }
    setBackground(selected); setResult(null); setError("");
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    chooseImage(event.dataTransfer.files[0]);
  };

  const reset = () => {
    setImage(null); setBackground(null); setResult(null); setError("");
    if (imageInput.current) imageInput.current.value = "";
    if (backgroundInput.current) backgroundInput.current.value = "";
  };

  const process = async () => {
    if (!image) return;
    if (mode === "image" && !background) { setError("请选择一张背景图片"); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const form = new FormData();
      form.set("image", image, image.name);
      form.set("mode", mode);
      form.set("background_color", backgroundColor.toUpperCase());
      form.set("blur_radius", String(blurRadius));
      form.set("output_format", outputFormat);
      if (mode === "image" && background) form.set("background", background, background.name);

      const response = await fetch("/api/ai/replace-background", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      const blob = await response.blob();
      const expectedType = outputFormat === "jpg" ? "image/jpeg" : "image/png";
      if (!blob.size || !blob.type.startsWith(expectedType)) throw new Error("背景替换服务返回了无效图片");
      setResult(blob);
      void recordProcessingHistory({
        sourceFilename: image.name,
        sourceFileSize: image.size + (background?.size || 0),
        category: "ai",
        toolType: "background-replace",
        toolLabel: "AI 背景替换",
        outputFilename: outputName(image.name, outputFormat),
      });
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "AI 背景替换失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!result || !image) return;
    const url = URL.createObjectURL(result);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = outputName(image.name, outputFormat); anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/ai-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 AI 工具</Link>
    <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-orange-500 via-rose-500 to-violet-600 p-7 text-white shadow-xl shadow-orange-200/40 dark:shadow-none sm:p-9"><MdWallpaper size={42}/><h1 className="mt-4 text-3xl font-extrabold">AI 背景替换</h1><p className="mt-2 text-orange-50">智能识别图片主体，替换为纯色、指定图片或自然模糊背景。</p></section>

    <section className="card mt-5 p-5 sm:p-7">
      {!image ? <div onClick={() => imageInput.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-16 text-center transition ${dragging ? "border-orange-500 bg-orange-100/70" : "border-orange-300 bg-orange-50/40 hover:border-orange-500"} dark:bg-orange-950/20`}><input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden onChange={event => chooseImage(event.target.files?.[0])}/><MdCloudUpload className="mx-auto text-orange-500" size={60}/><h2 className="mt-3 text-lg font-bold">点击上传或拖拽原图到这里</h2><p className="mt-2 text-sm text-slate-500">支持 JPG、PNG、WebP，单张图片不超过 10MB</p><span className="mt-5 inline-flex rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white">选择原图</span></div> : <>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/15"><MdImage size={25}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{image.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(image.size)}</p></div><button onClick={reset} disabled={busy} aria-label="移除原图" className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={22}/></button></div>

        <div className="mt-5 rounded-2xl border border-slate-200 p-5 dark:border-slate-700"><h2 className="font-bold">选择背景方式</h2><div className="mt-3 grid gap-3 sm:grid-cols-3">{([{ value: "color", label: "纯色背景", icon: MdPalette }, { value: "image", label: "背景图片", icon: MdPhotoLibrary }, { value: "blur", label: "模糊背景", icon: MdBlurOn }] as const).map(item => <button key={item.value} onClick={() => { setMode(item.value); setResult(null); setError(""); }} className={`flex h-12 items-center justify-center gap-2 rounded-xl border font-semibold transition ${mode === item.value ? "border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-950/30" : "border-slate-200 hover:border-orange-300 dark:border-slate-700"}`}><item.icon size={20}/>{item.label}</button>)}</div>

          {mode === "color" && <div className="mt-5"><p className="text-sm font-semibold">背景颜色</p><div className="mt-3 flex flex-wrap items-center gap-3">{COLOR_PRESETS.map(color => <button key={color.value} onClick={() => { setBackgroundColor(color.value); setResult(null); }} className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm ${backgroundColor.toUpperCase() === color.value ? "border-orange-500 ring-2 ring-orange-100" : "border-slate-200 dark:border-slate-700"}`}><span className="h-5 w-5 rounded-full border border-black/10" style={{ backgroundColor: color.value }}/>{color.label}</button>)}<label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700"><input type="color" value={backgroundColor} onChange={event => { setBackgroundColor(event.target.value.toUpperCase()); setResult(null); }} className="h-6 w-8 cursor-pointer"/>自定义 {backgroundColor.toUpperCase()}</label></div></div>}

          {mode === "image" && <div className="mt-5"><p className="text-sm font-semibold">背景图片</p>{background ? <div className="mt-3 flex items-center gap-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">{backgroundUrl ? <img src={backgroundUrl} alt="背景预览" className="h-16 w-20 rounded-lg object-cover"/> : <div className="grid h-16 w-20 place-items-center rounded-lg bg-slate-200 text-xs text-slate-400 dark:bg-slate-700">加载中</div>}<div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{background.name}</p><p className="text-xs text-slate-500">{formatBytes(background.size)} · 将居中裁剪</p></div><button onClick={() => { setBackground(null); setResult(null); if (backgroundInput.current) backgroundInput.current.value = ""; }} className="p-2 text-slate-400 hover:text-red-500"><MdDeleteOutline size={21}/></button></div> : <button onClick={() => backgroundInput.current?.click()} className="mt-3 flex h-28 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-sm text-slate-500 hover:border-orange-400 hover:text-orange-600"><MdPhotoLibrary size={30}/><span className="mt-2 font-semibold">选择背景图片</span></button>}<input ref={backgroundInput} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden onChange={event => chooseBackground(event.target.files?.[0])}/></div>}

          {mode === "blur" && <label className="mt-5 block text-sm font-semibold">模糊半径：{blurRadius}px<input type="range" min="0" max="100" step="1" value={blurRadius} onChange={event => { setBlurRadius(Number(event.target.value)); setResult(null); }} className="mt-3 w-full accent-orange-500"/><span className="mt-1 flex justify-between text-xs font-normal text-slate-400"><span>清晰</span><span>强模糊</span></span></label>}

          <div className="mt-5"><p className="text-sm font-semibold">输出格式</p><div className="mt-2 inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">{(["png", "jpg"] as OutputFormat[]).map(format => <button key={format} onClick={() => { setOutputFormat(format); setResult(null); }} className={`rounded-lg px-5 py-2 text-sm font-semibold uppercase ${outputFormat === format ? "bg-white text-orange-600 shadow-sm dark:bg-slate-700" : "text-slate-500"}`}>{format}</button>)}</div></div>
        </div>

        <div className={`mt-5 grid gap-4 ${resultUrl ? "lg:grid-cols-2" : ""}`}><div><div className="mb-2 flex items-center justify-between"><h3 className="font-bold">原始图片</h3><span className="text-xs text-slate-400">处理前</span></div><div className="grid min-h-[360px] place-items-center overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">{sourceUrl ? <img src={sourceUrl} alt="原始图片" className="max-h-[500px] max-w-full object-contain"/> : <span className="text-sm text-slate-400">正在生成预览...</span>}</div></div>{resultUrl && <div><div className="mb-2 flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><MdCheckCircle className="text-emerald-500"/>背景替换结果</h3><span className="text-xs text-emerald-500">处理完成</span></div><div className="grid min-h-[360px] place-items-center overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-800"><img src={resultUrl} alt="背景替换结果" className="max-h-[500px] max-w-full object-contain"/></div></div>}</div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">{resultUrl ? <><button onClick={reset} className="h-12 flex-1 rounded-xl border border-slate-200 font-semibold hover:border-orange-300 hover:text-orange-600 dark:border-slate-700">重新上传</button><button onClick={process} disabled={busy} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-orange-200 font-semibold text-orange-600 disabled:opacity-50"><MdRefresh className={busy ? "animate-spin" : ""}/>{busy ? "正在重新处理..." : "重新生成"}</button><button onClick={download} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 font-semibold text-white"><MdDownload/>下载 {outputFormat.toUpperCase()}</button></> : <button onClick={process} disabled={busy || (mode === "image" && !background)} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <><MdRefresh className="animate-spin"/>AI 正在替换背景...</> : <><MdAutoFixHigh/>开始替换背景</>}</button>}</div>
      </>}
      {error && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20}/>{error}</div>}
    </section>
  </div>;
}
