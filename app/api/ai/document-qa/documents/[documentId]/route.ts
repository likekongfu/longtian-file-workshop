import { DOCUMENT_ID_PATTERN, documentQaConfigurationError, documentQaProxyFailure, documentQaUpstreamError, fetchDocumentQa } from "../../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ documentId: string }> };

async function resolveDocumentId(context: Context) {
  const { documentId } = await context.params;
  return DOCUMENT_ID_PATTERN.test(documentId) ? documentId : null;
}

export async function GET(_request: Request, context: Context) {
  const configurationError = documentQaConfigurationError();
  if (configurationError) return configurationError;
  const documentId = await resolveDocumentId(context);
  if (!documentId) return Response.json({ detail: "文档编号无效" }, { status: 400 });
  try {
    const upstream = await fetchDocumentQa(`/v1/document-qa/documents/${documentId}`);
    if (!upstream.ok) return Response.json({ detail: await documentQaUpstreamError(upstream, "查询文档失败") }, { status: upstream.status });
    return Response.json(await upstream.json(), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return documentQaProxyFailure(error, "暂时无法查询文档");
  }
}

export async function DELETE(_request: Request, context: Context) {
  const configurationError = documentQaConfigurationError();
  if (configurationError) return configurationError;
  const documentId = await resolveDocumentId(context);
  if (!documentId) return Response.json({ detail: "文档编号无效" }, { status: 400 });
  try {
    const upstream = await fetchDocumentQa(`/v1/document-qa/documents/${documentId}`, { method: "DELETE" });
    if (!upstream.ok) return Response.json({ detail: await documentQaUpstreamError(upstream, "删除文档失败") }, { status: upstream.status });
    return new Response(null, { status: 204 });
  } catch (error) {
    return documentQaProxyFailure(error, "暂时无法删除文档");
  }
}
