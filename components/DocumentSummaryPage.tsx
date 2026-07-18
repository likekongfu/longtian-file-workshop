"use client";

import Link from "next/link";
import { DragEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  MdArrowBack, MdAutoAwesome, MdCheck, MdCloudUpload, MdContentCopy,
  MdDescription, MdErrorOutline, MdHistory, MdOutlineCalendarMonth,
  MdOutlineCurrencyYen, MdOutlineGroups, MdOutlineReportProblem, MdRefresh,
  MdSave, MdTune,
} from "react-icons/md";
import { useDocumentUpload } from "./DocumentUploadContext";
import { recordProcessingHistory } from "@/lib/processingHistory";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";
const MAX_FILE_BYTES = 5 * 1024 * 1024;

type Phase = "idle" | "uploading" | "parsing" | "summarizing" | "completed" | "error";
type ActivePhase = "uploading" | "parsing" | "summarizing";
type SummarySection = { key: string; title: string; items: string[] };
type SummaryResult = {
  document_id: string;
  summary: string;
  key_points: string[];
  people: string[];
  dates: string[];
  amounts: string[];
  risks: string[];
  document_type?: string;
  document_type_label?: string;
  risk_notice?: string | null;
  summary_sections?: SummarySection[];
  cached: boolean;
  source_truncated?: boolean;
};

const documentTypes = [
  ["resume", "简历"], ["contract", "合同"], ["legal", "法律文书"],
  ["research", "研究报告"], ["financial", "财务文档"], ["meeting", "会议纪要"],
  ["work_report", "工作报告"], ["project", "项目文档"], ["prd", "产品需求文档"],
  ["technical", "技术文档"], ["manual", "使用手册"], ["tender", "招投标文件"],
  ["policy", "政策文件"], ["news", "新闻稿"], ["study", "学习资料"],
  ["invoice", "发票"], ["lease", "租赁合同"], ["medical", "医疗文档"],
  ["purchase_order", "采购订单"], ["general", "通用文档"],
] as const;

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({})) as { detail?: string; msg?: string; message?: string };
  if (!response.ok) {
    throw new ApiError(payload.detail || payload.msg || payload.message || `请求失败（${response.status}）`, response.status);
  }
  return payload as T;
}

const stages: { key: ActivePhase; label: string; description: string }[] = [
  { key: "uploading", label: "上传文档", description: "安全保存文件" },
  { key: "parsing", label: "解析文本", description: "提取 PDF / DOCX 内容" },
  { key: "summarizing", label: "AI 总结", description: "生成结构化结果" },
];

function sectionStyle(section: SummarySection) {
  const semantic = `${section.key} ${section.title}`.toLowerCase();
  if (/risk|风险|异常|注意|安全/.test(semantic)) return { Icon: MdOutlineReportProblem, tone: "bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-300" };
  if (/amount|money|financial|金额|费用|预算|财务|数据|指标/.test(semantic)) return { Icon: MdOutlineCurrencyYen, tone: "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300" };
  if (/date|time|deadline|日期|时间|期限|节点|里程碑/.test(semantic)) return { Icon: MdOutlineCalendarMonth, tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" };
  if (/people|person|party|role|人物|人员|当事人|参与|角色/.test(semantic)) return { Icon: MdOutlineGroups, tone: "bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300" };
  return { Icon: MdAutoAwesome, tone: "bg-violet-100 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300" };
}

function ResultList({ section }: { section: SummarySection }) {
  const { Icon, tone } = sectionStyle(section);
  return <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-700 dark:bg-slate-900">
    <div className="flex items-center gap-2"><span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}><Icon size={20} /></span><h3 className="font-bold">{section.title}</h3></div>
    <ul className="mt-4 space-y-2">{section.items.map((item, index) => <li key={`${item}-${index}`} className="flex gap-2 text-sm leading-6 text-slate-600 dark:text-slate-300"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />{item}</li>)}</ul>
  </section>;
}

function displaySections(result: SummaryResult): SummarySection[] {
  const dynamic = (result.summary_sections || []).filter(section => section.title.trim() && section.items.some(item => item.trim()));
  if (dynamic.length) return dynamic;
  return [
    { key: "key_points", title: "关键要点", items: result.key_points },
    { key: "people", title: "相关人物", items: result.people },
    { key: "dates", title: "日期与节点", items: result.dates },
    { key: "amounts", title: "金额与数据", items: result.amounts },
    { key: "risks", title: "风险与待办", items: result.risks },
  ].filter(section => section.items.length > 0);
}

