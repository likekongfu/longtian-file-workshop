import { DOCUMENT_ID_PATTERN, documentQaConfigurationError, documentQaProxyFailure, documentQaUpstreamError, fetchDocumentQa } from "../../../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  const configurationError = documentQaConfigurationError();
  if (configurationError) return configurationError;
  const { documentId } = await params;
  if (!DOCUMENT_ID_PATTERN.test(documentId)) return Response.json({ detail: "文档编号无效" }, { status: 400 });
  try {
    const input = await request.json().catch(() => ({})) as { question?: unknown };
    const question = typeof input.question === "string" ? input.question.trim() : "";
    if (!question) return Response.json({ detail: "请输入问题" }, { status: 400 });
    if (question.length > 1000) return Response.json({ detail: "问题不能超过 1000 个字符" }, { status: 400 });
    const upstream = await fetchDocumentQa(
      `/v1/document-qa/documents/${documentId}/questions`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) },
      180_000,
    );
    if (!upstream.ok) return Response.json({ detail: await documentQaUpstreamError(upstream, "文档问答失败") }, { status: upstream.status });
    return Response.json(await upstream.json(), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return documentQaProxyFailure(error, "文档问答服务暂时不可用");
  }
}
