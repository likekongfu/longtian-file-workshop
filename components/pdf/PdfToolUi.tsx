"use client";

import Link from "next/link";
import { DragEvent, ReactNode, useRef, useState } from "react";
import { IconType } from "react-icons";
import { MdArrowBack, MdCloudUpload, MdLockOutline, MdOfflineBolt, MdPictureAsPdf } from "react-icons/md";

export const MAX_PDF_BYTES = 100 * 1024 * 1024;

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function baseName(filename: string) {
  return filename.replace(/\.pdf$/i, "") || "document";
}

export function validatePdf(file: File) {
  if (!file.name.toLowerCase().endsWith(".pdf")) return "仅支持 PDF 文件";
  if (file.size === 0) return "PDF 文件不能为空";
  if (file.size > MAX_PDF_BYTES) return "单个 PDF 文件不能超过 100MB";
  return "";
}

export function pdfBlob(bytes: Uint8Array) {
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function parsePageGroups(input: string, pageCount: number) {
  const normalized = input.replace(/，/g, ",").trim();
  if (!normalized) throw new Error("请输入页码，例如 1-3,5");
  return normalized.split(",").map(part => {
    const value = part.trim();
    if (!value) throw new Error("页码格式不正确");
    const range = value.match(/^(\d+)\s*-\s*(\d+)$/);
    const start = range ? Number(range[1]) : 0;
    const end = range ? Number(range[2]) : 0;
    const pages = range && end >= start
      ? Array.from({ length: end - start + 1 }, (_, index) => start + index)
      : /^\d+$/.test(value) ? [Number(value)] : [];
    if (!pages.length || pages.some(page => page < 1 || page > pageCount)) {
      throw new Error(`页码“${value}”超出 1-${pageCount} 或格式不正确`);
    }
    return pages;
  });
}

export function flattenUnique(groups: number[][]) {
  return [...new Set(groups.flat())].sort((a, b) => a - b);
}

export function PdfToolShell({ title, description, icon: Icon, children }: { title: string; description: string; icon: IconType; children: ReactNode }) {
  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/pdf-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 PDF 与文档工具</Link>
    <section className="card overflow-hidden">
      <div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-7 text-white shadow-lg shadow-blue-200 sm:p-9 dark:shadow-none"><Icon size={42}/><h1 className="mt-4 text-3xl font-extrabold">{title}</h1><p className="mt-2 max-w-2xl text-sm text-blue-50 sm:text-base">{description}</p></div>
      <div className="p-5 sm:p-8">{children}</div>
    </section>
    <div className="mt-5 grid gap-4 sm:grid-cols-3"><Info icon={MdLockOutline} title="本地处理">文件不会上传服务器，全程在当前浏览器中处理。</Info><Info icon={MdOfflineBolt} title="无需联网">页面加载完成后，PDF 操作无需调用后端接口。</Info><Info icon={MdPictureAsPdf} title="原始文件不变">所有结果均另存为新文件，不会修改本地原文件。</Info></div>
  </div>;
}

function Info({ icon: Icon, title, children }: { icon: IconType; title: string; children: ReactNode }) {
  return <div className="card p-4"><p className="flex items-center gap-2 font-semibold"><Icon className="text-blue-500" size={20}/>{title}</p><p className="mt-2 text-xs leading-5 text-slate-500">{children}</p></div>;
}

export function PdfDropZone({ onFiles, multiple = false, label }: { onFiles: (files: File[]) => void; multiple?: boolean; label?: string }) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const choose = (files: FileList | null) => { if (files?.length) onFiles(Array.from(files)); };
  const drop = (event: DragEvent) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files); };
  return <div onClick={() => inputRef.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-12 text-center transition ${dragging ? "scale-[1.01] border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500 hover:bg-blue-50"} dark:bg-blue-950/20`}>
    <input ref={inputRef} type="file" accept=".pdf,application/pdf" multiple={multiple} hidden onChange={event => { choose(event.target.files); event.target.value = ""; }}/><MdCloudUpload className="mx-auto text-blue-600" size={58}/><h2 className="mt-3 font-bold">{dragging ? "松开鼠标添加 PDF" : label || (multiple ? "点击或拖拽多个 PDF 到这里" : "点击或拖拽 PDF 到这里")}</h2><p className="mt-2 text-sm text-slate-500">仅支持 PDF，单个文件不超过 100MB</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-200 dark:shadow-none">选择文件</span>
  </div>;
}

export function ErrorNotice({ message }: { message: string }) {
  return message ? <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20">{message}</div> : null;
}

export function SuccessNotice({ message }: { message: string }) {
  return message ? <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-300">{message}</div> : null;
}
