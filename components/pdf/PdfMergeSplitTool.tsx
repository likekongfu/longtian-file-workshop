"use client";

import { useState } from "react";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { MdArrowDownward, MdArrowUpward, MdCallMerge, MdCallSplit, MdDeleteOutline, MdDownload, MdPictureAsPdf } from "react-icons/md";
import { ErrorNotice, PdfDropZone, PdfToolShell, SuccessNotice, baseName, downloadBlob, formatBytes, parsePageGroups, pdfBlob, validatePdf } from "./PdfToolUi";
import { batchSource, recordProcessingHistory } from "@/lib/processingHistory";

type PdfItem = { id: string; file: File; pages: number };

async function pageCount(file: File) {
  const document = await PDFDocument.load(await file.arrayBuffer());
  return document.getPageCount();
}

export function PdfMergeSplitTool() {
  const [mode, setMode] = useState<"merge" | "split">("merge");
  const [files, setFiles] = useState<PdfItem[]>([]);
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitPages, setSplitPages] = useState(0);
  const [ranges, setRanges] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const addMergeFiles = async (selected: File[]) => {
    setError(""); setSuccess("");
    const additions: PdfItem[] = [];
    for (const file of selected) {
      const invalid = validatePdf(file);
      if (invalid) { setError(`${file.name}：${invalid}`); continue; }
      try {
        additions.push({ id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`, file, pages: await pageCount(file) });
      } catch { setError(`${file.name} 无法读取，文件可能已损坏或被加密`); }
    }
    setFiles(current => [...current, ...additions]);
  };

  const chooseSplitFile = async (selected: File[]) => {
    const file = selected[0];
    if (!file) return;
    setError(""); setSuccess("");
    const invalid = validatePdf(file);
    if (invalid) { setError(invalid); return; }
    try {
      const count = await pageCount(file);
      setSplitFile(file); setSplitPages(count); setRanges(`1-${count}`);
    } catch { setError("PDF 无法读取，文件可能已损坏或被加密"); }
  };

  const move = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= files.length) return;
    setFiles(current => { const next = [...current]; [next[index], next[nextIndex]] = [next[nextIndex], next[index]]; return next; });
  };

  const merge = async () => {
    if (files.length < 2) { setError("请至少添加两个 PDF 文件"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      const output = await PDFDocument.create();
      for (const item of files) {
        const source = await PDFDocument.load(await item.file.arrayBuffer());
        const pages = await output.copyPages(source, source.getPageIndices());
        pages.forEach(page => output.addPage(page));
      }
      const bytes = await output.save();
      const outputName = `merged-${new Date().toISOString().slice(0, 10)}.pdf`;
      downloadBlob(pdfBlob(bytes), outputName);
      setSuccess(`合并完成，共 ${output.getPageCount()} 页，文件已开始下载`);
      void recordProcessingHistory({ ...batchSource(files.map(item => item.file)), category: "pdf", toolType: "pdf-merge", toolLabel: "PDF 合并", outputFilename: outputName });
    } catch { setError("合并失败，请确认所有 PDF 均未加密且文件完整"); }
    finally { setBusy(false); }
  };

  const split = async () => {
    if (!splitFile) { setError("请先选择需要拆分的 PDF"); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      const groups = parsePageGroups(ranges, splitPages);
      const sourceBytes = await splitFile.arrayBuffer();
      const zip = new JSZip();
      const outputFiles: Array<{ name: string; bytes: Uint8Array }> = [];
      for (let index = 0; index < groups.length; index++) {
        const source = await PDFDocument.load(sourceBytes);
        const output = await PDFDocument.create();
        const pages = await output.copyPages(source, groups[index].map(page => page - 1));
        pages.forEach(page => output.addPage(page));
        const suffix = groups[index].length === 1 ? `${groups[index][0]}` : `${groups[index][0]}-${groups[index].at(-1)}`;
        outputFiles.push({ name: `${baseName(splitFile.name)}_pages_${suffix}.pdf`, bytes: await output.save() });
      }
      const outputName = outputFiles.length === 1 ? outputFiles[0].name : `${baseName(splitFile.name)}_split.zip`;
      if (outputFiles.length === 1) downloadBlob(pdfBlob(outputFiles[0].bytes), outputName);
      else {
        outputFiles.forEach(file => zip.file(file.name, file.bytes));
        downloadBlob(await zip.generateAsync({ type: "blob" }), outputName);
      }
      setSuccess(`拆分完成，已生成 ${outputFiles.length} 个 PDF${outputFiles.length > 1 ? " 并打包为 ZIP" : ""}`);
      void recordProcessingHistory({ sourceFilename: splitFile.name, sourceFileSize: splitFile.size, category: "pdf", toolType: "pdf-split", toolLabel: "PDF 拆分", outputFilename: outputName });
    } catch (processingError) { setError(processingError instanceof Error ? processingError.message : "拆分失败"); }
    finally { setBusy(false); }
  };

  return <PdfToolShell title="PDF 合并拆分" description="在浏览器本地合并多个 PDF，或按指定页码范围拆分为独立文件。" icon={MdCallSplit}>
    <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"><button onClick={() => { setMode("merge"); setError(""); setSuccess(""); }} className={`flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition ${mode === "merge" ? "bg-white text-blue-600 shadow-sm dark:bg-slate-900" : "text-slate-500"}`}><MdCallMerge/>合并 PDF</button><button onClick={() => { setMode("split"); setError(""); setSuccess(""); }} className={`flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition ${mode === "split" ? "bg-white text-blue-600 shadow-sm dark:bg-slate-900" : "text-slate-500"}`}><MdCallSplit/>拆分 PDF</button></div>

    {mode === "merge" ? <div>
      <PdfDropZone multiple onFiles={addMergeFiles} label="选择多个 PDF，按列表顺序合并"/>
      {files.length > 0 && <div className="mt-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">文件顺序</h2><span className="text-xs text-slate-500">{files.length} 个文件 · {files.reduce((sum, item) => sum + item.pages, 0)} 页</span></div><div className="space-y-2">{files.map((item, index) => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdPictureAsPdf size={22}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{index + 1}. {item.file.name}</p><p className="mt-1 text-xs text-slate-500">{item.pages} 页 · {formatBytes(item.file.size)}</p></div><button onClick={() => move(index, -1)} disabled={index === 0} aria-label="上移" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-slate-800"><MdArrowUpward/></button><button onClick={() => move(index, 1)} disabled={index === files.length - 1} aria-label="下移" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-slate-800"><MdArrowDownward/></button><button onClick={() => setFiles(current => current.filter(file => file.id !== item.id))} aria-label="删除" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500"><MdDeleteOutline/></button></div>)}</div><button onClick={merge} disabled={busy || files.length < 2} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:opacity-50">{busy ? "正在合并..." : <><MdDownload/>合并并下载</>}</button></div>}
    </div> : <div>
      {!splitFile ? <PdfDropZone onFiles={chooseSplitFile} label="选择一个需要拆分的 PDF"/> : <><div className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-100 text-blue-600"><MdPictureAsPdf size={24}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{splitFile.name}</p><p className="mt-1 text-xs text-slate-500">{splitPages} 页 · {formatBytes(splitFile.size)}</p></div><button onClick={() => { setSplitFile(null); setSplitPages(0); }} className="text-sm font-semibold text-blue-600">更换</button></div><div className="mt-5"><label htmlFor="split-ranges" className="text-sm font-semibold">拆分页码范围</label><input id="split-ranges" value={ranges} onChange={event => setRanges(event.target.value)} placeholder="例如：1-3,4-6,8" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900"/><p className="mt-2 text-xs text-slate-500">每个逗号分隔的范围生成一个 PDF；多个结果会自动打包为 ZIP。</p><button onClick={split} disabled={busy} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:opacity-50">{busy ? "正在拆分..." : <><MdDownload/>拆分并下载</>}</button></div></>}
    </div>}
    <ErrorNotice message={error}/><SuccessNotice message={success}/>
  </PdfToolShell>;
}
