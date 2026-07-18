"use client";

import { useState } from "react";
import { MdPhotoLibrary } from "react-icons/md";
import { DocumentConverterPage } from "@/components/DocumentConverterPage";

export default function PdfToImagesPage() {
  const [pages, setPages] = useState("");
  return <DocumentConverterPage config={{
    operation: "pdf-to-images",
    title: "PDF 转图片",
    description: "将 PDF 页面转换为清晰图片，可转换全部页面或指定页码范围。",
    icon: MdPhotoLibrary,
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    formatLabel: "PDF",
    outputExtension: "zip",
    accent: "violet",
  }} options={<div><label htmlFor="pages" className="text-sm font-semibold">转换页码</label><input id="pages" name="pages" value={pages} onChange={event => setPages(event.target.value)} placeholder="留空转换全部，例如：1-3,5,8" className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-blue-950"/><p className="mt-2 text-xs text-slate-500">多个页码用英文逗号分隔，连续页码可使用短横线。</p></div>} />;
}
