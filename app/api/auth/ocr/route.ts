import http from "node:http";
import https from "node:https";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 900;

const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000;
const OCR_PROXY_TIMEOUT_MS = positiveInteger(
  process.env.OCR_PROXY_TIMEOUT_MS,
  DEFAULT_TIMEOUT_MS,
);
type OcrProvider = "parse-video" | "longtian";

const PARSE_VIDEO_OCR_API_BASE = (
  process.env.OCR_API_BASE ||
  process.env.MEDIA_CONVERTER_INTERNAL_BASE ||
  process.env.MEDIA_CONVERTER_API_BASE ||
  process.env.API_PROXY_TARGET ||
  "https://api.cdynb.top/parse/media-converter"
).replace(/\/$/, "");
const LONGTIAN_OCR_API_BASE = (
  process.env.LONGTIAN_OCR_API_BASE || "http://127.0.0.1:8030"
).replace(/\/$/, "");
const DEFAULT_OCR_PROVIDER: OcrProvider =
  process.env.OCR_PROVIDER === "longtian" ? "longtian" : "parse-video";
const ALLOW_PROVIDER_OVERRIDE =
  process.env.OCR_ALLOW_PROVIDER_OVERRIDE?.toLowerCase() === "true";

const httpAgent = new http.Agent({ keepAlive: true });
const httpsAgent = new https.Agent({ keepAlive: true });

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function copyRequestHeaders(
  request: NextRequest,
  extraHeaders: http.OutgoingHttpHeaders = {},
) {
  const headers: http.OutgoingHttpHeaders = {};
  for (const name of [
    "accept",
    "authorization",
    "content-length",
    "content-type",
    "cookie",
    "user-agent",
    "x-openid-token",
  ]) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  return { ...headers, ...extraHeaders };
}

function resolveProvider(request: NextRequest): OcrProvider | null {
  const requested = request.nextUrl.searchParams.get("provider")?.trim();
  if (!requested) return DEFAULT_OCR_PROVIDER;
  if (requested !== "parse-video" && requested !== "longtian") return null;
  return ALLOW_PROVIDER_OVERRIDE ? requested : DEFAULT_OCR_PROVIDER;
}

function copyResponseHeaders(upstream: http.IncomingMessage) {
  const headers = new Headers({ "cache-control": "no-store" });
  for (const name of [
    "content-type",
    "content-disposition",
    "content-length",
    "set-cookie",
  ]) {
    const value = upstream.headers[name];
    if (Array.isArray(value)) {
      for (const item of value) headers.append(name, item);
    } else if (value !== undefined) {
      headers.set(name, String(value));
    }
  }
  return headers;
}

function proxyOcr(
  request: NextRequest,
  method: "GET" | "POST",
  baseUrl: string,
  endpoint: string,
  extraHeaders: http.OutgoingHttpHeaders = {},
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const target = new URL(`${baseUrl}${endpoint}`);
    const transport = target.protocol === "https:" ? https : http;
    const agent = target.protocol === "https:" ? httpsAgent : httpAgent;

    const upstreamRequest = transport.request(
      target,
      {
        method,
        headers: copyRequestHeaders(request, extraHeaders),
        agent,
      },
      (upstreamResponse) => {
        resolve(
          new Response(
            Readable.toWeb(upstreamResponse) as ReadableStream<Uint8Array>,
            {
              status: upstreamResponse.statusCode || 502,
              statusText: upstreamResponse.statusMessage,
              headers: copyResponseHeaders(upstreamResponse),
            },
          ),
        );
      },
    );

    upstreamRequest.setTimeout(OCR_PROXY_TIMEOUT_MS, () => {
      upstreamRequest.destroy(
        Object.assign(new Error("OCR upstream timed out"), {
          code: "OCR_PROXY_TIMEOUT",
        }),
      );
    });
    upstreamRequest.once("error", reject);

    if (request.signal.aborted) {
      upstreamRequest.destroy(new Error("OCR client disconnected"));
      return;
    }
    request.signal.addEventListener(
      "abort",
      () => upstreamRequest.destroy(new Error("OCR client disconnected")),
      { once: true },
    );

    if (method === "GET" || !request.body) {
      upstreamRequest.end();
      return;
    }

    const input = Readable.fromWeb(
      request.body as unknown as import("node:stream/web").ReadableStream,
    );
    input.once("error", (error) => upstreamRequest.destroy(error));
    input.pipe(upstreamRequest);
  });
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    return Response.json(
      { detail: "OCR 请求必须使用 multipart/form-data 上传文件" },
      { status: 415 },
    );
  }

  const provider = resolveProvider(request);
  if (!provider) {
    return Response.json({ detail: "不支持的 OCR 服务类型" }, { status: 400 });
  }

  const isLongtian = provider === "longtian";
  const serviceToken = process.env.LONGTIAN_OCR_SERVICE_TOKEN?.trim();
  if (isLongtian && !serviceToken) {
    return Response.json(
      { detail: "本地 OCR 服务尚未配置内部访问密钥" },
      { status: 503 },
    );
  }
  const targetBase = isLongtian
    ? LONGTIAN_OCR_API_BASE
    : PARSE_VIDEO_OCR_API_BASE;

  try {
    return await proxyOcr(
      request,
      "POST",
      targetBase,
      isLongtian ? "/v1/ocr/recognize" : "/auth/ocr",
      isLongtian ? { "x-service-token": serviceToken } : {},
    );
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
    console.error("OCR proxy request failed", {
      code,
      message: error instanceof Error ? error.message : String(error),
      provider,
      target: targetBase,
    });

    if (code === "OCR_PROXY_TIMEOUT") {
      return Response.json(
        { detail: "OCR 处理超时，请减少 PDF 页数或稍后重试" },
        { status: 504 },
      );
    }
    return Response.json(
      { detail: "OCR 服务连接被中断，请稍后重试" },
      { status: 502 },
    );
  }
}

export async function GET(request: NextRequest) {
  const provider = resolveProvider(request);
  if (!provider) {
    return Response.json({ detail: "不支持的 OCR 服务类型" }, { status: 400 });
  }
  if (provider === "longtian") {
    return Response.json(
      { detail: "本地 OCR 为同步接口，无需查询任务状态" },
      { status: 400 },
    );
  }
  const jobId = request.nextUrl.searchParams.get("job_id")?.trim() || "";
  if (!/^[a-f0-9]{32}$/i.test(jobId)) {
    return Response.json({ detail: "OCR 任务编号无效" }, { status: 400 });
  }
  try {
    return await proxyOcr(
      request,
      "GET",
      PARSE_VIDEO_OCR_API_BASE,
      `/auth/ocr/status/${encodeURIComponent(jobId)}`,
    );
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
    console.error("OCR status proxy failed", {
      code,
      message: error instanceof Error ? error.message : String(error),
      provider,
      target: PARSE_VIDEO_OCR_API_BASE,
      jobId,
    });
    return Response.json(
      { detail: "无法查询 OCR 任务状态，请稍后重试" },
      { status: code === "OCR_PROXY_TIMEOUT" ? 504 : 502 },
    );
  }
}
