import { NextRequest } from "next/server";

const API_BASE = (process.env.DOCUMENT_CONVERTER_API_BASE || "https://api.cdynb.top/parse/document-converter-word2pdf").replace(/\/$/, "");

const operations: Record<string, string> = {
  "word-to-pdf": "/document/word-to-pdf",
  "pdf-to-word": "/document/pdf-to-word",
  "pdf-to-images": "/document/pdf-to-images",
  "pdf-compress": "/document/pdf-compress",
  "pdf-encrypt": "/document/pdf-encrypt",
};

function upstreamHeaders() {
  const headers = new Headers();
  const authorization = process.env.DOCUMENT_CONVERTER_AUTHORIZATION;
  if (authorization) headers.set("authorization", authorization);
  return headers;
}

function responseHeaders(upstream: Response) {
  const headers = new Headers();
  for (const name of ["content-type", "content-disposition", "content-length"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("cache-control", "no-store");
  return headers;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ operation: string }> }) {
  const { operation } = await params;
  const endpoint = operations[operation];
  if (!endpoint) return Response.json({ detail: "不支持的文档处理操作" }, { status: 404 });

  try {
    const input = await request.formData();
    const file = input.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return Response.json({ detail: "请选择需要处理的文件" }, { status: 400 });
    }

    const formData = new FormData();
    for (const [key, value] of input.entries()) formData.append(key, value);

    const upstream = await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: upstreamHeaders(),
      body: formData,
      cache: "no-store",
    });

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders(upstream),
    });
  } catch (error) {
    console.error(`Document converter request failed (${operation})`, error);
    return Response.json({ detail: "文档转换服务暂时不可用，请稍后重试" }, { status: 502 });
  }
}
