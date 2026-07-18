import Link from "next/link";
import { IconType } from "react-icons";
import { MdArrowForward } from "react-icons/md";

export type FeatureAccent = "violet" | "blue" | "green" | "orange" | "red";

const accentStyles: Record<FeatureAccent, { icon: string; arrow: string; surface: string }> = {
 violet: { icon: "from-violet-500 to-purple-600 shadow-violet-200", arrow: "text-violet-500", surface: "hover:border-violet-200 dark:hover:border-violet-700" },
 blue: { icon: "from-sky-400 to-blue-600 shadow-blue-200", arrow: "text-blue-500", surface: "hover:border-blue-200 dark:hover:border-blue-700" },
 green: { icon: "from-emerald-400 to-green-600 shadow-emerald-200", arrow: "text-emerald-500", surface: "hover:border-emerald-200 dark:hover:border-emerald-700" },
 orange: { icon: "from-orange-400 to-amber-500 shadow-orange-200", arrow: "text-orange-500", surface: "hover:border-orange-200 dark:hover:border-orange-700" },
 red: { icon: "from-sky-400 to-blue-600 shadow-blue-200", arrow: "text-blue-500", surface: "hover:border-blue-200 dark:hover:border-blue-700" },
};

export function FeatureCard({title,desc,href,icon:Icon,accent="blue",tone,badge,disabled=false}:{title:string;desc:string;href:string;icon:IconType;accent?:FeatureAccent;tone?:string;badge?:string;disabled?:boolean}) {
 const styles=accentStyles[accent];
 const className=`group relative flex min-h-[178px] flex-col rounded-2xl border border-slate-200/80 p-4 shadow-sm transition duration-300 dark:border-slate-700 ${disabled ? "cursor-not-allowed bg-slate-50/80 opacity-70 dark:bg-slate-900/60" : `hover:-translate-y-1 hover:shadow-lg ${tone ? `bg-gradient-to-br ${tone}` : `bg-white dark:bg-slate-900 ${styles.surface}`}`}`;
 const content=<>
  {badge && <span className="absolute right-4 top-4 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-400 dark:bg-slate-800">{badge}</span>}
  <span className={`grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md ${styles.icon}`}><Icon size={23}/></span>
  <h3 className="mt-4 text-[16px] font-bold tracking-tight">{title}</h3>
  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{desc}</p>
  {!disabled && <MdArrowForward className={`mt-auto self-end transition duration-200 group-hover:translate-x-1.5 ${styles.arrow}`} size={20}/>}
 </>;
 return disabled ? <div aria-disabled="true" className={className}>{content}</div> : <Link href={href} className={className}>{content}</Link>;
}
