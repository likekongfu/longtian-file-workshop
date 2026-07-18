import Link from "next/link";
import {
  MdArrowBack,
  MdBackup,
  MdBrandingWatermark,
  MdCropRotate,
  MdGifBox,
  MdGridView,
  MdImage,
  MdPermMedia,
  MdPhotoLibrary,
  MdTransform,
  MdVideoLibrary,
  MdViewAgenda,
  MdWaterDrop,
} from "react-icons/md";
import { FeatureCard, FeatureAccent } from "@/components/FeatureCard";

type MediaTool = {
  title: string;
  desc: string;
  href: string;
  icon: typeof MdImage;
  accent: FeatureAccent;
  pending?: boolean;
};

const imageTools: MediaTool[] = [
  { title: "图片压缩", desc: "减小 JPG/PNG 图片体积", href: "/image-compress", icon: MdImage, accent: "blue" },
  { title: "格式转换", desc: "JPG / PNG / WebP 批量互转", href: "/format-convert", icon: MdTransform, accent: "blue" },
  { title: "裁剪旋转", desc: "自由裁剪、角度旋转、比例裁剪", href: "/crop-rotate", icon: MdCropRotate, accent: "violet" },
  { title: "加水印", desc: "文字/图片水印，位置透明度可调", href: "/image-watermark", icon: MdWaterDrop, accent: "blue" },
  { title: "长图拼接", desc: "多张图片纵向拼接成长图", href: "/long-image-stitch", icon: MdViewAgenda, accent: "green" },
  { title: "九宫格切图", desc: "裁成 9 张正方形图片", href: "/nine-grid-image", icon: MdGridView, accent: "violet" },
  { title: "图片转 PDF", desc: "多图合并导出 PDF 文件", href: "/images-to-pdf", icon: MdPhotoLibrary, accent: "blue" },
];

const videoTools: MediaTool[] = [
  { title: "短视频去水印", desc: "支持抖音/小红书/bilibili/快手等平台视频去水印", href: "/video-remove-watermark", icon: MdBackup, accent: "blue" },
  { title: "视频提取音频", desc: "将视频中的声音导出为 MP3 或 M4A", href: "/video-extract-audio", icon: MdVideoLibrary, accent: "blue" },
  { title: "视频加水印", desc: "给视频添加可自定义的文字水印", href: "/video-watermark", icon: MdBrandingWatermark, accent: "blue" },
  { title: "视频转 GIF", desc: "将视频片段转换为 GIF 动图", href: "/video-to-gif", icon: MdGifBox, accent: "green" },
  /* 待开发功能暂不在前端展示。
  { title: "视频压缩", desc: "减小视频文件体积", href: "/video-compress", icon: MdCompress, accent: "blue", pending: true },
  { title: "音频裁剪", desc: "截取指定时间段音频", href: "/audio-trim", icon: MdAudiotrack, accent: "green", pending: true },
  { title: "提取视频封面", desc: "从视频中截取封面图片", href: "/video-cover-extract", icon: MdVideoCameraBack, accent: "violet", pending: true },
  { title: "视频裁剪时长", desc: "截取指定时间段视频", href: "/video-trim", icon: MdMovieEdit, accent: "blue", pending: true },
  */
];

function ToolGrid({ tools }: { tools: MediaTool[] }) {
  return <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    {tools.map(tool => <FeatureCard key={tool.title} {...tool} badge={tool.pending ? "待开发" : undefined} disabled={tool.pending} />)}
  </section>;
}

export default function MediaToolsPage() {
  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack />返回首页</Link>
    <section className="mb-7 overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-500 via-cyan-500 to-blue-600 p-7 text-white shadow-xl shadow-cyan-200/50 sm:p-9 dark:shadow-none">
      <MdPermMedia size={40} />
      <h1 className="mt-4 text-3xl font-extrabold">媒体工具</h1>
      <p className="mt-2 text-sm text-cyan-50 sm:text-base">压缩、转换和编辑图片、视频及音频文件</p>
    </section>

    <div className="mb-4"><h2 className="text-xl font-bold">图片工具</h2><p className="mt-1 text-sm text-slate-500">处理图片格式、尺寸与常用编辑操作</p></div>
    <ToolGrid tools={imageTools} />

    <div className="mb-4 mt-9"><h2 className="text-xl font-bold">视频与音频工具</h2><p className="mt-1 text-sm text-slate-500">提取、转换和编辑视频与音频内容</p></div>
    <ToolGrid tools={videoTools} />
  </div>;
}
