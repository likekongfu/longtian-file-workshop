"use client";

import { useState } from "react";
import { MdGifBox } from "react-icons/md";
import { MediaConverterPage } from "@/components/media/MediaConverterPage";

export default function VideoToGifPage() {
  const [start, setStart] = useState(0);
  const [duration, setDuration] = useState(3);
  const [width, setWidth] = useState(360);
  const [fps, setFps] = useState(10);
  return <MediaConverterPage config={{ operation: "to-gif", title: "视频转 GIF", description: "截取视频片段并转换为 GIF 动图，可调整起始时间、时长、宽度和帧率。", icon: MdGifBox, outputExtension: "gif", buttonText: "转换为 GIF" }} options={<div className="grid gap-5 sm:grid-cols-2">
    <label className="text-sm font-semibold">开始时间（秒）<input name="start_time" type="number" min="0" step="0.1" value={start} onChange={event => setStart(Number(event.target.value))} required className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 dark:border-slate-700 dark:bg-slate-900"/></label>
    <label className="text-sm font-semibold">截取时长（秒）<input name="duration" type="number" min="0.5" max="30" step="0.5" value={duration} onChange={event => setDuration(Number(event.target.value))} required className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 dark:border-slate-700 dark:bg-slate-900"/></label>
    <label className="text-sm font-semibold">GIF 宽度<select name="width" value={width} onChange={event => setWidth(Number(event.target.value))} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"><option value="360">360 px（体积较小）</option><option value="480">480 px（更清晰）</option></select></label>
    <label className="text-sm font-semibold">帧率<select name="fps" value={fps} onChange={event => setFps(Number(event.target.value))} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"><option value="5">5 FPS</option><option value="10">10 FPS（推荐）</option><option value="15">15 FPS</option><option value="20">20 FPS</option></select></label>
  </div>} />;
}
