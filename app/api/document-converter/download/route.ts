import { NextRequest } from "next/server";

const API_BASE = (process.env.DOCUMENT_CONVERTER_API_BASE || "https://api.cdynb.top/parse/document-converter-word2pdf").replace(/\/$/, "");

export async function GET(request: NextRequest) {
  const filename = request.nextUrl.searchParams.get("filename")?.trim();
  const downloadName = request.nextUrl.searchParams.get("name")?.trim();
  if (!filename || filename.includes("/") || filename.includes("\\")) {
    return Response.json({ detail: "无效的下载文件名" }, { status: 400 });
  }

  try {
    const headers = new Headers();
    const authorization = process.env.DOCUMENT_CONVERTER_AUTHORIZATION;
    if (authorization) headers.set("authorization", authorization);
    const upstream = await fetch(`${API_BASE}/files/${encodeURIComponent(filename)}`, { headers, cache: "no-store" });
    const responseHeaders = new Headers();
    for (const name of ["content-type", "content-disposition", "content-length"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (downloadName && !downloadName.includes("/") && !downloadName.includes("\\")) {
      responseHeaders.set("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`);
    }
    responseHeaders.set("cache-control", "no-store");
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
  } catch (error) {
    console.error("Document converter download failed", error);
    return Response.json({ detail: "文件下载失败，请重新处理" }, { status: 502 });
  }
}
