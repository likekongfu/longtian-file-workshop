import { NextRequest } from "next/server";
import {
  fetchInpaint,
  inpaintConfigurationError,
  proxyFailure,
  upstreamError,
} from "../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_OUTPUT_FORMATS = new Set(["png", "jpg"]);

function validateFile(
  value: FormDataEntryValue | null,
  label: string,
  allowedTypes: Set<string>,
) {
  if (!(value instanceof File) || !value.size) return { status: 400, detail: `${label}不能为空` };
  if (!allowedTypes.has(value.type)) return { status: 415, detail: `${label}格式不受支持` };
  if (value.size > MAX_FILE_BYTES) return { status: 413, detail: `${label}不能超过 10MB` };
  return null;
}

export async function POST(request: NextRequest) {
  const configurationError = inpaintConfigurationError();
  if (configurationError) return configurationError;
  try {
    const input = await request.formData();
    const image = input.get("image");
    const mask = input.get("mask");
    const outputFormat = String(input.get("output_format") || "png").toLowerCase();
    const imageError = validateFile(image, "原图", ALLOWED_IMAGE_TYPES);
    if (imageError) return Response.json({ detail: imageError.detail }, { status: imageError.status });
    const maskError = validateFile(mask, "消除区域", new Set(["image/png"]));
    if (maskError) return Response.json({ detail: maskError.detail }, { status: maskError.status });
    if (!ALLOWED_OUTPUT_FORMATS.has(outputFormat)) {
      return Response.json({ detail: "输出格式仅支持 PNG 或 JPG" }, { status: 400 });
    }

    const form = new FormData();
    form.set("image", image as File, (image as File).name);
    form.set("mask", mask as File, "mask.png");
    form.set("output_format", outputFormat);
    const upstream = await fetchInpaint(
      "/v1/object-removal/tasks",
      { method: "POST", body: form },
      60_000,
    );
    if (!upstream.ok) {
      return Response.json(
        { detail: await upstreamError(upstream, "创建快速消除任务失败") },
        { status: upstream.status },
      );
    }
    return Response.json(await upstream.json(), { status: 202 });
  } catch (error) {
    return proxyFailure(error, "快速消除服务暂时不可用");
  }
}
