"use client";

import { useState } from "react";
import { MdLock } from "react-icons/md";
import { DocumentConverterPage } from "@/components/DocumentConverterPage";

export default function PdfEncryptPage() {
  const [password, setPassword] = useState("");
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [allowModify, setAllowModify] = useState(false);

  return <DocumentConverterPage config={{
    operation: "pdf-encrypt",
    title: "PDF 加密",
    description: "为 PDF 设置打开密码，并控制打印、复制和修改权限。请妥善保管密码。",
    icon: MdLock,
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
    formatLabel: "PDF",
    outputExtension: "pdf",
    accent: "violet",
  }} options={<div className="space-y-5">
    <div><label htmlFor="password" className="text-sm font-semibold">打开密码 <span className="text-red-500">*</span></label><input id="password" name="password" type="password" required minLength={6} value={password} onChange={event => setPassword(event.target.value)} placeholder="请输入至少 6 位密码" autoComplete="new-password" className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-blue-950"/></div>
    <fieldset><legend className="text-sm font-semibold">使用权限</legend><input type="hidden" name="allow_print" value={String(allowPrint)}/><input type="hidden" name="allow_copy" value={String(allowCopy)}/><input type="hidden" name="allow_modify" value={String(allowModify)}/><div className="mt-3 grid gap-3 sm:grid-cols-3"><label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" checked={allowPrint} onChange={event => setAllowPrint(event.target.checked)} className="h-4 w-4 accent-blue-600"/>允许打印</label><label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" checked={allowCopy} onChange={event => setAllowCopy(event.target.checked)} className="h-4 w-4 accent-blue-600"/>允许复制</label><label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" checked={allowModify} onChange={event => setAllowModify(event.target.checked)} className="h-4 w-4 accent-blue-600"/>允许修改</label></div></fieldset>
  </div>} />;
}
