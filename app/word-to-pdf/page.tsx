"use client";

import { MdPictureAsPdf } from "react-icons/md";
import { DocumentConverterPage } from "@/components/DocumentConverterPage";

export default function WordToPdfPage() {
  return <DocumentConverterPage config={{
    operation: "word-to-pdf",
    title: "Word 转 PDF",
    description: "将 Word 文档快速转换为标准 PDF 文件，方便阅读、打印和分享。",
    icon: MdPictureAsPdf,
    accept: ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    extensions: ["doc", "docx"],
    formatLabel: "DOC、DOCX",
    outputExtension: "pdf",
    accent: "blue",
  }} />;
}
