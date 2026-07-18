"use client";

import { useState } from "react";
import { MdBrandingWatermark } from "react-icons/md";
import { MediaConverterPage } from "@/components/media/MediaConverterPage";

export default function VideoWatermarkPage() {
  const [text, setText] = useState("龙天文件工坊");
  const [position, setPosition] = useState("top_left");
  const [fontSize, setFontSize] = useState(36);
  const [color, setColor] = useState("#FFFFFF");
  const [opacity, setOpacity] = useState(75);
  const [margin, setMargin] = useState(24);
  return <MediaConverterPage config={{ operation: "add-text-watermark", title: "视频加水印", description: "给视频添加文字水印，可调整位置、字号、颜色、透明度和边距。", icon: MdBrandingWatermark, outputExtension: "mp4", buttonText: "添加水印" }} options={<div className="grid gap-5 sm:grid-cols-2">
    <label className="sm:col-span-2 text-sm font-semibold">水印文字<input name="text" value={text} onChange={event => setText(event.target.value)} required maxLength={80} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 dark:border-slate-700 dark:bg-slate-900"/></label>
    <label className="text-sm font-semibold">水印位置<select name="position" value={position} onChange={event => setPosition(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"><option value="top_left">左上角</option><option value="top_right">右上角</option><option value="bottom_left">左下角</option><option value="bottom_right">右下角</option><option value="center">中央</option></select></label>
    <label className="text-sm font-semibold">文字颜色<div className="mt-2 flex h-11 items-center gap-3 rounded-xl border border-slate-200 px-3 dark:border-slate-700"><input name="font_color" type="color" value={color} onChange={event => setColor(event.target.value.toUpperCase())}/><span>{color}</span></div></label>
    <label className="text-sm font-semibold">字号：{fontSize}px<input name="font_size" type="range" min="18" max="96" value={fontSize} onChange={event => setFontSize(Number(event.target.value))} className="mt-4 w-full accent-blue-600"/></label>
    <label className="text-sm font-semibold">透明度：{opacity}%<input type="range" min="10" max="100" value={opacity} onChange={event => setOpacity(Number(event.target.value))} className="mt-4 w-full accent-blue-600"/><input type="hidden" name="opacity" value={opacity / 100}/></label>
    <label className="sm:col-span-2 text-sm font-semibold">边距：{margin}px<input name="margin" type="range" min="0" max="100" value={margin} onChange={event => setMargin(Number(event.target.value))} className="mt-4 w-full accent-blue-600"/></label>
  </div>} />;
}
