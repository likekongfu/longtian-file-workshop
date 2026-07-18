import { MdAutoAwesome, MdChatBubbleOutline, MdDescription, MdImageSearch } from "react-icons/md";
import { FeatureCard } from "@/components/FeatureCard";
import { UploadZone } from "@/components/UploadZone";
import { RecentDocuments } from "@/components/RecentDocuments";
import { Tips } from "@/components/Tips";
const features=[
 {title:"AI 文档总结",desc:"智能提炼文档要点，生成摘要、关键点、人物、日期、金额等信息",href:"/summary",icon:MdAutoAwesome,tone:"from-violet-50 to-white dark:from-violet-950/40 dark:to-slate-900"},
 {title:"文档问答",desc:"基于文档内容进行问答，支持连续提问，精准定位答案",href:"/qa",icon:MdChatBubbleOutline,tone:"from-emerald-50 to-white dark:from-emerald-950/40 dark:to-slate-900"},
 {title:"PDF 转 Word",desc:"高质量将 PDF 转换为可编辑的 Word 文档",href:"/pdf-to-word",icon:MdDescription,tone:"from-blue-50 to-white dark:from-blue-950/40 dark:to-slate-900"},
 {title:"OCR 文字识别",desc:"识别图片中的文字，支持多语言，导出可编辑文本",href:"/ocr",icon:MdImageSearch,tone:"from-orange-50 to-white dark:from-orange-950/40 dark:to-slate-900"},
];
export default function HomeBackup(){return <div className="mx-auto max-w-[1480px] p-4 sm:p-6 lg:p-8"><section className="mb-7"><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">你好，欢迎使用龙天文档助手 <span className="inline-block origin-bottom-right animate-pulse">👋</span></h1><p className="mt-2 text-sm text-slate-500 sm:text-base">基于 AI 的文档处理助手，帮你更高效地阅读、理解和处理各类文档</p></section><section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{features.map(x=><FeatureCard key={x.title} {...x}/>)}</section><div className="my-5"><UploadZone/></div><div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]"><RecentDocuments/><Tips/></div></div>}
