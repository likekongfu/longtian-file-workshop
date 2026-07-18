import { MdArrowBack, MdCallSplit, MdCompress, MdDelete, MdDescription, MdImageSearch, MdLock, MdPhotoLibrary, MdPictureAsPdf } from "react-icons/md";
import Link from "next/link";
import { FeatureCard } from "@/components/FeatureCard";

const tools = [
    { title: "PDF 转 Word", desc: "高质量将 PDF 转换为可编辑 Word 文档", href: "/pdf-to-word", icon: MdDescription, accent: "blue" as const },
    { title: "PDF 压缩", desc: "减小 PDF 文件大小，便于分享和存储", href: "/pdf-compress", icon: MdCompress, accent: "blue" as const },
    { title: "Word 转 PDF", desc: "将 Word 文档快速转换为 PDF 格式", href: "/word-to-pdf", icon: MdPictureAsPdf, accent: "blue" as const },
    { title: "PDF 转图片", desc: "将 PDF 页面批量转换为清晰图片", href: "/pdf-to-images", icon: MdPhotoLibrary, accent: "violet" as const },
    { title: "OCR 文字识别", desc: "识别图片和扫描版PDF中的文字，支持复制与导出。", href: "/ocr", icon: MdImageSearch, accent: "violet" as const },
    { title: "PDF 合并拆分", desc: "合并多个 PDF 或按指定页码拆分 PDF 文件", href: "/pdf-merge-split", icon: MdCallSplit, accent: "violet" as const },
    {
        title: "删除PDF页面",
        desc: "删除指定页面重新导出PDF",
        href: "/pdf-delete",
        icon: MdDelete,
        accent: "blue" as const
    },
    {
        title: "PDF加水印",
        desc: "给PDF添加文字水印",
        href: "/pdf-watermark",
        icon: MdDescription,
        accent: "blue" as const
    },
    {
        title: "PDF加密",
        desc: "AES-256加密保护文件",
        href: "/pdf-encrypt",
        icon: MdLock,
        accent: "violet" as const
    }

];

export default function PdfToolsPage() {
    return <div className="mx-auto max-w-6xl p-5 sm:p-8">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack />返回首页</Link>
        <div className="mb-7"><h1 className="text-3xl font-extrabold">PDF 与文档工具</h1><p className="mt-2 text-sm text-slate-500">转换、压缩、识别以及整理 PDF 和常用文档</p></div>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{tools.map(tool => <FeatureCard key={tool.title} {...tool} />)}</section>
    </div>
}
