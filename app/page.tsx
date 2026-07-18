import { MdAccountTree, MdAutoAwesome, MdBackup, MdChatBubbleOutline, MdCompress, MdDescription, MdGifBox, MdImage, MdImageSearch, MdPermMedia, MdPictureAsPdf, MdTransform, MdTranslate, MdVideoLibrary } from "react-icons/md";
import { FeatureItem, FeatureSection } from "@/components/FeatureSection";
import { RecentFiles } from "@/components/RecentFiles";
import { Tips } from "@/components/Tips";
import { DefaultLandingRedirect } from "@/components/DefaultLandingRedirect";

const aiTools:FeatureItem[]=[
 {title:"AI 文档总结",description:"快速生成摘要、要点、结论和待办事项",href:"/summary",icon:MdAutoAwesome,accent:"violet"},
 {title:"文档问答",description:"基于文档内容提问，精准定位答案",href:"/qa",icon:MdChatBubbleOutline,accent:"blue"},
 {title:"文档翻译",description:"支持多语言互译，保留原文排版和格式",href:"/document-translation",icon:MdTranslate,accent:"green"},
 {title:"思维导图",description:"自动提取文档结构，生成清晰思维导图",href:"/mind-map",icon:MdAccountTree,accent:"orange"},
];

const documentTools:FeatureItem[]=[
 {title:"PDF 转 Word",description:"高质量将 PDF 转换为可编辑 Word 文档",href:"/pdf-to-word",icon:MdDescription,accent:"blue"},
 {title:"PDF 压缩",description:"减小 PDF 文件大小，便于分享和存储",href:"/pdf-compress",icon:MdCompress,accent:"blue"},
 {title:"Word 转 PDF",description:"将 Word 文档快速转换为 PDF 格式",href:"/word-to-pdf",icon:MdPictureAsPdf,accent:"blue"},
 {title:"OCR 文字识别",description:"识别图片和扫描版PDF中的文字，支持复制与导出。",href:"/ocr",icon:MdImageSearch,accent:"violet"},
];

const mediaTools:FeatureItem[]=[
 {title:"短视频去水印",description:"支持抖音、小红书、B站等平台公开视频解析",href:"/video-remove-watermark",icon:MdBackup,accent:"blue"},
 {title:"格式转换",description:"支持 JPG、PNG、WebP 等多种格式互转",href:"/format-convert",icon:MdTransform,accent:"violet"},
 {title:"视频提取音频",description:"从视频中提取音频文件，支持多种格式",href:"/video-extract-audio",icon:MdVideoLibrary,accent:"orange"},
 {title:"视频转 GIF",description:"将视频片段转换为 GIF 动图",href:"/video-to-gif",icon:MdGifBox,accent:"violet"},
];

function HeroIllustration(){return <div aria-hidden="true" className="relative hidden h-32 w-[380px] shrink-0 overflow-hidden lg:block">
 <div className="absolute bottom-0 right-4 h-24 w-64 rotate-3 rounded-2xl border border-blue-100 bg-white/80 shadow-xl shadow-blue-100 dark:border-blue-900 dark:bg-slate-900/80 dark:shadow-none"/>
 <div className="absolute bottom-7 right-12 h-4 w-32 rounded-full bg-blue-100 dark:bg-blue-900"/><div className="absolute bottom-14 right-16 h-4 w-24 rounded-full bg-slate-100 dark:bg-slate-800"/>
 <span className="absolute bottom-3 left-16 grid h-16 w-14 -rotate-6 place-items-center rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 text-white shadow-lg"><MdDescription size={30}/></span>
 <span className="absolute right-0 top-5 grid h-16 w-16 rotate-6 place-items-center rounded-2xl bg-gradient-to-br from-violet-400 to-blue-600 text-2xl font-bold text-white shadow-lg">AI</span>
 <span className="absolute bottom-0 right-6 grid h-14 w-16 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-blue-200 text-blue-600 shadow-lg"><MdImage size={32}/></span>
 <i className="absolute left-2 top-8 h-3 w-3 rotate-45 bg-blue-200"/><i className="absolute right-2 top-1 h-4 w-4 rotate-45 bg-violet-300"/>
 </div>}

export default function Home(){return <><DefaultLandingRedirect/><div className="mx-auto max-w-[1580px] p-4 sm:p-6 lg:p-7">
 <section className="mb-5 flex min-h-36 items-center justify-between overflow-hidden rounded-3xl bg-gradient-to-r from-transparent via-blue-50/40 to-blue-50 px-1 sm:px-4 dark:via-blue-950/10 dark:to-blue-950/30">
  <div><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl xl:text-4xl">你好，欢迎使用龙天文件工坊 <span className="inline-block origin-bottom-right animate-pulse">👋</span></h1><p className="mt-3 text-sm text-slate-500 sm:text-base">一站式处理文档、PDF 和媒体文件，AI 让文件处理更高效</p></div><HeroIllustration/>
 </section>
 <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
  <FeatureSection id="ai-tools" title="AI工具" icon={MdAutoAwesome} sectionColor="text-violet-500" features={aiTools} viewAllHref="/ai-tools"/>
  <FeatureSection id="document-tools" title="PDF 与文档" icon={MdPictureAsPdf} sectionColor="text-blue-500" features={documentTools} viewAllHref="/pdf-tools"/>
  <FeatureSection id="media-tools" title="媒体工具" icon={MdPermMedia} sectionColor="text-emerald-500" features={mediaTools} viewAllHref="/media-tools"/>
 </div>
 <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"><RecentFiles/><Tips/></div>
</div></>}
