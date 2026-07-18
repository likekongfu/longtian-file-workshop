"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { AuthModal, AuthUser } from "./AuthModal";
import { DocumentUploadProvider } from "./DocumentUploadContext";
import { Header } from "./Header";
import { AuthSessionProvider } from "./AuthSessionContext";
import { readUserPreferences, ThemeMode, updateUserPreferences, USER_PREFERENCES_UPDATED_EVENT } from "@/lib/userPreferences";

const AUTH_DISMISSED_KEY = "auth_modal_dismissed";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";

export function AppShell({children}:{children:React.ReactNode}) {
 const [open,setOpen]=useState(false);
 const [dark,setDark]=useState(false);
 const [themeMode,setThemeMode]=useState<ThemeMode>("system");
 const [authOpen,setAuthOpen]=useState(false);
 const [user,setUser]=useState<AuthUser | null>(null);
 const [authChecked,setAuthChecked]=useState(false);
 const [dismissed,setDismissed]=useState(false);
 const [userMenuOpen,setUserMenuOpen]=useState(false);
 const [logoutError,setLogoutError]=useState("");
 const userMenuRef=useRef<HTMLDivElement>(null);
 const pathname=usePathname();
 const isLoggedIn = user !== null;

 useEffect(() => {
   const syncPreferences = () => setThemeMode(readUserPreferences().themeMode);
   syncPreferences();
   window.addEventListener(USER_PREFERENCES_UPDATED_EVENT, syncPreferences);
   return () => window.removeEventListener(USER_PREFERENCES_UPDATED_EVENT, syncPreferences);
 }, []);

 useEffect(() => {
   const media = window.matchMedia("(prefers-color-scheme: dark)");
   const applyTheme = () => {
     const nextDark = themeMode === "dark" || (themeMode === "system" && media.matches);
     setDark(nextDark);
     document.documentElement.classList.toggle("dark", nextDark);
   };
   applyTheme();
   media.addEventListener("change", applyTheme);
   return () => media.removeEventListener("change", applyTheme);
 }, [themeMode]);
 useEffect(() => {
   let active = true;
   const restoreSession = async () => {
     let restoredUser: AuthUser | null = null;
     try {
       const response = await fetch(`${API_BASE}/auth/me`, { credentials: "include", cache: "no-store" });
       if (response.ok) {
         const payload = await response.json() as { user?: { nickname?: string; display_name?: string; avatar?: string; avatar_url?: string; internal_code?: string; daily_display_code?: string } };
         const profile = payload.user;
         if (profile) {
           const displayCode = profile.daily_display_code || profile.internal_code;
           restoredUser = {
             nickname: profile.nickname || profile.display_name || (displayCode ? `用户 ${displayCode}` : "微信用户"),
             avatar: profile.avatar || profile.avatar_url,
             displayCode,
             provider: "wechat_miniprogram",
           };
         }
       }
     } catch {
       // During local development an unavailable backend means logged out.
     }
     if (!active) return;
     const wasDismissed = sessionStorage.getItem(AUTH_DISMISSED_KEY) === "true";
     setUser(restoredUser);
     setAuthChecked(true);
     setDismissed(wasDismissed);
     if (!restoredUser && !wasDismissed && pathname !== "/settings") setAuthOpen(true);
   };
   restoreSession();
   return () => { active = false; };
 }, [pathname]);

 useEffect(() => {
   const closeMenu = (event: PointerEvent) => {
     if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setUserMenuOpen(false);
   };
   document.addEventListener("pointerdown", closeMenu);
   return () => document.removeEventListener("pointerdown", closeMenu);
 }, []);

 const closeAuth = useCallback(() => {
   sessionStorage.setItem(AUTH_DISMISSED_KEY, "true");
   setDismissed(true);
   setAuthOpen(false);
 }, []);

 const finishAuth = useCallback((authenticatedUser: AuthUser) => {
   sessionStorage.removeItem(AUTH_DISMISSED_KEY);
   setLogoutError("");
   setUser(authenticatedUser);
   setDismissed(false);
 }, []);

 const closeAuthAfterSuccess = useCallback(() => setAuthOpen(false), []);
 const openAuth = useCallback(() => setAuthOpen(true), []);

 const toggleDark = useCallback(() => {
   const nextMode: ThemeMode = dark ? "light" : "dark";
   setThemeMode(nextMode);
   updateUserPreferences({ themeMode: nextMode });
 }, [dark]);

 const logout = useCallback(async () => {
   setLogoutError("");
   try {
     const response = await fetch(`${API_BASE}/auth/logout`, { method: "POST", credentials: "include" });
     if (!response.ok) {
       const payload = await response.json().catch(() => ({})) as { detail?: string; message?: string; msg?: string };
       setLogoutError(payload.detail || payload.message || payload.msg || "退出登录失败，请稍后重试");
       return false;
     }
     await fetch("/api/media-converter/session", { method: "DELETE", credentials: "include" }).catch(() => undefined);
     sessionStorage.setItem(AUTH_DISMISSED_KEY, "true");
     setDismissed(true);
     setAuthOpen(false);
     setUser(null);
     setUserMenuOpen(false);
     if (window.location.pathname === "/history" || window.location.pathname === "/favorites") {
       window.location.reload();
     }
     return true;
   } catch {
     setLogoutError("退出登录失败，请检查网络后重试");
     return false;
   }
 }, []);

 const interactionLocked = authChecked && !isLoggedIn && !authOpen && pathname !== "/settings";
 const authSession = useMemo(() => ({ user, authChecked, openAuth, logout }), [authChecked, logout, openAuth, user]);

 return <AuthSessionProvider value={authSession}>
   <Sidebar open={open} close={()=>setOpen(false)}/>
   <div className="min-h-screen lg:pl-[260px]">
     <Header dark={dark} onToggleDark={toggleDark} onOpenSidebar={()=>setOpen(true)} onOpenAuth={openAuth} user={user} userMenuOpen={userMenuOpen} onToggleUserMenu={()=>setUserMenuOpen(value=>!value)} onLogout={logout} userMenuRef={userMenuRef}/>
     <main inert={interactionLocked ? true : undefined}><DocumentUploadProvider>{children}</DocumentUploadProvider></main>
   </div>
   {logoutError && <div role="alert" className="fixed right-4 top-20 z-[60] max-w-sm rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 shadow-lg dark:border-red-900 dark:bg-red-950/90 dark:text-red-300">{logoutError}</div>}
   {interactionLocked && <div aria-label="登录后才能操作" className="fixed bottom-0 left-0 right-0 top-16 z-20 cursor-not-allowed bg-transparent lg:left-[260px]" />}
   <AuthModal open={authOpen} onClose={closeAuth} onAuthenticated={finishAuth} onSuccessClose={closeAuthAfterSuccess}/>
 </AuthSessionProvider>;
}
