import { NextRequest } from "next/server";
import { MEDIA_API_BASE, authHeaders, isOperation, operations, persistRefreshedOpenidToken, requestOpenidToken, upstreamResponse } from "../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: Promise<{ operation: string }> }) {
  const { operation } = await params;
  if (!isOperation(operation)) return Response.json({ message: "不支持的媒体处理操作" }, { status: 404 });
  try {
    const input = await request.formData();
    const file = input.get("file");
    if (!(file instanceof File) || !file.size) return Response.json({ message: "请选择需要处理的视频" }, { status: 400 });
    const form = new FormData();
    for (const [key, value] of input.entries()) form.append(key, value);
    let resolvedToken = await requestOpenidToken(request);
    if (resolvedToken.token) form.set("openid_token", resolvedToken.token);
    if (!form.get("openid_token")) {
      return Response.json({
        success: false,
        code: "MISSING_OPENID_TOKEN",
        message: "当前登录会话已失效，请重新扫码登录",
      }, { status: 401 });
    }
    let upstream = await fetch(`${MEDIA_API_BASE}${operations[operation]}`, { method: "POST", headers: authHeaders(request), body: form, cache: "no-store" });
    if (upstream.status === 401) {
      const refreshedToken = await requestOpenidToken(request, true);
      if (refreshedToken.token) {
        await upstream.body?.cancel();
        resolvedToken = refreshedToken;
        form.set("openid_token", refreshedToken.token);
        upstream = await fetch(`${MEDIA_API_BASE}${operations[operation]}`, { method: "POST", headers: authHeaders(request), body: form, cache: "no-store" });
      }
    }
    return persistRefreshedOpenidToken(upstreamResponse(upstream), resolvedToken);
  } catch (error) {
    console.error(`Media converter create failed (${operation})`, error);
    return Response.json({ message: "媒体处理服务暂时不可用，请稍后重试" }, { status: 502 });
  }
}
