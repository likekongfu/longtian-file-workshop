import { MdWorkspacePremium } from "react-icons/md";

export function UpgradeCard(){return <div className="rounded-2xl border border-orange-200/80 bg-gradient-to-br from-orange-50 to-white p-4 shadow-sm dark:border-orange-900/60 dark:from-orange-950/30 dark:to-slate-900">
 <p className="flex items-center gap-2 font-bold"><MdWorkspacePremium className="text-orange-500" size={22}/>升级会员</p>
 <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">解锁更多文件处理次数和高级功能</p>
 <button className="mt-3 h-10 w-full rounded-xl bg-primary text-sm font-semibold text-white shadow-md shadow-blue-200/60 transition hover:bg-blue-700 dark:shadow-none">立即升级</button>
</div>}
