"use client";

import { useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import { MdBrandingWatermark, MdDownload, MdPictureAsPdf } from "react-icons/md";
import { ErrorNotice, PdfDropZone, PdfToolShell, SuccessNotice, baseName, downloadBlob, flattenUnique, formatBytes, parsePageGroups, pdfBlob, validatePdf } from "./PdfToolUi";
import { recordProcessingHistory } from "@/lib/processingHistory";

async function renderWatermark(text: string, color: string) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("当前浏览器不支持生成水印");
  const nativeSize = 64;
  context.font = `700 ${nativeSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  const width = Math.ceil(context.measureText(text).width + 48);
  canvas.width = Math.max(width, 100);
  canvas.height = 104;
  const drawing = canvas.getContext("2d");
  if (!drawing) throw new Error("当前浏览器不支持生成水印");
  drawing.clearRect(0, 0, canvas.width, canvas.height);
  drawing.font = `700 ${nativeSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  drawing.fillStyle = color;
  drawing.textAlign = "center";
  drawing.textBaseline = "middle";
  drawing.fillText(text, canvas.width / 2, canvas.height / 2);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("水印图片生成失败");
  return { bytes: await blob.arrayBuffer(), nativeSize };
}

export function PdfWatermarkTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState("龙天文件工坊");
  const [color, setColor] = useState("#2168f3");
  const [opacity, setOpacity] = useState(0.22);
  const [fontSize, setFontSize] = useState(42);
  const [rotation, setRotation] = useState(-30);
  const [position, setPosition] = useState("center");
  const [pages, setPages] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const chooseFile = async (selected: File[]) => {
    const next = selected[0];
    if (!next) return;
    setError(""); setSuccess("");
    const invalid = validatePdf(next);
    if (invalid) { setError(invalid); return; }
    try {
      const document = await PDFDocument.load(await next.arrayBuffer());
      setFile(next); setPageCount(document.getPageCount()); setPages("");
    } catch { setError("PDF 无法读取，文件可能已损坏或被加密"); }
  };

  const addWatermark = async () => {
    if (!file) return;
    if (!text.trim()) { setError("请输入水印文字"); return; }
    if (text.length > 80) { setError("水印文字不能超过 80 个字符"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      const selectedPages = pages.trim() ? flattenUnique(parsePageGroups(pages, pageCount)) : Array.from({ length: pageCount }, (_, index) => index + 1);
      const document = await PDFDocument.load(await file.arrayBuffer());
      const watermark = await renderWatermark(text.trim(), color);
      const image = await document.embedPng(watermark.bytes);
      const scale = fontSize / watermark.nativeSize;
      const imageWidth = image.width * scale;
      const imageHeight = image.height * scale;
      for (const pageNumber of selectedPages) {
        const page = document.getPage(pageNumber - 1);
        const { width, height } = page.getSize();
        const draw = (x: number, y: number) => page.drawImage(image, { x, y, width: imageWidth, height: imageHeight, opacity, rotate: degrees(rotation) });
        if (position === "tile") {
          const stepX = Math.max(imageWidth + 100, 190);
          const stepY = Math.max(imageHeight + 90, 135);
          for (let y = 35; y < height; y += stepY) for (let x = -20; x < width; x += stepX) draw(x, y);
        } else {
          const x = Math.max(24, (width - imageWidth) / 2);
          const y = position === "top" ? height - imageHeight - 55 : position === "bottom" ? 45 : (height - imageHeight) / 2;
          draw(x, y);
        }
      }
      const outputName = `${baseName(file.name)}_watermarked.pdf`;
      downloadBlob(pdfBlob(await document.save()), outputName);
      setSuccess(`已为 ${selectedPages.length} 页添加水印，文件已开始下载`);
      void recordProcessingHistory({ sourceFilename: file.name, sourceFileSize: file.size, category: "pdf", toolType: "pdf-watermark", toolLabel: "PDF 加水印", outputFilename: outputName });
    } catch (processingError) { setError(processingError instanceof Error ? processingError.message : "添加水印失败"); }
    finally { setBusy(false); }
  };

  return <PdfToolShell title="PDF 加水印" description="在浏览器本地添加中文文字水印，可调整样式、位置和应用页码。" icon={MdBrandingWatermark}>
    {!file ? <PdfDropZone onFiles={chooseFile} label="选择需要添加水印的 PDF"/> : <>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdPictureAsPdf size={24}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{pageCount} 页 · {formatBytes(file.size)}</p></div><button onClick={() => { setFile(null); setPageCount(0); setError(""); setSuccess(""); }} className="text-sm font-semibold text-blue-600">更换</button></div>
      <div className="mt-5 grid gap-5 rounded-2xl border border-slate-200 p-5 md:grid-cols-2 dark:border-slate-700">
        <label className="md:col-span-2"><span className="text-sm font-semibold">水印文字</span><input value={text} onChange={event => setText(event.target.value)} maxLength={80} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900"/></label>
        <label><span className="text-sm font-semibold">文字颜色</span><div className="mt-2 flex h-11 items-center gap-3 rounded-xl border border-slate-200 px-3 dark:border-slate-700"><input type="color" value={color} onChange={event => setColor(event.target.value)} className="h-7 w-10 cursor-pointer border-0 bg-transparent"/><span className="text-sm text-slate-500">{color.toUpperCase()}</span></div></label>
        <label><span className="text-sm font-semibold">位置</span><select value={position} onChange={event => setPosition(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="center">页面中央</option><option value="top">页面顶部</option><option value="bottom">页面底部</option><option value="tile">平铺水印</option></select></label>
        <label><span className="flex justify-between text-sm font-semibold"><span>字号</span><span className="text-blue-600">{fontSize}</span></span><input type="range" min="18" max="96" value={fontSize} onChange={event => setFontSize(Number(event.target.value))} className="mt-4 w-full accent-blue-600"/></label>
        <label><span className="flex justify-between text-sm font-semibold"><span>透明度</span><span className="text-blue-600">{Math.round(opacity * 100)}%</span></span><input type="range" min="5" max="80" value={opacity * 100} onChange={event => setOpacity(Number(event.target.value) / 100)} className="mt-4 w-full accent-blue-600"/></label>
        <label><span className="flex justify-between text-sm font-semibold"><span>旋转角度</span><span className="text-blue-600">{rotation}°</span></span><input type="range" min="-90" max="90" step="5" value={rotation} onChange={event => setRotation(Number(event.target.value))} className="mt-4 w-full accent-blue-600"/></label>
        <label><span className="text-sm font-semibold">应用页码</span><input value={pages} onChange={event => setPages(event.target.value)} placeholder={`留空应用全部 ${pageCount} 页`} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-blue-400 dark:border-slate-700 dark:bg-slate-900"/></label>
        <div className="md:col-span-2 rounded-xl bg-slate-100 p-5 text-center dark:bg-slate-800"><span className="inline-block max-w-full break-all font-bold" style={{ color, opacity, fontSize: `${Math.min(fontSize, 64)}px`, transform: `rotate(${rotation}deg)` }}>{text || "水印预览"}</span></div>
      </div>
      <button onClick={addWatermark} disabled={busy} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:opacity-50">{busy ? "正在添加水印..." : <><MdDownload/>添加水印并下载</>}</button>
    </>}
    <ErrorNotice message={error}/><SuccessNotice message={success}/>
  </PdfToolShell>;
}
