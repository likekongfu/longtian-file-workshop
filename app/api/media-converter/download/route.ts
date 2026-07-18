import { NextRequest } from "next/server";
import { MEDIA_API_BASE, authHeaders, upstreamResponse } from "../_shared";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const filename = request.nextUrl.searchParams.get("filename")?.trim();
  const downloadName = request.nextUrl.searchParams.get("name")?.trim();
  if (!filename || filename.includes("/") || filename.includes("\\")) return Response.json({ message: "无效的下载文件名" }, { status: 400 });
  try {
    const upstream = await fetch(`${MEDIA_API_BASE}/files/${encodeURIComponent(filename)}`, { headers: authHeaders(request), cache: "no-store" });
    const response = upstreamResponse(upstream);
    if (downloadName && !downloadName.includes("/") && !downloadName.includes("\\")) response.headers.set("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`);
    return response;
  } catch (error) {
    console.error("Media converter download failed", error);
    return Response.json({ message: "下载文件失败" }, { status: 502 });
  }
}
