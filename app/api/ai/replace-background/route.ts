import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 180;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_MODES = new Set(["color", "image", "blur"]);
const ALLOWED_FORMATS = new Set(["png", "jpg"]);
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const AI_API_BASE = (
  process.env.AI_SERVICE_API_BASE || "http://127.0.0.1:8030"
).replace(/\/$/, "");

function validateImage(file: FormDataEntryValue | null, label: string) {
  if (!(file instanceof File) || !file.size) return { detail: `${label}不能为空`, status: 400 };
  if (!ALLOWED_TYPES.has(file.type)) return { detail: `${label}仅支持 JPG、PNG、WebP 图片`, status: 415 };
  if (file.size > MAX_FILE_BYTES) return { detail: `${label}不能超过 10MB`, status: 413 };
  return null;
}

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
    const image = input.get("image");
    const mode = String(input.get("mode") || "");
    const outputFormat = String(input.get("output_format") || "png");
    const backgroundColor = String(input.get("background_color") || "#FFFFFF");
    const blurRadius = Number(input.get("blur_radius") || 20);

    const imageError = validateImage(image, "原图");
    if (imageError) return Response.json({ detail: imageError.detail }, { status: imageError.status });
    if (!ALLOWED_MODES.has(mode)) return Response.json({ detail: "背景模式无效" }, { status: 400 });
    if (!ALLOWED_FORMATS.has(outputFormat)) return Response.json({ detail: "输出格式仅支持 PNG 或 JPG" }, { status: 400 });
    if (mode === "color" && !HEX_COLOR.test(backgroundColor)) return Response.json({ detail: "背景颜色必须是 #RRGGBB 格式" }, { status: 400 });
    if (mode === "blur" && (!Number.isFinite(blurRadius) || blurRadius < 0 || blurRadius > 100)) return Response.json({ detail: "模糊半径必须在 0 到 100 之间" }, { status: 400 });

    const background = input.get("background");
    if (mode === "image") {
      const backgroundError = validateImage(background, "背景图");
      if (backgroundError) return Response.json({ detail: backgroundError.detail }, { status: backgroundError.status });
    }

    const form = new FormData();
    form.set("image", image as File, (image as File).name);
    form.set("mode", mode);
    form.set("background_color", backgroundColor);
    form.set("blur_radius", String(blurRadius));
    form.set("output_format", outputFormat);
    if (mode === "image") form.set("background", background as File, (background as File).name);

    const upstream = await fetch(`${AI_API_BASE}/v1/image/replace-background`, {
      method: "POST",
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(180_000),
    });
    if (!upstream.ok) {
      return Response.json(
        { detail: await errorDetail(upstream) || "AI 背景替换处理失败" },
        { status: upstream.status },
      );
    }

    const expectedType = outputFormat === "jpg" ? "image/jpeg" : "image/png";
    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.startsWith(expectedType)) {
      return Response.json({ detail: "AI 背景替换服务返回了无效结果" }, { status: 502 });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "content-type": expectedType,
        "content-disposition": `attachment; filename="background-replaced.${outputFormat}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("Replace background proxy failed", error);
    return Response.json(
      { detail: timedOut ? "AI 背景替换超时，请稍后重试" : "AI 背景替换服务暂时不可用" },
      { status: timedOut ? 504 : 502 },
    );
  }
}
