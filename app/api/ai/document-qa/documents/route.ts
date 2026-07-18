import { documentQaConfigurationError, documentQaProxyFailure, documentQaUpstreamError, fetchDocumentQa } from "../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "txt"]);

export async function POST(request: Request) {
  const configurationError = documentQaConfigurationError();
  if (configurationError) return configurationError;
  try {
    const input = await request.formData();
    const file = input.get("file");
    if (!(file instanceof File)) return Response.json({ detail: "请选择需要问答的文档" }, { status: 400 });
    if (!file.size) return Response.json({ detail: "文档不能为空" }, { status: 400 });
    if (file.size > MAX_FILE_BYTES) return Response.json({ detail: "文档不能超过 20MB" }, { status: 413 });
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return Response.json({ detail: "仅支持 PDF、Word（DOCX）和 TXT 文档" }, { status: 415 });
    }
    const form = new FormData();
    form.set("file", file, file.name);
    const upstream = await fetchDocumentQa("/v1/document-qa/documents", { method: "POST", body: form }, 300_000);
    if (!upstream.ok) {
      return Response.json({ detail: await documentQaUpstreamError(upstream, "文档解析失败") }, { status: upstream.status });
    }
    return Response.json(await upstream.json(), { status: 201, headers: { "cache-control": "no-store" } });
  } catch (error) {
    return documentQaProxyFailure(error, "文档问答服务暂时不可用");
  }
}
