"use client";

import Link from "next/link";
import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { Transformer } from "markmap-lib";
import { Markmap } from "markmap-view";
import {
  MdAccountTree,
  MdArrowBack,
  MdCenterFocusStrong,
  MdCloudUpload,
  MdCode,
  MdDeleteOutline,
  MdDownload,
  MdErrorOutline,
  MdExpandLess,
  MdExpandMore,
  MdInsertDriveFile,
  MdImageSearch,
  MdNotes,
  MdRefresh,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";
import { useDocumentUpload } from "@/components/DocumentUploadContext";

type DetailLevel = "concise" | "standard" | "detailed";
type Language = "auto" | "zh" | "en";
type MindmapNode = { title: string; children: MindmapNode[] };
type MindmapResult = {
  tree: MindmapNode;
  markdown: string;
  node_count: number;
  depth: number;
};

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const transformer = new Transformer();

function validateDocument(file: File) {
  if (!/\.(pdf|docx|txt)$/i.test(file.name)) return "仅支持 PDF、Word（DOCX）和 TXT 文档";
  if (!file.size) return "文档不能为空";
  if (file.size > MAX_FILE_BYTES) return "文档不能超过 20MB";
  return "";
}

function formatBytes(bytes: number) {
  return bytes < 1048576
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1048576).toFixed(2)} MB`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function responseError(response: Response) {
  const payload = await response.json().catch(() => ({})) as { detail?: unknown };
  return typeof payload.detail === "string"
    ? payload.detail
    : `思维导图生成失败（${response.status}）`;
}

export function MindmapPage() {
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [maxDepth, setMaxDepth] = useState(3);
  const [detailLevel, setDetailLevel] = useState<DetailLevel>("standard");
  const [language, setLanguage] = useState<Language>("auto");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<MindmapResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const markmapRef = useRef<Markmap | null>(null);
  const rootRef = useRef<ReturnType<Transformer["transform"]>["root"] | null>(null);
  const { queueFile } = useDocumentUpload();
  const requiresOcr = Boolean(
    file?.name.toLowerCase().endsWith(".pdf") && /(扫描件|ocr\s*文字识别)/i.test(error),
  );

  useEffect(() => {
    if (!result || !svgRef.current) return;
    const { root } = transformer.transform(result.markdown);
    rootRef.current = root;
    markmapRef.current?.destroy();
    const markmap = Markmap.create(
      svgRef.current,
      {
        autoFit: true,
        duration: 350,
        initialExpandLevel: -1,
        maxInitialScale: 1.4,
        pan: true,
        zoom: true,
      },
      root,
    );
    markmapRef.current = markmap;
    void markmap.fit();
    return () => {
      markmap.destroy();
      if (markmapRef.current === markmap) markmapRef.current = null;
    };
  }, [result]);

  const chooseFile = (selected?: File) => {
    if (!selected) return;
    const message = validateDocument(selected);
    if (message) { setError(message); return; }
    setFile(selected); setResult(null); setError("");
  };

  const drop = (event: DragEvent) => {
    event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]);
  };

  const generate = async () => {
    if (inputMode === "file" && !file) { setError("请选择需要分析的文档"); return; }
    if (inputMode === "text" && !text.trim()) { setError("请输入需要分析的文本"); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const form = new FormData();
      if (inputMode === "file" && file) form.set("file", file, file.name);
      else form.set("text", text.trim());
      form.set("max_depth", String(maxDepth));
      form.set("detail_level", detailLevel);
      form.set("language", language);
      const response = await fetch("/api/ai/mindmap", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json() as MindmapResult;
      if (!payload.tree?.title || !payload.markdown || payload.node_count < 1) {
        throw new Error("思维导图服务返回了无效结果");
      }
      setResult(payload);
      void recordProcessingHistory({
        sourceFilename: file?.name || "直接文本",
        sourceFileSize: file?.size || new Blob([text]).size,
        category: "ai",
        toolType: "mind-map",
        toolLabel: "思维导图",
        outputFilename: `${file?.name.replace(/\.[^.]+$/, "") || "mindmap"}.md`,
      });
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "思维导图生成失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null); setText(""); setResult(null); setError("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const reupload = () => {
    reset();
    window.setTimeout(() => fileInput.current?.click(), 0);
  };

  const setExpandLevel = async (level: number) => {
    if (!markmapRef.current || !result) return;
    const { root } = transformer.transform(result.markdown);
    rootRef.current = root;
    await markmapRef.current.setData(root, { initialExpandLevel: level });
    await markmapRef.current.fit();
  };

  const exportSvg = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const { width, height } = svg.getBoundingClientRect();
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(Math.max(1, Math.round(width))));
    clone.setAttribute("height", String(Math.max(1, Math.round(height))));
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = markmapRef.current?.getStyleContent() || "";
    clone.prepend(style);
    downloadBlob(
      new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }),
      "mindmap.svg",
    );
  };

  const exportPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const { width, height } = svg.getBoundingClientRect();
    const exportWidth = Math.max(1, Math.round(width));
    const exportHeight = Math.max(1, Math.round(height));
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(exportWidth));
    clone.setAttribute("height", String(exportHeight));
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = markmapRef.current?.getStyleContent() || "";
    clone.prepend(style);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    const image = new Image();
    image.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = exportWidth * scale; canvas.height = exportHeight * scale;
      const context = canvas.getContext("2d");
      if (!context) { URL.revokeObjectURL(url); setError("浏览器无法创建 PNG 画布"); return; }
      context.scale(scale, scale);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, exportWidth, exportHeight);
      context.drawImage(image, 0, 0, exportWidth, exportHeight);
      canvas.toBlob(blob => {
        URL.revokeObjectURL(url);
        if (blob) downloadBlob(blob, "mindmap.png");
        else setError("PNG 导出失败");
      }, "image/png");
    };
    image.onerror = () => { URL.revokeObjectURL(url); setError("PNG 导出失败"); };
    image.src = url;
  };

  return <div className="mx-auto max-w-7xl p-5 sm:p-8">
    <Link href="/ai-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 AI 工具</Link>
    <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 p-7 text-white shadow-xl shadow-orange-200/50 sm:p-9 dark:shadow-none"><MdAccountTree size={44}/><h1 className="mt-4 text-3xl font-extrabold">AI 思维导图</h1><p className="mt-2 max-w-2xl text-orange-50">上传文档或粘贴文本，AI 自动提取结构并生成可交互、可导出的思维导图。</p></section>

    {!result ? <section className="card mt-5 p-5 sm:p-7">
      <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"><button onClick={() => { setInputMode("file"); setResult(null); setError(""); }} className={`rounded-lg px-5 py-2 text-sm font-semibold ${inputMode === "file" ? "bg-white text-orange-600 shadow-sm dark:bg-slate-700" : "text-slate-500"}`}><MdInsertDriveFile className="mr-1 inline"/>上传文档</button><button onClick={() => { setInputMode("text"); setResult(null); setError(""); }} className={`rounded-lg px-5 py-2 text-sm font-semibold ${inputMode === "text" ? "bg-white text-orange-600 shadow-sm dark:bg-slate-700" : "text-slate-500"}`}><MdNotes className="mr-1 inline"/>直接文本</button></div>

      {inputMode === "file" ? (!file ? <div onClick={() => fileInput.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`mt-5 cursor-pointer rounded-2xl border-2 border-dashed px-5 py-16 text-center transition ${dragging ? "border-orange-500 bg-orange-100/70" : "border-orange-300 bg-orange-50/40 hover:border-orange-500"} dark:bg-orange-950/20`}><input ref={fileInput} type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(event: ChangeEvent<HTMLInputElement>) => chooseFile(event.target.files?.[0])}/><MdCloudUpload className="mx-auto text-orange-500" size={60}/><h2 className="mt-3 text-lg font-bold">点击上传或拖拽文档到这里</h2><p className="mt-2 text-sm text-slate-500">支持 PDF、Word（DOCX）、TXT，最大 20MB</p><span className="mt-5 inline-flex rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white">选择文档</span></div> : <div className="mt-5 flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/15"><MdInsertDriveFile size={25}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</p></div><button onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }} className="p-2 text-slate-400 hover:text-red-500"><MdDeleteOutline size={22}/></button></div>) : <textarea value={text} onChange={event => setText(event.target.value)} placeholder="粘贴需要整理为思维导图的文本内容……" className="mt-5 min-h-64 w-full resize-y rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-7 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100 dark:border-slate-700 dark:bg-slate-900"/>}

      <div className="mt-5 grid gap-4 rounded-2xl border border-slate-200 p-5 sm:grid-cols-3 dark:border-slate-700"><label className="text-sm font-semibold">详细程度<select value={detailLevel} onChange={event => setDetailLevel(event.target.value as DetailLevel)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"><option value="concise">精简</option><option value="standard">标准</option><option value="detailed">详细</option></select></label><label className="text-sm font-semibold">最大层级：{maxDepth}<input type="range" min="2" max="5" step="1" value={maxDepth} onChange={event => setMaxDepth(Number(event.target.value))} className="mt-5 w-full accent-orange-500"/></label><label className="text-sm font-semibold">输出语言<select value={language} onChange={event => setLanguage(event.target.value as Language)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900"><option value="auto">跟随原文</option><option value="zh">简体中文</option><option value="en">English</option></select></label></div>
      <button onClick={generate} disabled={busy || (inputMode === "file" ? !file : !text.trim())} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <><MdRefresh className="animate-spin"/>AI 正在分析文档结构...</> : <><MdAccountTree/>生成思维导图</>}</button>
      {error && <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><div className="flex gap-2"><MdErrorOutline className="shrink-0" size={20}/><span>{error}</span></div>{requiresOcr && <div className="mt-3 flex flex-col gap-3 sm:flex-row"><Link href="/ocr" onClick={() => { if (file) queueFile(file); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white"><MdImageSearch/>前往 OCR 文字识别</Link><button onClick={reupload} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 font-semibold text-red-600 dark:bg-slate-900"><MdCloudUpload/>重新上传</button></div>}</div>}
    </section> : <section className="card mt-5 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-700 lg:flex-row lg:items-center"><div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold">{result.tree.title}</h2><p className="mt-1 text-xs text-slate-500">{result.node_count} 个节点 · {result.depth} 层 · 滚轮缩放，拖动画布，点击节点圆点折叠</p></div><div className="flex flex-wrap gap-2"><button onClick={() => void markmapRef.current?.fit()} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:text-orange-600 dark:border-slate-700"><MdCenterFocusStrong/>适应画布</button><button onClick={() => void setExpandLevel(-1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:text-orange-600 dark:border-slate-700"><MdExpandMore/>全部展开</button><button onClick={() => void setExpandLevel(2)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:text-orange-600 dark:border-slate-700"><MdExpandLess/>全部折叠</button></div></div>
      <div className="h-[620px] min-h-[420px] bg-white dark:bg-slate-950"><svg ref={svgRef} width={1200} height={620} viewBox="0 0 1200 620" className="block h-full w-full"/></div>
      <div className="flex flex-col gap-3 border-t border-slate-200 p-4 dark:border-slate-700 sm:flex-row"><button onClick={reset} className="h-11 flex-1 rounded-xl border border-slate-200 font-semibold hover:border-orange-300 hover:text-orange-600 dark:border-slate-700">重新生成</button><button onClick={exportSvg} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-orange-200 font-semibold text-orange-600"><MdCode/>导出 SVG</button><button onClick={exportPng} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-orange-200 font-semibold text-orange-600"><MdDownload/>导出 PNG</button><button onClick={() => downloadBlob(new Blob([result.markdown], { type: "text/markdown;charset=utf-8" }), "mindmap.md")} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 font-semibold text-white"><MdDownload/>导出 Markdown</button></div>
      {error && <div className="m-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600"><MdErrorOutline size={20}/>{error}</div>}
    </section>}
  </div>;
}
