import { MdChatBubbleOutline, MdDeleteOutline, MdDescription, MdImage, MdPictureAsPdf } from "react-icons/md";
const docs=[
 {name:"产品需求文档.pdf",meta:"PDF · 2.45MB",time:"2 小时前",icon:MdPictureAsPdf,color:"bg-blue-500"},
 {name:"用户调研报告.docx",meta:"DOCX · 1.32MB",time:"昨天 14:30",icon:MdDescription,color:"bg-blue-500"},
 {name:"项目计划书.pdf",meta:"PDF · 3.21MB",time:"2026-07-11",icon:MdPictureAsPdf,color:"bg-rose-500"},
 {name:"合同扫描件.jpg",meta:"JPG · 1.08MB",time:"2026-07-11",icon:MdImage,color:"bg-emerald-500"},
 {name:"技术方案.pdf",meta:"PDF · 4.76MB",time:"2026-07-10",icon:MdPictureAsPdf,color:"bg-violet-500"},
];
export function RecentDocuments(){return <section className="card min-w-0 p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">最近文档</h2><button className="text-sm font-medium text-blue-600">查看全部 →</button></div><div>{docs.map(d=><div key={d.name} className="flex items-center gap-3 border-t border-slate-100 py-3 first:border-0 dark:border-slate-800"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white ${d.color}`}><d.icon size={22}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{d.name}</p><p className="text-xs text-slate-500">{d.meta}</p></div><time className="hidden text-xs text-slate-400 sm:block">{d.time}</time><button aria-label="问答" className="text-slate-400 hover:text-blue-500"><MdChatBubbleOutline size={19}/></button><button aria-label="删除" className="text-slate-400 hover:text-red-500"><MdDeleteOutline size={20}/></button></div>)}</div></section>}
