"use client";

import Link from "next/link";
import JSZip from "jszip";
import { DragEvent, ReactNode, useRef, useState } from "react";
import { IconType } from "react-icons";
import { MdArrowBack, MdCloudUpload, MdImage, MdLockOutline, MdOfflineBolt } from "react-icons/md";

export type OutputFile = { name: string; blob: Blob };
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const supported = ["image/jpeg", "image/png", "image/webp"];

export function validateImage(file: File) {
  if (!supported.includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) return "仅支持 JPG、PNG、WebP 图片";
  if (!file.size) return "图片文件不能为空";
  if (file.size > MAX_IMAGE_BYTES) return "单张图片不能超过 30MB";
  return "";
}

export function basename(name: string) { return name.replace(/\.[^.]+$/, "") || "image"; }
export function formatBytes(bytes: number) { return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }

export function loadImage(file: Blob) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("图片无法读取或已经损坏")); };
    image.src = url;
  });
}

export function createCanvas(width: number, height: number) {
  if (width < 1 || height < 1 || width > 32767 || height > 32767 || width * height > 100_000_000) throw new Error("生成图片尺寸过大，请减少图片数量或分辨率");
  const canvas = document.createElement("canvas"); canvas.width = Math.round(width); canvas.height = Math.round(height); return canvas;
}

export function canvasBlob(canvas: HTMLCanvasElement, type = "image/png", quality = 0.9) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("浏览器无法导出该图片格式")), type, quality));
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadOutputs(outputs: OutputFile[], zipName: string) {
  if (!outputs.length) throw new Error("没有生成可下载的图片");
  if (outputs.length === 1) { download(outputs[0].blob, outputs[0].name); return; }
  const zip = new JSZip(); outputs.forEach(item => zip.file(item.name, item.blob)); download(await zip.generateAsync({ type: "blob" }), zipName);
}

export function ImageToolShell({ title, description, icon: Icon, children }: { title: string; description: string; icon: IconType; children: ReactNode }) {
  return <div className="mx-auto max-w-6xl p-5 sm:p-8"><Link href="/media-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回媒体工具</Link><section className="card overflow-hidden"><div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-7 text-white sm:p-9"><Icon size={42}/><h1 className="mt-4 text-3xl font-extrabold">{title}</h1><p className="mt-2 max-w-2xl text-blue-50">{description}</p></div><div className="p-5 sm:p-8">{children}</div></section><div className="mt-5 grid gap-4 sm:grid-cols-3"><Info icon={MdLockOutline} title="隐私安全">文件只在当前浏览器内存中处理，不会上传服务器。</Info><Info icon={MdOfflineBolt} title="本地处理">使用浏览器 Canvas 完成处理，无需调用后端接口。</Info><Info icon={MdImage} title="原图不变">所有结果均另存为新文件，不修改原始图片。</Info></div></div>;
}

function Info({ icon: Icon, title, children }: { icon: IconType; title: string; children: ReactNode }) { return <div className="card p-4"><p className="flex items-center gap-2 font-semibold"><Icon className="text-blue-500"/>{title}</p><p className="mt-2 text-xs leading-5 text-slate-500">{children}</p></div>; }

export function ImageDropZone({ onFiles, multiple = false, label }: { onFiles: (files: File[]) => void; multiple?: boolean; label?: string }) {
  const [drag, setDrag] = useState(false); const input = useRef<HTMLInputElement>(null);
  const choose = (list: FileList | null) => { if (list?.length) onFiles(Array.from(list)); };
  const drop = (event: DragEvent) => { event.preventDefault(); setDrag(false); choose(event.dataTransfer.files); };
  return <div onClick={() => input.current?.click()} onDragEnter={event => { event.preventDefault(); setDrag(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDrag(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-12 text-center transition ${drag ? "border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500"} dark:bg-blue-950/20`}><input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple={multiple} hidden onChange={event => { choose(event.target.files); event.target.value = ""; }}/><MdCloudUpload className="mx-auto text-blue-600" size={58}/><h2 className="mt-3 font-bold">{label || (multiple ? "选择或拖拽多张图片" : "选择或拖拽一张图片")}</h2><p className="mt-2 text-sm text-slate-500">支持 JPG、PNG、WebP，单张不超过 30MB</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white">选择图片</span></div>;
}

export function FileChips({ files, remove }: { files: File[]; remove: (index: number) => void }) { return <div className="mt-4 grid gap-2 sm:grid-cols-2">{files.map((file, index) => <div key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><MdImage className="shrink-0 text-blue-500" size={24}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="text-xs text-slate-500">{formatBytes(file.size)}</p></div><button onClick={() => remove(index)} className="text-slate-400 hover:text-red-500">×</button></div>)}</div>; }
export function Notice({ error, success }: { error: string; success: string }) { return <>{error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20">{error}</div>}{success && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/20">{success}</div>}</>; }
