"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  MdArrowBack,
  MdAutoFixHigh,
  MdBrush,
  MdCheckCircle,
  MdCloudUpload,
  MdDeleteOutline,
  MdDownload,
  MdErrorOutline,
  MdImage,
  MdRefresh,
  MdRestartAlt,
  MdSecurity,
  MdWarningAmber,
} from "react-icons/md";
import { recordProcessingHistory } from "@/lib/processingHistory";

type Point = { x: number; y: number };
type OutputFormat = "png" | "jpg";
type TaskPayload = {
  task_id: string;
  status: "queued" | "processing" | "completed" | "failed";
  error?: string | null;
  warnings?: string[];
};

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 4096;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function formatBytes(bytes: number) {
  return bytes < 1048576
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1048576).toFixed(2)} MB`;
}

function outputName(filename: string, format: OutputFormat, objectRemoval: boolean) {
  const suffix = objectRemoval ? "object-removed" : "repaired";
  return `${filename.replace(/\.[^.]+$/, "") || "image"}_${suffix}.${format}`;
}

async function responseError(response: Response, fallback: string) {
  const payload = await response.json().catch(() => ({})) as { detail?: string };
  return payload.detail || `${fallback}（${response.status}）`;
}

function useObjectUrl(blob: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const nextUrl = URL.createObjectURL(blob);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [blob]);
  return url;
}

function wait(milliseconds: number) {
  return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

export default function InpaintEditorPage() {
  const pathname = usePathname();
  const objectRemoval = pathname.startsWith("/object-removal");
  const apiBase = objectRemoval ? "/api/ai/object-removal/tasks" : "/api/ai/inpaint/tasks";
  const [image, setImage] = useState<File | null>(null);
  const [result, setResult] = useState<Blob | null>(null);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("png");
  const [brushSize, setBrushSize] = useState(48);
  const [hasMask, setHasMask] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingImage, setLoadingImage] = useState(false);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");
  const [maskWarning, setMaskWarning] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const editorCanvas = useRef<HTMLCanvasElement>(null);
  const maskCanvas = useRef<HTMLCanvasElement>(null);
  const sourceBitmap = useRef<ImageBitmap | null>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<Point | null>(null);
  const operationId = useRef(0);
  const resultUrl = useObjectUrl(result);

  const initializeCanvases = () => {
    const bitmap = sourceBitmap.current;
    const editor = editorCanvas.current;
    const mask = maskCanvas.current;
    if (!bitmap || !editor || !mask) return;
    editor.width = bitmap.width;
    editor.height = bitmap.height;
    mask.width = bitmap.width;
    mask.height = bitmap.height;
    const editorContext = editor.getContext("2d");
    const maskContext = mask.getContext("2d", { willReadFrequently: true });
    if (!editorContext || !maskContext) return;
    editorContext.clearRect(0, 0, editor.width, editor.height);
    editorContext.drawImage(bitmap, 0, 0);
    maskContext.fillStyle = "#000000";
    maskContext.fillRect(0, 0, mask.width, mask.height);
    setHasMask(false);
  };

  useEffect(() => {
    if (image) initializeCanvases();
  }, [image]);

  useEffect(() => () => {
    operationId.current += 1;
    sourceBitmap.current?.close();
  }, []);

  const selectImage = async (selected?: File) => {
    if (!selected) return;
    if (!selected.size) {
      setError("图片不能为空");
      return;
    }
    if (!ALLOWED_TYPES.has(selected.type)) {
      setError("仅支持 JPG、PNG、WebP 图片");
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError("图片不能超过 10MB");
      return;
    }
    setLoadingImage(true);
    setError("");
    try {
      const bitmap = await createImageBitmap(selected, { imageOrientation: "from-image" });
      if (bitmap.width > MAX_DIMENSION || bitmap.height > MAX_DIMENSION) {
        bitmap.close();
        throw new Error(`图片尺寸不能超过 ${MAX_DIMENSION}×${MAX_DIMENSION}`);
      }
      sourceBitmap.current?.close();
      sourceBitmap.current = bitmap;
      operationId.current += 1;
      setImage(selected);
      setResult(null);
      setPhase("");
      setBusy(false);
      setHasMask(false);
      setMaskWarning("");
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "图片无法读取或已损坏");
    } finally {
      setLoadingImage(false);
    }
  };

  const reset = () => {
    operationId.current += 1;
    sourceBitmap.current?.close();
    sourceBitmap.current = null;
    setImage(null);
    setResult(null);
    setBusy(false);
    setHasMask(false);
    setPhase("");
    setError("");
    setMaskWarning("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const clearMask = () => {
    initializeCanvases();
    setResult(null);
    setError("");
    setMaskWarning("");
  };

  const canvasPoint = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const canvas = editorCanvas.current!;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  };

  const drawStroke = (from: Point, to: Point, dot = false) => {
    const editorContext = editorCanvas.current?.getContext("2d");
    const maskContext = maskCanvas.current?.getContext("2d", { willReadFrequently: true });
    if (!editorContext || !maskContext) return;
    const paint = (
      context: CanvasRenderingContext2D,
      color: string,
    ) => {
      context.save();
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = brushSize;
      context.lineCap = "round";
      context.lineJoin = "round";
      if (dot) {
        context.beginPath();
        context.arc(to.x, to.y, brushSize / 2, 0, Math.PI * 2);
        context.fill();
      } else {
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
      }
      context.restore();
    };
    paint(maskContext, "#FFFFFF");
    paint(editorContext, "rgba(239, 68, 68, 0.48)");
  };

  const startDrawing = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (busy) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = canvasPoint(event);
    drawing.current = true;
    lastPoint.current = point;
    drawStroke(point, point, true);
    setHasMask(true);
    setResult(null);
    setError("");
    setMaskWarning("");
  };

  const moveDrawing = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !lastPoint.current || busy) return;
    event.preventDefault();
    const point = canvasPoint(event);
    drawStroke(lastPoint.current, point);
    lastPoint.current = point;
  };

  const stopDrawing = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    drawing.current = false;
    lastPoint.current = null;
  };

  const exportBinaryMask = async () => {
    const source = maskCanvas.current;
    if (!source) throw new Error("修复区域尚未准备好");
    const output = document.createElement("canvas");
    output.width = source.width;
    output.height = source.height;
    const context = output.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("浏览器无法生成修复区域");
    context.drawImage(source, 0, 0);
    const pixels = context.getImageData(0, 0, output.width, output.height);
    let whitePixels = 0;
    for (let index = 0; index < pixels.data.length; index += 4) {
      const value = pixels.data[index] >= 128 ? 255 : 0;
      if (value === 255) whitePixels += 1;
      pixels.data[index] = value;
      pixels.data[index + 1] = value;
      pixels.data[index + 2] = value;
      pixels.data[index + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      output.toBlob(
        blob => blob ? resolve(blob) : reject(new Error("生成 PNG mask 失败")),
        "image/png",
      );
    });
    return { blob, coverage: whitePixels / (output.width * output.height) };
  };

  const process = async () => {
    if (!image || !hasMask || busy) return;
    const currentOperation = ++operationId.current;
    setBusy(true);
    setResult(null);
    setError("");
    setPhase("正在生成修复区域...");
    try {
      const { blob: maskBlob, coverage } = await exportBinaryMask();
      if (objectRemoval && coverage > 0.20) {
        setMaskWarning(`当前蒙版约占原图 ${(coverage * 100).toFixed(1)}%，超过建议的 20%，消除效果可能较差，建议缩小范围或分多次处理。`);
      } else {
        setMaskWarning("");
      }
      const form = new FormData();
      form.set("image", image, image.name);
      form.set("mask", new File([maskBlob], "mask.png", { type: "image/png" }));
      if (objectRemoval) form.set("output_format", outputFormat);
      setPhase("正在提交修复任务...");
      const createdResponse = await fetch(apiBase, {
        method: "POST",
        body: form,
      });
      if (!createdResponse.ok) {
        throw new Error(await responseError(createdResponse, objectRemoval ? "创建快速消除任务失败" : "创建修复任务失败"));
      }
      let task = await createdResponse.json() as TaskPayload;
      if (task.warnings?.length) setMaskWarning(task.warnings.join(" "));
      const deadline = Date.now() + 10 * 60 * 1000;
      while (task.status !== "completed") {
        if (currentOperation !== operationId.current) return;
        if (task.status === "failed") throw new Error(task.error || (objectRemoval ? "快速消除失败" : "AI 图片修复失败"));
        if (Date.now() >= deadline) throw new Error("图片修复时间较长，请稍后重试");
        setPhase(task.status === "queued" ? "任务排队中..." : objectRemoval ? "正在消除，请稍候…" : "AI 正在修复图片...");
        await wait(1500);
        const statusResponse = await fetch(
          `${apiBase}/${encodeURIComponent(task.task_id)}`,
          { cache: "no-store" },
        );
        if (!statusResponse.ok) {
          throw new Error(await responseError(statusResponse, "查询修复进度失败"));
        }
        task = await statusResponse.json() as TaskPayload;
        if (task.warnings?.length) setMaskWarning(task.warnings.join(" "));
      }
      setPhase("正在读取修复结果...");
      const downloadResponse = await fetch(
        `${apiBase}/${encodeURIComponent(task.task_id)}/download`,
        { cache: "no-store" },
      );
      if (!downloadResponse.ok) {
        throw new Error(await responseError(downloadResponse, "下载修复结果失败"));
      }
      const blob = await downloadResponse.blob();
      const expectedType = outputFormat === "jpg" ? "image/jpeg" : "image/png";
      if (!blob.size || !blob.type.startsWith(expectedType)) {
        throw new Error(`${objectRemoval ? "快速消除" : "修复"}服务返回了无效图片`);
      }
      if (currentOperation !== operationId.current) return;
      setResult(blob);
      setPhase("");
      void recordProcessingHistory({
        sourceFilename: image.name,
        sourceFileSize: image.size,
        category: "ai",
        toolType: objectRemoval ? "object-removal" : "image-enhance",
        toolLabel: objectRemoval ? "快速消除" : "AI 高清修复",
        outputFilename: outputName(image.name, outputFormat, objectRemoval),
      });
    } catch (exception) {
      if (currentOperation === operationId.current) {
        setError(exception instanceof Error ? exception.message : `${objectRemoval ? "快速消除" : "AI 高清修复"}失败，请稍后重试`);
        setPhase("");
      }
    } finally {
      if (currentOperation === operationId.current) setBusy(false);
    }
  };

  const download = () => {
    if (!result || !image) return;
    const url = URL.createObjectURL(result);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = outputName(image.name, outputFormat, objectRemoval);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="mx-auto max-w-6xl p-5 sm:p-8">
    <Link href="/ai-tools" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600"><MdArrowBack/>返回 AI 工具</Link>
    <section className={`overflow-hidden rounded-3xl bg-gradient-to-r ${objectRemoval ? "from-violet-600 via-purple-600 to-fuchsia-600 shadow-violet-200/40" : "from-blue-600 via-indigo-600 to-violet-600 shadow-blue-200/40"} p-7 text-white shadow-xl sm:p-9 dark:shadow-none`}>
      <MdAutoFixHigh size={42}/>
      <h1 className="mt-4 text-3xl font-extrabold">{objectRemoval ? "快速消除" : "AI 高清修复"}</h1>
      <p className="mt-2 max-w-2xl text-white/85">{objectRemoval ? "涂抹图片中的文字、污点和较小杂物，AI 将自动补全背景。" : "在图片上涂抹划痕、污点或缺损，AI 将结合周围画面自然修复。"}</p>
    </section>

    <section className="card mt-5 p-5 sm:p-7">
      {!image ? <div onClick={() => !loadingImage && fileInput.current?.click()} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void selectImage(event.dataTransfer.files[0]); }} className="cursor-pointer rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 px-5 py-16 text-center transition hover:border-blue-500 dark:bg-blue-950/20">
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden onChange={event => void selectImage(event.target.files?.[0])}/>
        {loadingImage ? <MdRefresh className="mx-auto animate-spin text-blue-600" size={58}/> : <MdCloudUpload className="mx-auto text-blue-600" size={60}/>}<h2 className="mt-3 text-lg font-bold">{objectRemoval ? "上传图片后，涂抹需要消除的区域。" : "点击上传或拖拽需要修复的图片"}</h2><p className="mt-2 text-sm text-slate-500">支持 JPG、PNG、WebP，最大 10MB、4096×4096</p><span className="mt-5 inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white">选择图片</span>
      </div> : <>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/15"><MdImage size={25}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{image.name}</p><p className="mt-1 text-xs text-slate-500">{formatBytes(image.size)} · 在下方涂抹{objectRemoval ? "需要消除的物体" : "需要修复的区域"}</p></div><button type="button" onClick={reset} disabled={busy} aria-label="移除图片" className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-40"><MdDeleteOutline size={22}/></button></div>

        <div className="mt-5 rounded-2xl border border-slate-200 p-4 sm:p-5 dark:border-slate-700">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="flex items-center gap-2 font-bold"><MdBrush className="text-blue-600"/>涂抹{objectRemoval ? "需要消除的区域" : "修复区域"}</h2><p className="mt-1 text-xs text-slate-500">{objectRemoval ? "请完整覆盖目标及其边缘，可适当多涂一点。" : "红色区域将被 AI 重新填充，可使用鼠标或触屏涂抹"}</p></div><div className="flex flex-wrap items-center gap-3"><label className="text-sm font-medium">画笔 {brushSize}px <input type="range" min="8" max="240" step="4" value={brushSize} disabled={busy} onChange={event => setBrushSize(Number(event.target.value))} className="ml-2 w-28 align-middle accent-blue-600"/></label><button type="button" onClick={clearMask} disabled={busy || !hasMask} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-sm font-semibold hover:border-blue-300 hover:text-blue-600 disabled:opacity-40 dark:border-slate-700"><MdRestartAlt/>清除涂抹</button></div></div>
          <div className="mt-4 flex min-h-[320px] items-center justify-center overflow-hidden rounded-2xl bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%),linear-gradient(-45deg,#e2e8f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e2e8f0_75%),linear-gradient(-45deg,transparent_75%,#e2e8f0_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0] p-3 dark:bg-slate-800">
            <canvas ref={editorCanvas} onPointerDown={startDrawing} onPointerMove={moveDrawing} onPointerUp={stopDrawing} onPointerCancel={stopDrawing} className={`h-auto max-h-[620px] w-auto max-w-full touch-none rounded-lg shadow-sm ${busy ? "cursor-wait" : "cursor-crosshair"}`}/>
            <canvas ref={maskCanvas} hidden/>
          </div>
        </div>

        {objectRemoval && <div className="mt-5 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"><MdWarningAmber className="mt-0.5 shrink-0 text-amber-500" size={23}/><div><p className="font-bold">使用建议</p><ul className="mt-2 list-disc space-y-1.5 pl-5 leading-6"><li>适合文字、污点、水印和较小物体。</li><li>人物、大型物体或复杂背景可能出现修复痕迹。</li><li>建议每次只处理一个较小区域。</li></ul></div></div>}

        {maskWarning && <div className="mt-4 flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"><MdWarningAmber className="shrink-0" size={20}/>{maskWarning}</div>}

        {objectRemoval && <div className="mt-5 rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-sm font-semibold">输出格式</p><div className="mt-2 inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">{(["png", "jpg"] as OutputFormat[]).map(format => <button key={format} type="button" disabled={busy} onClick={() => { setOutputFormat(format); setResult(null); }} className={`rounded-lg px-6 py-2 text-sm font-semibold uppercase ${outputFormat === format ? "bg-white text-violet-600 shadow-sm dark:bg-slate-700" : "text-slate-500"}`}>{format}</button>)}</div><p className="mt-2 text-xs text-slate-500">PNG 为无损图片；JPG 文件通常更小，不包含透明通道。</p></div>}

        {busy && <div className="mt-5 flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700 dark:border-blue-900 dark:bg-blue-950/20 dark:text-blue-300"><MdRefresh className="shrink-0 animate-spin" size={21}/><div><p className="font-semibold">{objectRemoval ? "正在消除，请稍候…" : phase || "AI 正在修复图片..."}</p><p className="mt-0.5 text-xs opacity-75">复杂图片在 CPU 环境下可能需要稍等片刻，请不要关闭页面</p></div></div>}

        {resultUrl && <div className="mt-5"><div className="mb-2 flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><MdCheckCircle className="text-emerald-500"/>{objectRemoval ? "消除结果" : "修复结果"}</h3><span className="text-xs text-emerald-500">处理完成</span></div><div className="grid min-h-[360px] place-items-center overflow-hidden rounded-2xl bg-slate-100 p-4 dark:bg-slate-800"><img src={resultUrl} alt={objectRemoval ? "快速消除结果" : "AI 修复结果"} className="max-h-[620px] max-w-full object-contain"/></div></div>}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row"><button type="button" onClick={process} disabled={busy || !hasMask} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? <><MdRefresh className="animate-spin"/>{objectRemoval ? "正在消除，请稍候…" : phase || "正在修复..."}</> : <><MdAutoFixHigh/>{result ? (objectRemoval ? "继续消除" : "重新修复") : (objectRemoval ? "开始消除" : "开始 AI 修复")}</>}</button>{result && <button type="button" onClick={download} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 font-semibold text-white"><MdDownload/>{objectRemoval ? "下载处理图片" : `下载${outputFormat.toUpperCase()}图片`}</button>}<button type="button" onClick={reset} disabled={busy} className="h-12 flex-1 rounded-xl border border-slate-200 font-semibold hover:border-blue-300 hover:text-blue-600 disabled:opacity-40 dark:border-slate-700">重新上传</button></div>
      </>}
      {error && <div className="mt-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20"><MdErrorOutline className="shrink-0" size={20}/>{error}</div>}
    </section>

    <div className="mt-5 grid gap-4 sm:grid-cols-3"><Info icon={MdBrush} title="精准涂抹">只处理红色标记区域，未涂抹内容保持原样。</Info><Info icon={MdAutoFixHigh} title="LaMa 智能填充">{objectRemoval ? "结合周围纹理自然填补物体所在区域。" : "结合周围纹理智能填充划痕、污点和缺损。"}</Info><Info icon={MdSecurity} title="隐私保护">上传文件仅用于本次处理，任务完成后定时自动删除。</Info></div>
  </div>;
}

function Info({ icon: Icon, title, children }: { icon: typeof MdBrush; title: string; children: React.ReactNode }) {
  return <div className="card p-5"><Icon className="text-blue-600" size={25}/><h3 className="mt-3 font-bold">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{children}</p></div>;
}
