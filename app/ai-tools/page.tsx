import Link from "next/link";
import {
  MdAccountTree,
  MdArrowBack,
  MdAutoAwesome,
  MdAutoFixHigh,
  MdChatBubbleOutline,
  MdContentCut,
  MdHighQuality,
  MdTranslate,
  MdWallpaper,
} from "react-icons/md";
import { FeatureItem } from "@/components/FeatureSection";
import { FeatureCard } from "@/components/FeatureCard";

const tools: FeatureItem[] = [
  {
    title: "AI 文档总结",
    description: "快速生成摘要、要点、结论和待办事项",
    href: "/summary",
    icon: MdAutoAwesome,
    accent: "violet",
  },
  {
    title: "文档问答",
    description: "基于文档内容提问，精准定位答案",
    href: "/qa",
    icon: MdChatBubbleOutline,
    accent: "blue",
  },
  {
    title: "文档翻译",
    description: "支持多语言互译，保留原文排版和格式",
    href: "/document-translation",
    icon: MdTranslate,
    accent: "green",
  },
  {
    title: "思维导图",
    description: "自动提取文档结构，生成清晰思维导图",
    href: "/mind-map",
    icon: MdAccountTree,
    accent: "orange",
  },
  {
    title: "AI 抠图",
    description: "智能识别主体，去除背景并生成透明 PNG",
    href: "/background-removal",
    icon: MdContentCut,
    accent: "green",
  },
  {
    title: "AI 高清修复",
    description: "涂抹修复图片中的划痕、污点和缺损区域",
    href: "/image-enhance",
    icon: MdHighQuality,
    accent: "blue",
  },
  {
    title: "快速消除",
    description: "涂抹图片中的文字、污点和较小杂物，AI 自动补全背景",
    href: "/object-removal",
    icon: MdAutoFixHigh,
    accent: "violet",
  },
  {
    title: "AI 背景替换",
    description: "更换图片背景，支持多种场景和颜色",
    href: "/background-replace",
    icon: MdWallpaper,
    accent: "orange",
  },
];

export default function AiToolsPage() {
  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack />返回首页</Link>
    <section className="mb-7 overflow-hidden rounded-3xl bg-gradient-to-r from-violet-600 via-purple-600 to-blue-600 p-7 text-white shadow-xl shadow-violet-200/50 sm:p-9 dark:shadow-none">
      <MdAutoAwesome size={40} />
      <h1 className="mt-4 text-3xl font-extrabold">AI 工具</h1>
      <p className="mt-2 text-sm text-violet-100 sm:text-base">使用 AI 处理文档与图片，让内容理解和图像编辑更高效</p>
    </section>
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {tools.map(tool => <FeatureCard key={tool.title} title={tool.title} desc={tool.description} href={tool.href} icon={tool.icon} accent={tool.accent} />)}
    </section>
  </div>;
}
