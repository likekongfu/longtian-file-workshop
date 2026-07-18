"use client";

import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { MdDeleteOutline, MdDownload, MdPictureAsPdf } from "react-icons/md";
import { ErrorNotice, PdfDropZone, PdfToolShell, SuccessNotice, baseName, downloadBlob, flattenUnique, formatBytes, parsePageGroups, pdfBlob, validatePdf } from "./PdfToolUi";
import { recordProcessingHistory } from "@/lib/processingHistory";

export function PdfDeletePagesTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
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

  const removePages = async () => {
    if (!file) return;
    setBusy(true); setError(""); setSuccess("");
    try {
      const deleting = flattenUnique(parsePageGroups(pages, pageCount));
      if (deleting.length >= pageCount) throw new Error("不能删除全部页面，请至少保留一页");
      const source = await PDFDocument.load(await file.arrayBuffer());
      const keep = source.getPageIndices().filter(index => !deleting.includes(index + 1));
      const output = await PDFDocument.create();
      const copied = await output.copyPages(source, keep);
      copied.forEach(page => output.addPage(page));
      const outputName = `${baseName(file.name)}_removed_pages.pdf`;
      downloadBlob(pdfBlob(await output.save()), outputName);
      setSuccess(`已删除第 ${deleting.join("、")} 页，保留 ${keep.length} 页，文件已开始下载`);
      void recordProcessingHistory({ sourceFilename: file.name, sourceFileSize: file.size, category: "pdf", toolType: "pdf-delete-pages", toolLabel: "删除 PDF 页面", outputFilename: outputName });
    } catch (processingError) { setError(processingError instanceof Error ? processingError.message : "删除页面失败"); }
    finally { setBusy(false); }
  };

  return <PdfToolShell title="删除 PDF 页面" description="输入需要移除的页码或范围，在浏览器中生成删除后的新 PDF。" icon={MdDeleteOutline}>
    {!file ? <PdfDropZone onFiles={chooseFile} label="选择需要删除页面的 PDF"/> : <>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdPictureAsPdf size={24}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{pageCount} 页 · {formatBytes(file.size)}</p></div><button onClick={() => { setFile(null); setPageCount(0); setError(""); setSuccess(""); }} className="text-sm font-semibold text-blue-600">更换</button></div>
      <div className="mt-5 rounded-2xl border border-slate-200 p-5 dark:border-slate-700"><label htmlFor="delete-pages" className="text-sm font-semibold">需要删除的页码</label><input id="delete-pages" value={pages} onChange={event => setPages(event.target.value)} placeholder={`例如：2,4-6（当前共 ${pageCount} 页）`} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900"/><p className="mt-2 text-xs leading-5 text-slate-500">支持单页和连续范围，使用英文逗号分隔。原始 PDF 不会被修改。</p></div>
      <button onClick={removePages} disabled={busy || !pages.trim()} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:opacity-50">{busy ? "正在生成..." : <><MdDownload/>删除页面并下载</>}</button>
    </>}
    <ErrorNotice message={error}/><SuccessNotice message={success}/>
  </PdfToolShell>;
}
