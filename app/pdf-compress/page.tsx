"use client";

import { useState } from "react";
import { MdCompress } from "react-icons/md";
import { DocumentConverterPage } from "@/components/DocumentConverterPage";

export default function PdfCompressPage() {
  const [level, setLevel] = useState("normal");
  return <DocumentConverterPage config={{
    operation: "pdf-compress",
    title: "PDF 压缩",
    description: "减小 PDF 文件体积，方便通过邮件发送、在线提交和长期存储。",
    icon: MdCompress,
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    formatLabel: "PDF",
    outputExtension: "pdf",
    accent: "blue",
  }} options={<div><label htmlFor="level" className="text-sm font-semibold">压缩级别</label><select id="level" name="level" value={level} onChange={event => setLevel(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-blue-950"><option value="low">轻度压缩（优先清晰度）</option><option value="normal">标准压缩（推荐）</option><option value="high">强力压缩（优先文件大小）</option></select></div>} />;
}
