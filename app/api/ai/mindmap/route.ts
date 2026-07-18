import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "txt"]);
const DETAIL_LEVELS = new Set(["concise", "standard", "detailed"]);
const LANGUAGES = new Set(["auto", "zh", "en"]);
const AI_API_BASE = (
  process.env.AI_SERVICE_API_BASE || "http://127.0.0.1:8030"
).replace(/\/$/, "");

async function upstreamError(response: Response) {
  const payload = await response.json().catch(() => ({})) as { detail?: unknown };
  return typeof payload.detail === "string"
    ? payload.detail
    : `思维导图服务处理失败（${response.status}）`;
}

export async function POST(request: NextRequest) {
  try {
    const input = await request.formData();
    const file = input.get("file");
    const text = String(input.get("text") || "").trim();
    const maxDepth = Number(input.get("max_depth") || 3);
    const detailLevel = String(input.get("detail_level") || "standard");
    const language = String(input.get("language") || "auto");

    if (file instanceof File && text) {
      return Response.json({ detail: "文档和直接文本只能选择一种" }, { status: 400 });
    }
    if (!(file instanceof File) && !text) {
      return Response.json({ detail: "请上传文档或输入文本" }, { status: 400 });
    }
    if (file instanceof File) {
      if (!file.size) return Response.json({ detail: "文档不能为空" }, { status: 400 });
      if (file.size > MAX_FILE_BYTES) return Response.json({ detail: "文档不能超过 20MB" }, { status: 413 });
      const extension = file.name.split(".").pop()?.toLowerCase() || "";
      if (!ALLOWED_EXTENSIONS.has(extension)) {
        return Response.json({ detail: "仅支持 PDF、Word（DOCX）和 TXT 文档" }, { status: 415 });
      }
    }
    if (!Number.isInteger(maxDepth) || maxDepth < 2 || maxDepth > 5) {
      return Response.json({ detail: "最大层级必须在 2 到 5 之间" }, { status: 400 });
    }
    if (!DETAIL_LEVELS.has(detailLevel)) {
      return Response.json({ detail: "详细程度参数无效" }, { status: 400 });
    }
    if (!LANGUAGES.has(language)) {
      return Response.json({ detail: "输出语言参数无效" }, { status: 400 });
    }

    const form = new FormData();
    if (file instanceof File) form.set("file", file, file.name);
    else form.set("text", text);
    form.set("max_depth", String(maxDepth));
    form.set("detail_level", detailLevel);
    form.set("language", language);

    const upstream = await fetch(`${AI_API_BASE}/v1/document/mindmap`, {
      method: "POST",
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(300_000),
    });
    if (!upstream.ok) {
      return Response.json(
        { detail: await upstreamError(upstream) },
        { status: upstream.status },
      );
    }
    const payload = await upstream.json();
    return Response.json(payload, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("Mindmap proxy failed", error);
    return Response.json(
      { detail: timedOut ? "思维导图生成超时，请减少文档内容后重试" : "思维导图服务暂时不可用" },
      { status: timedOut ? 504 : 502 },
    );
  }
}
