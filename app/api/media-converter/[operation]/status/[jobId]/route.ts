import { NextRequest } from "next/server";
import { MEDIA_API_BASE, authHeaders, isOperation, operations, upstreamResponse } from "../../../_shared";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ operation: string; jobId: string }> }) {
  const { operation, jobId } = await params;
  if (!isOperation(operation)) return Response.json({ message: "不支持的媒体处理操作" }, { status: 404 });
  if (!jobId || jobId.includes("/") || jobId.includes("\\")) return Response.json({ message: "无效的任务编号" }, { status: 400 });
  try {
    const upstream = await fetch(`${MEDIA_API_BASE}${operations[operation]}/status/${encodeURIComponent(jobId)}`, { headers: authHeaders(request), cache: "no-store" });
    return upstreamResponse(upstream);
  } catch (error) {
    console.error(`Media converter status failed (${operation})`, error);
    return Response.json({ message: "查询任务状态失败" }, { status: 502 });
  }
}
