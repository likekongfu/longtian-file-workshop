const DOCUMENT_QA_API_BASE = (
  process.env.LONGTIAN_DOCUMENT_QA_API_BASE ||
  process.env.LONGTIAN_OCR_API_BASE ||
  process.env.AI_SERVICE_API_BASE ||
  "http://127.0.0.1:8030"
).replace(/\/$/, "");

const DOCUMENT_QA_SERVICE_TOKEN =
  process.env.LONGTIAN_DOCUMENT_QA_SERVICE_TOKEN ||
  process.env.LONGTIAN_OCR_SERVICE_TOKEN ||
  "";

export const DOCUMENT_ID_PATTERN = /^[a-f0-9]{32}$/;

export function documentQaConfigurationError() {
  if (DOCUMENT_QA_SERVICE_TOKEN) return null;
  return Response.json({ detail: "文档问答服务鉴权未配置" }, { status: 503 });
}

export async function fetchDocumentQa(path: string, init: RequestInit = {}, timeoutMs = 180_000) {
  return fetch(`${DOCUMENT_QA_API_BASE}${path}`, {
    ...init,
    headers: { ...init.headers, "X-Service-Token": DOCUMENT_QA_SERVICE_TOKEN },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function documentQaUpstreamError(response: Response, fallback: string) {
  const payload = await response.json().catch(() => ({})) as { detail?: unknown };
  return typeof payload.detail === "string" ? payload.detail : fallback;
}

export function documentQaProxyFailure(error: unknown, fallback: string) {
  const timedOut = error instanceof Error && error.name === "TimeoutError";
  console.error("Document QA proxy failed", error);
  return Response.json(
    { detail: timedOut ? "文档问答服务响应超时" : fallback },
    { status: timedOut ? 504 : 502 },
  );
}
