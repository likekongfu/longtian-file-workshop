"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MdAutoAwesome, MdClose, MdHistory, MdHome, MdOutlineHelpOutline, MdOutlineSettings, MdPermMedia, MdPictureAsPdf, MdStarBorder, MdViewInAr } from "react-icons/md";
import { UpgradeCard } from "./UpgradeCard";

const SHOW_MEMBERSHIP_UI = false;

const groups = [
  [{href:"/",label:"首页",icon:MdHome},{href:"/ai-tools",label:"AI 工具",icon:MdAutoAwesome},{href:"/pdf-tools",label:"PDF 与文档",icon:MdPictureAsPdf},{href:"/media-tools",label:"媒体工具",icon:MdPermMedia}],
  [{href:"/history",label:"历史记录",icon:MdHistory},{href:"/favorites",label:"收藏夹",icon:MdStarBorder}],
  [{href:"/settings",label:"设置",icon:MdOutlineSettings},{href:"/help",label:"帮助中心",icon:MdOutlineHelpOutline}],
];
export function Sidebar({ open, close }: { open:boolean; close:()=>void }) {
 const pathname=usePathname();
 return <><div onClick={close} className={`fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-sm lg:hidden ${open?"block":"hidden"}`}/><aside className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-slate-200 bg-white p-5 transition-transform dark:border-slate-800 dark:bg-slate-950 lg:translate-x-0 ${open?"translate-x-0":"-translate-x-full"}`}>
  <button onClick={close} className="absolute right-4 top-4 lg:hidden"><MdClose size={24}/></button>
  <Link href="/" className="mb-8 flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-400 to-blue-700 text-white shadow-lg shadow-blue-200 dark:shadow-none"><MdViewInAr size={26}/></span><span className="min-w-0"><b className="block whitespace-nowrap text-lg">龙天文件工坊</b><small className="block truncate text-[11px] text-slate-500">Longtian File Workshop</small></span></Link>
  <nav className="space-y-3">{groups.map((group,i)=><div key={i} className={`space-y-1 ${i?"border-t border-slate-200 pt-3 dark:border-slate-800":""}`}>{group.map(item=><Link onClick={close} key={item.label} href={item.href} className={`nav-item ${pathname===item.href?"active":""}`}><item.icon size={21}/>{item.label}</Link>)}</div>)}</nav>
  {SHOW_MEMBERSHIP_UI && <div className="mt-auto pt-5"><UpgradeCard/></div>}
 </aside></>;
}
