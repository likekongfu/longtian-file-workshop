"use client";

import { MouseEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { MdCheck, MdClose, MdRefresh } from "react-icons/md";

export type AuthUser = {
  nickname: string;
  avatar?: string;
  displayCode?: string;
  provider: "wechat_miniprogram";
};

type AuthModalProps = {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onSuccessClose: () => void;
};

type QrState = "loading" | "waiting" | "scanned" | "confirmed" | "expired" | "cancelled" | "unavailable" | "auth_error";
type QrLogin = { qr_code_url: string; scene_token: string; expires_in: number; expires_at: number };
type PollResponse = { status: "waiting" | "scanned" | "confirmed" | "expired" | "cancelled"; login_ticket?: string };
type SessionResponse = { user: { nickname?: string; display_name?: string; avatar?: string; avatar_url?: string; internal_code?: string; daily_display_code?: string } };
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";

function findOpenidToken(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of ["openidToken", "openid_token"]) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  for (const nested of Object.values(record)) { const found = findOpenidToken(nested); if (found) return found; }
  return "";
}

export function AuthModal({ open, onClose, onAuthenticated, onSuccessClose }: AuthModalProps) {
  const [qrState, setQrState] = useState<QrState>("loading");
  const [qrLogin, setQrLogin] = useState<QrLogin | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [successUser, setSuccessUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState("");
  const exchangingRef = useRef(false);
  const titleId = useId();

  const requestMiniProgramCode = useCallback(async () => {
    setQrState("loading");
    setQrLogin(null);
    setSuccessUser(null);
    setAuthError("");
    exchangingRef.current = false;
    try {
      const response = await fetch(`${API_BASE}/auth/qr/create`, { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("mini-program code unavailable");
      const data = await response.json() as Omit<QrLogin, "expires_at">;
      if (!data.qr_code_url || !data.scene_token || !data.expires_in) throw new Error("invalid mini-program code response");
      setQrLogin({ ...data, expires_at: Date.now() + data.expires_in * 1000 });
      setRemainingSeconds(data.expires_in);
      setQrState("waiting");
    } catch {
      setQrState("unavailable");
    }
  }, []);

  const exchangeTicket = useCallback(async (ticket: string) => {
    try {
      const response = await fetch(`${API_BASE}/auth/qr/exchange`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login_ticket: ticket }),
      });
      if (!response.ok) {
        if ([400, 404, 409, 410].includes(response.status)) {
          setQrState("expired");
          return;
        }
        throw new Error(`登录凭证兑换失败（${response.status}）`);
      }
      const exchangePayload: unknown = await response.json().catch(() => null);
      const mediaToken = findOpenidToken(exchangePayload);
      if (mediaToken) {
        const expiresIn = exchangePayload && typeof exchangePayload === "object" && "expiresIn" in exchangePayload && typeof (exchangePayload as { expiresIn?: unknown }).expiresIn === "number" ? (exchangePayload as { expiresIn: number }).expiresIn : 7200;
        await fetch("/api/media-converter/session", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: mediaToken, expiresIn }),
        });
      }
      const meResponse = await fetch(`${API_BASE}/auth/me`, { credentials: "include", cache: "no-store" });
      if (!meResponse.ok) throw new Error(`登录状态恢复失败（${meResponse.status}）`);
      const data = await meResponse.json() as SessionResponse;
      const displayCode = data.user.daily_display_code || data.user.internal_code;
      const authenticatedUser: AuthUser = {
        nickname: data.user.nickname || data.user.display_name || (displayCode ? `用户 ${displayCode}` : "微信用户"),
        avatar: data.user.avatar || data.user.avatar_url,
        displayCode,
        provider: "wechat_miniprogram",
      };
      setSuccessUser(authenticatedUser);
      onAuthenticated(authenticatedUser);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "登录请求失败，请重新扫码");
      setQrState("auth_error");
    }
  }, [onAuthenticated]);

  useEffect(() => {
    if (!open || !successUser) return;

    const timer = window.setTimeout(() => {
      onSuccessClose();

      // 历史记录和收藏夹依赖登录 Cookie 重新请求数据。
      if (window.location.pathname === "/history" || window.location.pathname === "/favorites") {
        window.location.reload();
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [onSuccessClose, open, successUser]);

  useEffect(() => {
    if (open) requestMiniProgramCode();
  }, [open, requestMiniProgramCode]);

  useEffect(() => {
    if (!open || !qrLogin || !["waiting", "scanned"].includes(qrState)) return;
    const updateCountdown = () => setRemainingSeconds(Math.max(0, Math.ceil((qrLogin.expires_at - Date.now()) / 1000)));
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [open, qrLogin, qrState]);

  useEffect(() => {
    if (!open || !qrLogin || !["waiting", "scanned"].includes(qrState)) return;
    const poll = async () => {
      if (exchangingRef.current) return;
      if (Date.now() >= qrLogin.expires_at) { setQrState("expired"); return; }
      try {
        const response = await fetch(`${API_BASE}/auth/qr/status/${encodeURIComponent(qrLogin.scene_token)}`, { credentials: "include", cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json() as PollResponse;
        if (data.status === "confirmed" && data.login_ticket) {
          if (exchangingRef.current) return;
          exchangingRef.current = true;
          await exchangeTicket(data.login_ticket);
          return;
        }
        setQrState(data.status);
      } catch { /* transient failures retry on the next interval */ }
    };
    const interval = window.setInterval(poll, 2000);
    return () => window.clearInterval(interval);
  }, [exchangeTicket, open, qrLogin, qrState]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;

  const stopPropagation = (event: MouseEvent) => event.stopPropagation();
  const countdown = `${Math.floor(remainingSeconds / 60).toString().padStart(2, "0")}:${(remainingSeconds % 60).toString().padStart(2, "0")}`;

  return <div onClick={onClose} className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/45 backdrop-blur-[2px] sm:items-center sm:p-4" role="presentation">
    <section onClick={stopPropagation} role="dialog" aria-modal="true" aria-labelledby={titleId} className="relative flex max-h-[90vh] w-[calc(100vw-20px)] flex-col overflow-hidden rounded-t-[20px] border border-white/60 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:w-[360px] sm:max-w-[calc(100vw-32px)] sm:rounded-[20px]">
      {!successUser && <button onClick={onClose} aria-label="关闭登录弹窗" className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"><MdClose size={24} /></button>}
      <div className="overflow-y-auto overscroll-contain px-5 py-7 sm:px-8">
        <h2 id={titleId} className="text-center text-2xl font-bold">{successUser ? "登录成功" : "登录"}</h2>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          {successUser && <>
            <div className="grid h-20 w-20 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60 dark:bg-emerald-950/50 dark:ring-emerald-950/30">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-200 dark:shadow-none"><MdCheck size={34} /></span>
            </div>
            <p className="mt-7 text-sm text-slate-600 dark:text-slate-300">欢迎回来，正在进入龙天文档助手</p>
            <p className="mt-4 rounded-full bg-slate-100 px-4 py-1.5 text-sm font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-200">{successUser.nickname}</p>
            <p className="mt-5 text-xs font-medium text-emerald-600 dark:text-emerald-400">1 秒后自动关闭</p>
          </>}
          {!successUser && qrState === "loading" && <><span className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-500" /><p className="mt-4 text-sm text-slate-500">正在生成小程序码…</p></>}
          {!successUser && qrLogin && ["waiting", "scanned"].includes(qrState) && <>
            <div className="relative rounded-2xl bg-white p-3 ring-1 ring-slate-200"><img src={qrLogin.qr_code_url} alt="微信小程序登录码" className="h-44 w-44 object-contain" />{qrState === "scanned" && <span className="absolute inset-0 grid place-items-center rounded-2xl bg-white/90 px-5 text-sm font-semibold text-emerald-600">已扫码，请在小程序中确认登录</span>}</div>
            <p className="mt-4 text-sm font-semibold">请使用微信扫码</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">进入“龙天文件工坊”确认登录</p>
            <p className="mt-2 text-xs text-slate-500">首次登录将自动创建账号</p>
            <p className="mt-3 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-600 dark:bg-blue-950/40 dark:text-blue-300">剩余有效时间 {countdown}</p>
          </>}
          {!successUser && qrState === "expired" && <><p className="text-sm font-semibold">小程序码已过期</p><button onClick={requestMiniProgramCode} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white"><MdRefresh size={19} />刷新小程序码</button></>}
          {!successUser && qrState === "cancelled" && <><p className="text-sm font-semibold">本次登录已取消</p><button onClick={requestMiniProgramCode} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-5 text-sm font-semibold"><MdRefresh size={19} />重新获取小程序码</button></>}
          {!successUser && qrState === "unavailable" && <><p className="text-sm font-semibold">登录功能开发中</p><p className="mt-2 text-xs text-slate-500">真实小程序码接口接通后即可使用</p></>}
          {!successUser && qrState === "auth_error" && <><p className="text-sm font-semibold">登录未完成</p><p className="mt-2 text-xs text-red-500">{authError}</p><button onClick={requestMiniProgramCode} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white"><MdRefresh size={19} />重新获取小程序码</button></>}
        </div>
        <p className="mt-2 text-center text-[11px] leading-5 text-slate-400">登录即代表你同意<span className="text-blue-500">《用户协议》</span>和<span className="text-blue-500">《隐私政策》</span></p>
      </div>
    </section>
  </div>;
}