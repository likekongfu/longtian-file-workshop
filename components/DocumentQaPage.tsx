"use client";

import Link from "next/link";
import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from "react";
import {
  MdArrowBack,
  MdAutoAwesome,
  MdChatBubbleOutline,
  MdCheckCircle,
  MdCloudUpload,
  MdDeleteOutline,
  MdDescription,
  MdErrorOutline,
  MdInsertDriveFile,
  MdRefresh,
  MdSend,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";

type DocumentInfo = {
  document_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  page_count: number;
  content_block_count: number;
  estimated_tokens: number;
  question_count: number;
  max_questions: number;
  created_at: string;
  expires_at: string;
};

type Citation = {
  page_number: number | null;
  quote: string;
};

type AnswerResult = {
  document_id: string;
  answer: string;
  citations: Citation[];
  question_count: number;
  remaining_questions: number;
};

type Conversation = {
  id: string;
  question: string;
  answer: string;
  citations: Citation[];
};

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const SUGGESTIONS = ["这份文档主要讲了什么？", "请列出文档中的关键结论", "文档中有哪些重要日期或金额？"];

function validateDocument(file: File) {
  if (!/\.(pdf|docx|txt)$/i.test(file.name)) return "仅支持 PDF、Word（DOCX）和 TXT 文档";
  if (!file.size) return "文档不能为空";
  if (file.size > MAX_FILE_BYTES) return "文档不能超过 20MB";
  return "";
}

function formatBytes(bytes: number) {
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
}

async function responseError(response: Response, fallback: string) {
  const payload = await response.json().catch(() => ({})) as { detail?: unknown };
  return typeof payload.detail === "string" ? payload.detail : fallback;
}

export function DocumentQaPage() {
  const [file, setFile] = useState<File | null>(null);
  const [documentInfo, setDocumentInfo] = useState<DocumentInfo | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [question, setQuestion] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const documentIdRef = useRef<string | null>(null);
  const historyRecorded = useRef(false);
  const messagesContainer = useRef<HTMLDivElement>(null);
  const shouldAutoScroll = useRef(true);

  useEffect(() => {
    documentIdRef.current = documentInfo?.document_id || null;
  }, [documentInfo]);

  useEffect(() => {
    const container = messagesContainer.current;
    if (!container || !shouldAutoScroll.current) return;
    const frame = window.requestAnimationFrame(() => {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [conversations, asking]);

  useEffect(() => () => {
    const documentId = documentIdRef.current;
    if (documentId) {
      void fetch(`/api/ai/document-qa/documents/${documentId}`, {
        method: "DELETE",
        keepalive: true,
      });
    }
  }, []);

  const chooseFile = (selected?: File) => {
    if (!selected) return;
    const message = validateDocument(selected);
    if (message) { setError(message); return; }
    setFile(selected);
    setError("");
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  };

  const deleteRemoteDocument = async () => {
    const documentId = documentIdRef.current;
    documentIdRef.current = null;
    if (!documentId) return;
    await fetch(`/api/ai/document-qa/documents/${documentId}`, { method: "DELETE" }).catch(() => undefined);
  };

  const reset = async () => {
    if (uploading || asking) return;
    await deleteRemoteDocument();
    setFile(null);
    setDocumentInfo(null);
    setConversations([]);
    setQuestion("");
    setError("");
    historyRecorded.current = false;
    if (fileInput.current) fileInput.current.value = "";
  };

  const upload = async () => {
    if (!file) { setError("请选择需要问答的文档"); return; }
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file, file.name);
      const response = await fetch("/api/ai/document-qa/documents", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response, "文档解析失败"));
      const payload = await response.json() as DocumentInfo;
      if (!payload.document_id || !payload.content_block_count) throw new Error("文档问答服务返回了无效结果");
      setDocumentInfo(payload);
      documentIdRef.current = payload.document_id;
      shouldAutoScroll.current = true;
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "文档解析失败，请稍后重试");
    } finally {
      setUploading(false);
    }
  };

  const ask = async (event?: FormEvent, suggestedQuestion?: string) => {
    event?.preventDefault();
    const content = (suggestedQuestion ?? question).trim();
    if (!documentInfo || !content || asking) return;
    if (content.length > 1000) { setError("问题不能超过 1000 个字符"); return; }
    setAsking(true);
    setError("");
    if (!suggestedQuestion) setQuestion("");
    try {
      const response = await fetch(`/api/ai/document-qa/documents/${documentInfo.document_id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: content }),
      });
      if (!response.ok) throw new Error(await responseError(response, "文档问答失败"));
      const payload = await response.json() as AnswerResult;
      if (!payload.answer) throw new Error("文档问答服务没有返回答案");
      setConversations(current => [...current, {
        id: `${Date.now()}-${current.length}`,
        question: content,
        answer: payload.answer,
        citations: payload.citations || [],
      }]);
      setDocumentInfo(current => current ? { ...current, question_count: payload.question_count } : current);
      if (!historyRecorded.current && file) {
        historyRecorded.current = true;
        void recordProcessingHistory({
          sourceFilename: file.name,
          sourceFileSize: file.size,
          category: "ai",
          toolType: "document-qa",
          toolLabel: "文档问答",
        });
      }
    } catch (exception) {
      setQuestion(content);
      setError(exception instanceof Error ? exception.message : "文档问答失败，请稍后重试");
    } finally {
      setAsking(false);
    }
  };

  const trackMessageScroll = () => {
    const container = messagesContainer.current;
    if (!container) return;
    shouldAutoScroll.current =
      container.scrollHeight - container.scrollTop - container.clientHeight < 80;
  };

  return <div className={`mx-auto max-w-7xl p-5 sm:p-8 ${documentInfo ? "lg:flex lg:h-[calc(100vh-4rem)] lg:min-h-0 lg:flex-col lg:overflow-hidden" : ""}`}>
    <Link href="/ai-tools" className="mb-6 inline-flex shrink-0 self-start items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 AI 工具</Link>
    <section className="shrink-0 overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 p-7 text-white shadow-xl shadow-blue-200/50 sm:p-9 dark:shadow-none">
      <MdChatBubbleOutline size={44}/><h1 className="mt-4 text-3xl font-extrabold">AI 文档问答</h1>
      <p className="mt-2 max-w-3xl text-blue-100">上传文档后连续提问，AI 阅读完整文档并仅依据原文回答，同时提供可核验的原文引用。</p>
    </section>

    {!documentInfo ? <section className="card mt-5 p-5 sm:p-7">
      {!file ? <div onClick={() => fileInput.current?.click()} onDragEnter={event => { event.preventDefault(); setDragging(true); }} onDragOver={event => event.preventDefault()} onDragLeave={() => setDragging(false)} onDrop={drop} className={`cursor-pointer rounded-2xl border-2 border-dashed px-5 py-16 text-center transition ${dragging ? "border-blue-500 bg-blue-100/70" : "border-blue-300 bg-blue-50/40 hover:border-blue-500"} dark:bg-blue-950/20`}>
        <input ref={fileInput} type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(event: ChangeEvent<HTMLInputElement>) => chooseFile(event.target.files?.[0])}/>
        <MdCloudUpload className="mx-auto text-blue-600" size={60}/><h2 className="mt-3 text-lg font-bold">点击上传或拖拽文档到这里</h2>
        <p className="mt-2 text-sm text-slate-500">支持 PDF、Word（DOCX）、TXT，最大 20MB，PDF 最多 100 页</p>
        <span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white">选择文档</span>
      </div> : <div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
        <div className="flex items-center gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdInsertDriveFile size={28}/></span><div className="min-w-0 flex-1"><p className="truncate font-semibold">{file.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</p></div><button disabled={uploading} onClick={() => { setFile(null); setError(""); if (fileInput.current) fileInput.current.value = ""; }} className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={22}/></button></div>
        <button onClick={upload} disabled={uploading} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:cursor-wait disabled:opacity-60">{uploading ? <><MdRefresh className="animate-spin"/>正在提取文字并建立索引...</> : <><MdAutoAwesome/>解析文档并开始问答</>}</button>
        {uploading && <p className="mt-3 text-center text-xs text-slate-500">扫描 PDF 会自动进行 OCR，处理时间可能稍长，请保持页面打开。</p>}
      </div>}
      {error && <ErrorMessage message={error}/>} 
      <div className="mt-5 grid gap-4 sm:grid-cols-3"><Info title="全文问答">AI 阅读完整文档回答，找不到依据时会明确说明。</Info><Info title="引用可核验">回答附带原文短句和 PDF 页码，后端会校验引用真实性。</Info><Info title="临时处理">文档和问答数据最长保留 2 小时，也可随时主动删除。</Info></div>
    </section> : <section className="mt-5 grid min-h-[620px] gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[300px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
      <aside className="card h-fit shrink-0 p-5 lg:self-start"><div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdDescription size={23}/></span><div className="min-w-0"><p className="truncate font-semibold">{documentInfo.filename}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(documentInfo.file_size)}</p></div></div>
        <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-sm dark:border-slate-700"><Meta label="文档类型" value={documentInfo.file_type.toUpperCase()}/><Meta label="页数" value={`${documentInfo.page_count} 页`}/><Meta label="内容区块" value={`${documentInfo.content_block_count} 个`}/><Meta label="预计 Tokens" value={documentInfo.estimated_tokens.toLocaleString()}/><Meta label="提问次数" value={`${documentInfo.question_count} / ${documentInfo.max_questions}`}/></div>
        <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-300"><MdCheckCircle size={18}/>文档已解析，可以连续提问</div>
        <button onClick={() => void reset()} disabled={asking} className="mt-4 h-10 w-full rounded-xl border border-slate-200 text-sm font-semibold hover:border-blue-300 hover:text-blue-600 disabled:opacity-50 dark:border-slate-700">结束问答并重新上传</button>
      </aside>

      <div className="card flex min-h-[620px] flex-col overflow-hidden lg:h-full lg:min-h-0"><div className="shrink-0 border-b border-slate-200 px-5 py-4 dark:border-slate-700"><h2 className="font-bold">与文档对话</h2><p className="mt-1 text-xs text-slate-500">还可提问 {Math.max(0, documentInfo.max_questions - documentInfo.question_count)} 次</p></div>
        <div ref={messagesContainer} onScroll={trackMessageScroll} className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5 sm:p-6">
          {!conversations.length && <div className="flex min-h-80 flex-col items-center justify-center text-center"><span className="grid h-16 w-16 place-items-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdChatBubbleOutline size={34}/></span><h3 className="mt-4 text-lg font-bold">想了解文档中的什么？</h3><p className="mt-2 text-sm text-slate-500">可以从下面的问题开始，也可以输入自己的问题。</p><div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">{SUGGESTIONS.map(item => <button key={item} disabled={asking} onClick={() => void ask(undefined, item)} className="rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:bg-blue-950/20">{item}</button>)}</div></div>}
          {conversations.map(item => <article key={item.id} className="space-y-4"><div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-blue-600 px-4 py-3 text-sm leading-6 text-white">{item.question}</div><div className="max-w-[92%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-4 dark:bg-slate-800"><p className="whitespace-pre-wrap text-sm leading-7">{item.answer}</p>{item.citations.length > 0 && <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700"><p className="mb-2 text-xs font-semibold text-slate-500">原文引用</p><div className="space-y-2">{item.citations.map((citation, index) => <details key={`${item.id}-${citation.page_number ?? "document"}-${index}`} className="rounded-xl bg-white p-3 text-xs dark:bg-slate-900"><summary className="cursor-pointer font-semibold text-blue-600">{citation.page_number ? `第 ${citation.page_number} 页` : "文档原文"}</summary><p className="mt-2 whitespace-pre-wrap leading-6 text-slate-600 dark:text-slate-300">{citation.quote}</p></details>)}</div></div>}</div></article>)}
          {asking && <div className="flex max-w-fit items-center gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-500 dark:bg-slate-800"><MdRefresh className="animate-spin text-blue-600"/>正在检索原文并生成回答...</div>}
        </div>
        {error && <div className="shrink-0 px-5"><ErrorMessage message={error}/></div>}
        <form onSubmit={event => void ask(event)} className="shrink-0 border-t border-slate-200 p-4 dark:border-slate-700"><div className="flex gap-3"><textarea value={question} onChange={event => setQuestion(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void ask(); } }} maxLength={1000} rows={2} placeholder="输入问题，Enter 发送，Shift + Enter 换行" className="min-h-12 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900"/><button type="submit" disabled={asking || !question.trim() || documentInfo.question_count >= documentInfo.max_questions} className="flex w-14 items-center justify-center rounded-xl bg-blue-600 text-white disabled:cursor-not-allowed disabled:opacity-40" aria-label="发送问题"><MdSend size={22}/></button></div><div className="mt-2 flex justify-between text-xs text-slate-400"><span>回答仅供参考，请结合原文核对</span><span>{question.length}/1000</span></div></form>
      </div>
    </section>}
  </div>;
}

function ErrorMessage({ message }: { message: string }) {
  return <div className="mt-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20}/><span>{message}</span></div>;
}

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60"><p className="text-sm font-bold">{title}</p><p className="mt-2 text-xs leading-5 text-slate-500">{children}</p></div>;
}

function Meta({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><span className="text-slate-500">{label}</span><span className="font-medium">{value}</span></div>;
}