export function DocumentSummaryPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const regenerateAutoAfterParse = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [failedPhase, setFailedPhase] = useState<ActivePhase | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cacheNotes, setCacheNotes] = useState<string[]>([]);
  const [selectedDocumentType, setSelectedDocumentType] = useState("auto");
  const { pendingFile, clearPendingFile } = useDocumentUpload();

  const currentStage = phase === "completed" ? 3 : phase === "summarizing" ? 2 : phase === "parsing" ? 1 : phase === "uploading" ? 0 : -1;
  const processing = ["uploading", "parsing", "summarizing"].includes(phase);
  const formattedSize = useMemo(() => file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "", [file]);

  const validateFile = (nextFile: File) => {
    const extension = nextFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "docx") throw new Error("仅支持 PDF、DOCX 文件");
    if (nextFile.size > MAX_FILE_BYTES) throw new Error("文件大小不能超过 5MB");
    if (nextFile.size === 0) throw new Error("文件不能为空");
  };

  const addCacheNote = (note: string) => {
    setCacheNotes(notes => notes.includes(note) ? notes : [...notes, note]);
  };

  const runSummary = async (id: string, documentType: string | null = null, regenerate = false) => {
    setPhase("summarizing");
    setFailedPhase(null);
    setError("");
    try {
      const controlled = regenerate || documentType !== null;
      const summary = await apiRequest<SummaryResult>(`/auth/documents/${id}/summarize`, {
        method: "POST",
        ...(controlled ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ document_type: documentType, regenerate }),
        } : {}),
      });
      if (summary.cached) addCacheNote("AI 总结已从缓存读取");
      setResult(summary);
      setPhase("completed");
      if (file) void recordProcessingHistory({ sourceFilename: file.name, sourceFileSize: file.size, category: "ai", toolType: "document-summary", toolLabel: "AI 文档总结" });
    } catch (exception) {
      setFailedPhase("summarizing");
      setPhase("error");
      setError(exception instanceof Error ? exception.message : "AI 总结失败");
    }
  };

  const runParse = async (id: string) => {
    setPhase("parsing");
    setFailedPhase(null);
    try {
      const parsed = await apiRequest<{ cached: boolean }>(`/auth/documents/${id}/parse`, { method: "POST" });
      if (parsed.cached) addCacheNote("解析文本已从缓存读取");
      const regenerateAuto = regenerateAutoAfterParse.current;
      regenerateAutoAfterParse.current = false;
      await runSummary(id, null, regenerateAuto);
    } catch (exception) {
      setFailedPhase("parsing");
      setPhase("error");
      setError(exception instanceof Error ? exception.message : "文档解析失败");
    }
  };

  const runUpload = async (nextFile: File) => {
    setPhase("uploading");
    setFailedPhase(null);
    setError("");
    setResult(null);
    setSelectedDocumentType("auto");
    setSaved(false);
    setCacheNotes([]);
    try {
      const formData = new FormData();
      formData.append("file", nextFile);
      const uploaded = await apiRequest<{ document_id: string; cached: boolean }>("/auth/documents/upload", { method: "POST", body: formData });
      setDocumentId(uploaded.document_id);
      if (uploaded.cached) setCacheNotes(["已识别到此前上传的文件，无需重复上传"]);
      regenerateAutoAfterParse.current = uploaded.cached;
      await runParse(uploaded.document_id);
    } catch (exception) {
      setFailedPhase("uploading");
      setPhase("error");
      const message = exception instanceof ApiError && exception.status === 401 ? "请先登录后再上传文档" : exception instanceof Error ? exception.message : "上传失败";
      setError(message);
    }
  };

  const chooseFile = (nextFile?: File) => {
    if (!nextFile) return;
    try {
      validateFile(nextFile);
      setFile(nextFile);
      void runUpload(nextFile);
    } catch (exception) {
      setFile(nextFile);
      setPhase("error");
      setFailedPhase("uploading");
      setError(exception instanceof Error ? exception.message : "文件不可用");
    }
  };

  useEffect(() => {
    if (!pendingFile) return;
    const queuedFile = pendingFile;
    clearPendingFile();
    chooseFile(queuedFile);
    // The queued File is consumed once when navigating from the homepage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFile, clearPendingFile]);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  };

  const regenerateSummary = () => {
    if (!documentId || processing) return;
    void runSummary(
      documentId,
      selectedDocumentType === "auto" ? null : selectedDocumentType,
      true,
    );
  };

  const copyResult = async () => {
    if (!result) return;
    const sections = displaySections(result);
    try {
      await navigator.clipboard.writeText([
        `文档总结：${result.summary}`,
        ...sections.map(section => `${section.title}：${section.items.join("；")}`),
        ...(result.risk_notice ? [`专业提示：${result.risk_notice}`] : []),
      ].join("\n\n"));
      setError("");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("复制失败，请检查浏览器剪贴板权限");
    }
  };

  const saveHistory = async () => {
    if (!documentId) return;
    try {
      await apiRequest(`/auth/documents/${documentId}/save`, { method: "POST" });
      setError("");
      setSaved(true);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "保存历史失败");
    }
  };

  return <div className="mx-auto max-w-6xl p-4 sm:p-8">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack />返回首页</Link>
    <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 p-6 text-white shadow-xl shadow-blue-200/50 sm:p-9 dark:shadow-none">
      <MdAutoAwesome size={38} /><h1 className="mt-4 text-2xl font-bold sm:text-3xl">AI 文档总结</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">上传 PDF 或 DOCX，AI 自动生成摘要，并提取核心要点、关键数据和风险提示。</p>
    </section>

    <section className="mt-6 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-card sm:gap-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900">
      {stages.map((stage, index) => {
        const done = phase === "completed" || currentStage > index;
        const active = currentStage === index;
        const failed = phase === "error" && failedPhase === stage.key;
        return <div key={stage.key} className={`rounded-xl p-3 transition sm:p-4 ${active ? "bg-blue-50 ring-1 ring-blue-200 dark:bg-blue-950/30" : ""}`}>
          <div className="flex items-center gap-2"><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${failed ? "bg-red-100 text-red-600" : done ? "bg-emerald-500 text-white" : active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400 dark:bg-slate-800"}`}>{failed ? <MdErrorOutline size={17} /> : done ? <MdCheck size={17} /> : index + 1}</span><span className="text-xs font-semibold sm:text-sm">{stage.label}</span></div>
          <p className="mt-2 hidden text-xs text-slate-400 sm:block">{stage.description}</p>
        </div>;
      })}
    </section>

    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7 dark:border-slate-700 dark:bg-slate-900">
      <input ref={inputRef} hidden type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={event => chooseFile(event.target.files?.[0])} />
      <div onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={event => { event.preventDefault(); setDragging(false); }} onDrop={handleDrop} onClick={() => !processing && inputRef.current?.click()} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-9 text-center transition ${dragging ? "border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500"} ${processing ? "cursor-wait opacity-80" : ""} dark:bg-blue-950/20`}>
        <MdCloudUpload className="mx-auto text-blue-600" size={52} /><h2 className="mt-3 text-lg font-bold">{file ? file.name : "点击上传或拖拽文档到这里"}</h2>
        <p className="mt-2 text-sm text-slate-500">{file ? `${formattedSize} · ${documentId ? `ID ${documentId.slice(0, 8)}` : "正在准备"}` : "支持 PDF、DOCX，文件大小不超过 5MB"}</p>
        {!processing && <button type="button" className="mt-5 h-11 rounded-xl bg-primary px-6 text-sm font-semibold text-white shadow-md shadow-blue-200">{file ? "选择其他文件" : "选择文件"}</button>}
      </div>
      {processing && <div className="mt-5 flex items-center justify-center gap-3 text-sm font-medium text-blue-600"><span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />{phase === "uploading" ? "正在上传文档…" : phase === "parsing" ? "正在解析文档文本…" : "AI 正在生成总结…"}</div>}
      {cacheNotes.length > 0 && <div className="mt-4 flex flex-wrap justify-center gap-2">{cacheNotes.map((note, index) => <span key={`${note}-${index}`} className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">{note}</span>)}</div>}
      {phase === "error" && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20} /><span>{error}</span></div>}
    </section>

    {result && <section className="mt-6 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-950/40"><MdDescription size={24} /></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">文档总结</h2>{result.document_type_label && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-600 dark:bg-violet-950/40 dark:text-violet-300">{result.document_type_label}</span>}</div><p className="text-xs text-slate-400">结构化结果已生成</p></div></div><div className="flex flex-wrap gap-2"><button onClick={copyResult} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium dark:border-slate-700"><MdContentCopy />{copied ? "已复制" : "复制结果"}</button><button onClick={saveHistory} disabled={saved} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white disabled:bg-emerald-500"><MdSave />{saved ? "已保存" : "保存历史"}</button><Link href="/history" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium dark:border-slate-700"><MdHistory />历史记录</Link></div></div>
        <p className="mt-5 whitespace-pre-wrap text-[15px] leading-8 text-slate-700 dark:text-slate-200">{result.summary}</p>
        {result.source_truncated && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">文档文本超过模型单次上下文限制，本次总结使用了开头与结尾内容。</p>}
        {result.risk_notice && <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><MdOutlineReportProblem className="mt-0.5 shrink-0" size={20} /><span>{result.risk_notice}</span></div>}
        <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center dark:bg-slate-800/60">
          <div className="flex min-w-0 flex-1 items-center gap-3"><MdTune className="shrink-0 text-blue-600" size={22} /><div><p className="text-sm font-semibold">调整文档类型</p><p className="text-xs text-slate-400">选择后将使用同一文档重新生成对应卡片</p></div></div>
          <select aria-label="文档类型" value={selectedDocumentType} onChange={event => setSelectedDocumentType(event.target.value)} disabled={processing} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900">
            <option value="auto">自动识别</option>
            {documentTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button type="button" onClick={regenerateSummary} disabled={processing} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"><MdRefresh />重新生成</button>
        </div>
        {error && <div className="mt-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20} /><span>{error}</span></div>}
      </div>
      {displaySections(result).length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{displaySections(result).map(section => <ResultList key={section.key} section={section} />)}</div>}
    </section>}
  </div>;
}
