"use client";
import { DragEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MdCloudUpload } from "react-icons/md";
import { useDocumentUpload } from "./DocumentUploadContext";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function UploadZone() {
 const [drag,setDrag]=useState(false);
 const [error,setError]=useState("");
 const input=useRef<HTMLInputElement>(null);
 const router=useRouter();
 const {queueFile}=useDocumentUpload();
 const selectFile=(file?:File)=>{
  if(!file)return;
  const extension=file.name.split(".").pop()?.toLowerCase();
  if(extension!=="pdf"&&extension!=="docx"){setError("AI 总结仅支持 PDF、DOCX 文件");return;}
  if(file.size>MAX_FILE_BYTES){setError("文件大小不能超过 5MB");return;}
  if(file.size===0){setError("文件不能为空");return;}
  setError("");queueFile(file);router.push("/summary");
 };
 const stop=(e:DragEvent)=>{e.preventDefault();setDrag(false)};
 return <section onDragEnter={e=>{e.preventDefault();setDrag(true)}} onDragOver={e=>e.preventDefault()} onDragLeave={stop} onDrop={e=>{stop(e);selectFile(e.dataTransfer.files[0])}} onClick={()=>input.current?.click()} className={`group cursor-pointer rounded-2xl border-2 border-dashed px-5 py-10 text-center transition ${drag?"scale-[1.01] border-blue-500 bg-blue-100/70 shadow-lg":"border-blue-300 bg-blue-50/40 hover:border-blue-500 hover:bg-blue-50"} dark:bg-blue-950/20`}><input ref={input} type="file" accept=".pdf,.docx" hidden onChange={e=>selectFile(e.target.files?.[0])}/><MdCloudUpload className="mx-auto text-blue-600 transition group-hover:-translate-y-1" size={58}/><h3 className="mt-2 text-lg font-bold">{drag?"松开鼠标，立即上传":"点击上传或拖拽文件到这里"}</h3><p className="mt-2 text-sm text-slate-500">支持 PDF、DOCX 格式，文件大小不超过 5MB</p><button type="button" className="mt-5 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-200">选择文件</button>{error&&<p className="mt-3 text-sm font-medium text-red-500">{error}</p>}</section>;
}
