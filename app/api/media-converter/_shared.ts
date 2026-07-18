import { NextRequest } from "next/server";

export const MEDIA_API_BASE = (process.env.MEDIA_CONVERTER_API_BASE || process.env.API_PROXY_TARGET || "https://api.cdynb.top/parse/media-converter").replace(/\/$/, "");

export const operations = {
  "extract-audio": "/media/video/extract-audio",
  "add-text-watermark": "/media/video/add-text-watermark",
  "to-gif": "/media/video/to-gif",
} as const;

export type MediaOperation = keyof typeof operations;

export function isOperation(value: string): value is MediaOperation { return value in operations; }

export function authHeaders(request: NextRequest) {
  const headers = new Headers({ accept: "application/json" });
  const cookie = request.headers.get("cookie");
  const authorization = request.headers.get("authorization") || process.env.MEDIA_CONVERTER_AUTHORIZATION;
  if (cookie) headers.set("cookie", cookie);
  if (authorization) headers.set("authorization", authorization);
  return headers;
}

function findToken(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of ["openidToken", "openid_token"]) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  for (const nested of Object.values(record)) { const found = findToken(nested); if (found) return found; }
  return "";
}

function findExpiresIn(value: unknown): number | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.expiresIn === "number" && Number.isFinite(record.expiresIn)) return record.expiresIn;
  for (const nested of Object.values(record)) {
    const found = findExpiresIn(nested);
    if (found !== undefined) return found;
  }
  return undefined;
}

export type ResolvedOpenidToken = {
  token: string;
  source: string;
  expiresIn?: number;
};

export async function requestOpenidToken(request: NextRequest, forceRefresh = false): Promise<ResolvedOpenidToken> {
  if (!forceRefresh) {
    const configured = process.env.MEDIA_CONVERTER_OPENID_TOKEN;
    if (configured) return { token: configured, source: "environment" };
    const headerToken = request.headers.get("x-openid-token");
    if (headerToken) return { token: headerToken, source: "request-header" };
    for (const name of ["openid_token", "openidToken", "media_openid_token"]) {
      const cookieToken = request.cookies.get(name)?.value;
      if (cookieToken) return { token: cookieToken, source: `cookie:${name}` };
    }
  }
  try {
    const response = await fetch(`${MEDIA_API_BASE}/auth/token`, {
      method: "POST",
      headers: authHeaders(request),
      cache: "no-store",
    });
    if (response.ok) {
      const payload: unknown = await response.json();
      const token = findToken(payload);
      if (token) return { token, source: "auth-token", expiresIn: findExpiresIn(payload) };
    }
  } catch { /* The task route returns a precise credential error below. */ }
  return { token: "", source: "none" };
}

export function persistRefreshedOpenidToken(response: Response, resolved: ResolvedOpenidToken) {
  if (resolved.source !== "auth-token" || !resolved.token) return response;
  const maxAge = Math.min(Math.max(Math.floor(resolved.expiresIn || 3600), 60), 7200);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.headers.append(
    "set-cookie",
    `media_openid_token=${resolved.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
  );
  return response;
}

export function upstreamResponse(upstream: Response) {
  const headers = new Headers({ "cache-control": "no-store" });
  for (const name of ["content-type", "content-disposition", "content-length", "set-cookie"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
}
