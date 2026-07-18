"use client";

import { MdDescription } from "react-icons/md";
import { DocumentConverterPage } from "@/components/DocumentConverterPage";

export default function PdfToWordPage() {
  return <DocumentConverterPage config={{
    operation: "pdf-to-word",
    title: "PDF 转 Word",
    description: "将 PDF 转换为可编辑的 Word 文档，尽可能保留原始内容与排版。",
    icon: MdDescription,
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    formatLabel: "PDF",
    outputExtension: "docx",
    accent: "blue",
  }} />;
}
