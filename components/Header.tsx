"use client";
import { RefObject } from "react";
import { MdDarkMode, MdKeyboardArrowDown, MdLightMode, MdLogin, MdLogout, MdMenu } from "react-icons/md";
import { usePathname } from "next/navigation";
import { AuthUser } from "./AuthModal";

export function Header({dark,onToggleDark,onOpenSidebar,onOpenAuth,user,userMenuOpen,onToggleUserMenu,onLogout,userMenuRef}:{dark:boolean;onToggleDark:()=>void;onOpenSidebar:()=>void;onOpenAuth:()=>void;user:AuthUser|null;userMenuOpen:boolean;onToggleUserMenu:()=>void;onLogout:()=>void;userMenuRef:RefObject<HTMLDivElement|null>}){
 const pathname=usePathname();
 const pageTitle=pathname==="/help"?"帮助中心":pathname==="/settings"?"设置":"智能文件工作台";
 return <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85 lg:px-8">
  <button onClick={onOpenSidebar} aria-label="打开导航" className="rounded-lg p-2 lg:hidden"><MdMenu size={25}/></button>
  <span className="hidden text-sm font-medium text-slate-600 dark:text-slate-300 sm:block">{pageTitle}</span>
  <div className="ml-auto flex items-center gap-2">
   {user ? <div ref={userMenuRef} className="relative">
    <button onClick={onToggleUserMenu} aria-expanded={userMenuOpen} className="flex h-10 items-center gap-2 rounded-xl bg-white px-2.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
     <span className="grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700"><img src={user.avatar || "/miniprogram-avatar.png"} alt="用户头像" className="h-full w-full object-cover"/></span>
     <span className="hidden max-w-28 truncate sm:block">{user.nickname}</span><MdKeyboardArrowDown className={`transition ${userMenuOpen?"rotate-180":""}`} size={18}/>
    </button>
    {userMenuOpen && <div className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
     <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800"><p className="truncate text-sm font-semibold">{user.nickname}</p><p className="mt-0.5 text-xs text-slate-400">微信小程序用户</p></div>
     <button onClick={onLogout} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-950/30"><MdLogout size={19}/>退出登录</button>
    </div>}
   </div> : <button onClick={onOpenAuth} className="flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white shadow-md shadow-blue-200/60"><MdLogin/>登录</button>}
   <button aria-label="切换主题" onClick={onToggleDark} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">{dark?<MdLightMode size={21}/>:<MdDarkMode size={21}/>}</button>
  </div>
 </header>
}
