import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 180;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AI_API_BASE = (
  process.env.AI_SERVICE_API_BASE || "http://127.0.0.1:8030"
).replace(/\/$/, "");

async function errorDetail(response: Response) {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => ({})) as { detail?: unknown };
    if (typeof payload.detail === "string") return payload.detail;
  }
  return (await response.text().catch(() => "")).slice(0, 300);
}

export async function POST(request: NextRequest) {
  try {
    const input = await request.formData();
    const file = input.get("file");
    if (!(file instanceof File) || !file.size) {
      return Response.json({ detail: "请选择需要抠图的图片" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return Response.json({ detail: "仅支持 JPG、PNG、WebP 图片" }, { status: 415 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return Response.json({ detail: "图片不能超过 10MB" }, { status: 413 });
    }

    const form = new FormData();
    form.set("file", file, file.name);
    const upstream = await fetch(`${AI_API_BASE}/v1/image/remove-background`, {
      method: "POST",
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(180_000),
    });
    if (!upstream.ok) {
      return Response.json(
        { detail: await errorDetail(upstream) || "AI 抠图服务处理失败" },
        { status: upstream.status },
      );
    }
    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.startsWith("image/png")) {
      return Response.json({ detail: "AI 抠图服务返回了无效结果" }, { status: 502 });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "content-type": "image/png",
        "content-disposition": `attachment; filename="background-removed.png"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("Remove background proxy failed", error);
    return Response.json(
      { detail: timedOut ? "AI 抠图处理超时，请稍后重试" : "AI 抠图服务暂时不可用" },
      { status: timedOut ? 504 : 502 },
    );
  }
}
