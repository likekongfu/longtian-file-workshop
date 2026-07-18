"use client";

import { useState } from "react";
import { MdVideoLibrary } from "react-icons/md";
import { MediaConverterPage } from "@/components/media/MediaConverterPage";

export default function VideoExtractAudioPage() {
  const [format, setFormat] = useState("mp3");
  return <MediaConverterPage config={{ operation: "extract-audio", title: "视频提取音频", description: "从视频中提取音轨并导出 MP3 或 M4A；完成内容安全审核后即可下载。", icon: MdVideoLibrary, outputExtension: format, buttonText: "提取音频" }} options={<label className="block text-sm font-semibold">输出格式<select name="output_format" value={format} onChange={event => setFormat(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 dark:border-slate-700 dark:bg-slate-900"><option value="mp3">MP3</option><option value="m4a">M4A</option></select></label>} />;
}
