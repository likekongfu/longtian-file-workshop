import Link from "next/link";
import { IconType } from "react-icons";
import { MdArrowForward } from "react-icons/md";
import { FeatureAccent, FeatureCard } from "./FeatureCard";

export type FeatureItem = {
 title: string;
 description: string;
 href: string;
 icon: IconType;
 accent: FeatureAccent;
};

export function FeatureSection({id,title,icon:Icon,sectionColor,features,viewAllHref}:{id:string;title:string;icon:IconType;sectionColor:string;features:FeatureItem[];viewAllHref?:string}) {
 return <section id={id} className="card scroll-mt-24 p-4 sm:p-5">
  <div className="mb-4 flex items-center justify-between gap-3">
   <h2 className="flex items-center gap-2 text-lg font-bold"><Icon className={sectionColor} size={23}/>{title}</h2>
   <Link href={viewAllHref || `/#${id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition hover:gap-2">查看全部 <MdArrowForward/></Link>
  </div>
  <div className="grid grid-cols-2 gap-3">
   {features.map(feature=><FeatureCard key={feature.title} title={feature.title} desc={feature.description} href={feature.href} icon={feature.icon} accent={feature.accent}/>)}
  </div>
 </section>
}
