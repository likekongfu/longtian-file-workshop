const INPAINT_API_BASE = (
  process.env.LONGTIAN_INPAINT_API_BASE ||
  process.env.LONGTIAN_OCR_API_BASE ||
  process.env.AI_SERVICE_API_BASE ||
  "http://127.0.0.1:8030"
).replace(/\/$/, "");

const INPAINT_SERVICE_TOKEN =
  process.env.LONGTIAN_INPAINT_SERVICE_TOKEN ||
  process.env.LONGTIAN_OCR_SERVICE_TOKEN ||
  "";

export const TASK_ID_PATTERN = /^[a-f0-9]{32}$/;

export function inpaintConfigurationError() {
  if (INPAINT_SERVICE_TOKEN) return null;
  return Response.json(
    { detail: "AI 高清修复服务鉴权未配置" },
    { status: 503 },
  );
}

export async function fetchInpaint(
  path: string,
  init: RequestInit = {},
  timeoutMs = 30_000,
) {
  return fetch(`${INPAINT_API_BASE}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      "X-Service-Token": INPAINT_SERVICE_TOKEN,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function upstreamError(response: Response, fallback: string) {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => ({})) as { detail?: unknown };
    if (typeof payload.detail === "string") return payload.detail;
  }
  const message = (await response.text().catch(() => "")).slice(0, 300);
  return message || fallback;
}

export function proxyFailure(error: unknown, fallback: string) {
  const timedOut = error instanceof Error && error.name === "TimeoutError";
  console.error("Inpaint proxy failed", error);
  return Response.json(
    { detail: timedOut ? "AI 高清修复服务响应超时" : fallback },
    { status: timedOut ? 504 : 502 },
  );
}
