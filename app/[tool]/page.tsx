import { notFound } from "next/navigation";
import { PlaceholderPage } from "@/components/PlaceholderPage";

const tools: Record<string, { title: string; description: string }> = {
  "video-compress": { title: "视频压缩", description: "减小视频文件体积" },
  "audio-trim": { title: "音频裁剪", description: "截取指定时间段音频" },
  "video-cover-extract": { title: "提取视频封面", description: "从视频中截取封面图片" },
  "video-trim": { title: "视频裁剪时长", description: "截取指定时间段视频" },
};

export function generateStaticParams() {
  return Object.keys(tools).map(tool => ({ tool }));
}

export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const config = tools[tool];
  if (!config) notFound();
  return <PlaceholderPage {...config}/>;
}
