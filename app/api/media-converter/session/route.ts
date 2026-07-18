import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "media_openid_token";

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null) as { token?: string; expiresIn?: number } | null;
  const token = payload?.token?.trim();
  if (!token || token.length < 20 || token.length > 4096) return Response.json({ message: "无效的媒体认证凭证" }, { status: 400 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.min(Math.max(payload?.expiresIn || 7200, 60), 7200),
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  return response;
}
