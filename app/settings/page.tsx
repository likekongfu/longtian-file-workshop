"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconType } from "react-icons";
import {
  MdCloudQueue,
  MdDeleteOutline,
  MdHistory,
  MdInfoOutline,
  MdInsertDriveFile,
  MdKeyboardArrowDown,
  MdLogin,
  MdLogout,
  MdMailOutline,
  MdNotificationsNone,
  MdOpenInNew,
  MdPalette,
  MdPersonOutline,
  MdSecurity,
  MdStar,
  MdViewList,
  MdWorkspacePremium,
} from "react-icons/md";
import { useAuthSession } from "@/components/AuthSessionContext";
import { clearFavorites, FAVORITES_UPDATED_EVENT, readFavorites, type FavoriteEntry } from "@/lib/favorites";
import { deleteProcessingHistory, type ProcessingHistoryRecord } from "@/lib/processingHistory";
import {
  DEFAULT_USER_PREFERENCES,
  readUserPreferences,
  type UserPreferences,
  updateUserPreferences,
  USER_PREFERENCES_UPDATED_EVENT,
} from "@/lib/userPreferences";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "/api";
const SHOW_MEMBERSHIP_UI = false;
const SHOW_NOTIFICATION_SETTINGS = false;
const SHOW_LANGUAGE_SETTING = false;

type SettingNavItem = { key: "personal" | "security" | "membership" | "notifications" | "data" | "about"; label: string; icon: IconType };

const settingNav: SettingNavItem[] = [
  { key: "personal", label: "个人设置", icon: MdPersonOutline },
  { key: "security", label: "账户与安全", icon: MdSecurity },
  ...(SHOW_MEMBERSHIP_UI ? [{ key: "membership" as const, label: "会员中心", icon: MdWorkspacePremium }] : []),
  ...(SHOW_NOTIFICATION_SETTINGS ? [{ key: "notifications" as const, label: "通知设置", icon: MdNotificationsNone }] : []),
  { key: "data", label: "数据管理", icon: MdCloudQueue },
  { key: "about", label: "关于我们", icon: MdInfoOutline },
];

type SelectOption = { value: string; label: string };

function SelectControl({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: SelectOption[] }) {
  return <label className="relative block min-w-[160px]">
    <select value={value} onChange={event => onChange(event.target.value)} className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 pr-9 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-blue-950">
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <MdKeyboardArrowDown className="pointer-events-none absolute right-3 top-3 text-slate-500" />
  </label>;
}

function SettingRow({ title, description, icon: Icon, children }: { title: string; description?: string; icon?: IconType; children?: React.ReactNode }) {
  return <div className="flex min-h-[74px] flex-col justify-center gap-3 border-t border-slate-100 py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
    <div className="flex min-w-0 items-center gap-3">{Icon && <Icon className="shrink-0 text-slate-500" size={21}/>}<div><h3 className="text-sm font-semibold">{title}</h3>{description && <p className="mt-1 text-xs text-slate-500">{description}</p>}</div></div>
    {children && <div className="shrink-0 self-end sm:self-auto">{children}</div>}
  </div>;
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${checked ? "left-[22px]" : "left-0.5"}`} /></button>;
}

function LoginGuide({ onLogin, title = "登录后查看账户信息" }: { onLogin: () => void; title?: string }) {
  return <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-700"><MdPersonOutline className="mx-auto text-slate-300" size={42}/><h2 className="mt-3 font-bold">{title}</h2><p className="mt-2 text-sm text-slate-500">请点击右上角登录，使用微信小程序扫码登录。</p><button onClick={onLogin} className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><MdLogin />登录</button></div>;
}

export default function SettingsPage() {
  const authSession = useAuthSession();
  const [active, setActive] = useState<SettingNavItem["key"]>("personal");
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [historyRecords, setHistoryRecords] = useState<ProcessingHistoryRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [clearing, setClearing] = useState<"history" | "favorites" | null>(null);
  const [emailNotice, setEmailNotice] = useState(true);
  const [autoDelete, setAutoDelete] = useState(false);
  const [showExtension, setShowExtension] = useState(true);

  const user = authSession?.user || null;
  const authChecked = authSession?.authChecked || false;
  const ActiveIcon = settingNav.find(item => item.key === active)?.icon || MdPersonOutline;

  useEffect(() => {
    const syncPreferences = () => setPreferences(readUserPreferences());
    syncPreferences();
    window.addEventListener(USER_PREFERENCES_UPDATED_EVENT, syncPreferences);
    return () => window.removeEventListener(USER_PREFERENCES_UPDATED_EVENT, syncPreferences);
  }, []);

  useEffect(() => {
    const syncFavorites = () => setFavorites(readFavorites());
    syncFavorites();
    window.addEventListener(FAVORITES_UPDATED_EVENT, syncFavorites);
    return () => window.removeEventListener(FAVORITES_UPDATED_EVENT, syncFavorites);
  }, []);

  const favoritesCount = user
    ? favorites.filter(entry => historyRecords.some(record => record.id === entry.id)).length
    : 0;

  useEffect(() => {
    if (!user) {
      setHistoryRecords([]);
      setDataError("");
      return;
    }
    let mounted = true;
    setDataLoading(true);
    fetch(`${API_BASE}/auth/processing-history?limit=1000`, { credentials: "include", cache: "no-store" })
      .then(async response => {
        const payload = await response.json().catch(() => ({})) as { detail?: string; history?: ProcessingHistoryRecord[] };
        if (!response.ok) throw new Error(payload.detail || "数据统计加载失败");
        if (mounted) {
          setHistoryRecords(payload.history || []);
          setDataError("");
        }
      })
      .catch(error => { if (mounted) setDataError(error instanceof Error ? error.message : "数据统计加载失败"); })
      .finally(() => { if (mounted) setDataLoading(false); });
    return () => { mounted = false; };
  }, [user]);

  const updatePreference = <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
    const next = updateUserPreferences({ [key]: value } as Partial<UserPreferences>);
    setPreferences(next);
  };

  const clearHistory = async () => {
    if (!historyRecords.length || !window.confirm(`确认清空全部 ${historyRecords.length} 条处理历史吗？此操作无法撤销。`)) return;
    setClearing("history");
    setDataError("");
    try {
      await Promise.all(historyRecords.map(record => deleteProcessingHistory(record.id)));
      setHistoryRecords([]);
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "清空历史记录失败，请稍后重试");
    } finally {
      setClearing(null);
    }
  };

  const clearFavoriteList = () => {
    if (!favoritesCount || !window.confirm(`确认清空全部 ${favoritesCount} 条收藏吗？此操作无法撤销。`)) return;
    setClearing("favorites");
    clearFavorites();
    setFavorites([]);
    setClearing(null);
  };

  const renderPersonalSettings = () => <>
    <section className="card p-5 sm:p-6">
      <h1 className="text-xl font-bold">个人设置</h1>
      {!authChecked ? <p className="mt-5 text-sm text-slate-500">正在读取登录信息…</p> : !user ? <LoginGuide onLogin={() => authSession?.openAuth()} title="登录后查看个人资料"/> : <div className="mt-4">
        <SettingRow title="头像"><span className="grid h-12 w-12 overflow-hidden rounded-full bg-blue-100"><img src={user.avatar || "/miniprogram-avatar.png"} alt="用户头像" className="h-full w-full object-cover"/></span></SettingRow>
        <SettingRow title="用户名" description={user.nickname}/>
        {SHOW_LANGUAGE_SETTING && <SettingRow title="语言" icon={MdPalette}><SelectControl value="zh-CN" onChange={() => undefined} options={[{ value: "zh-CN", label: "简体中文" }]}/></SettingRow>}
        <SettingRow title="主题模式" icon={MdPalette}><SelectControl value={preferences.themeMode} onChange={value => updatePreference("themeMode", value as UserPreferences["themeMode"])} options={[{ value: "system", label: "跟随系统" }, { value: "light", label: "浅色模式" }, { value: "dark", label: "深色模式" }]}/></SettingRow>
      </div>}
      {!authChecked || user ? null : <div className="mt-4"><SettingRow title="主题模式" icon={MdPalette}><SelectControl value={preferences.themeMode} onChange={value => updatePreference("themeMode", value as UserPreferences["themeMode"])} options={[{ value: "system", label: "跟随系统" }, { value: "light", label: "浅色模式" }, { value: "dark", label: "深色模式" }]}/></SettingRow></div>}
    </section>
    <section className="card p-5 sm:p-6">
      <h2 className="text-lg font-bold">偏好设置</h2>
      <div className="mt-3">
        <SettingRow title="默认进入页面" description="下次打开首页时进入此页面" icon={MdViewList}><SelectControl value={preferences.defaultLandingPage} onChange={value => updatePreference("defaultLandingPage", value as UserPreferences["defaultLandingPage"])} options={[{ value: "/", label: "首页" }, { value: "/ai-tools", label: "AI 工具" }, { value: "/pdf-tools", label: "PDF 与文档" }, { value: "/media-tools", label: "媒体工具" }]}/></SettingRow>
        <SettingRow title="每页显示数量" description="历史记录和收藏夹每页显示的项目数量" icon={MdInsertDriveFile}><SelectControl value={String(preferences.pageSize)} onChange={value => updatePreference("pageSize", Number(value) as UserPreferences["pageSize"])} options={[{ value: "8", label: "8" }, { value: "12", label: "12" }, { value: "20", label: "20" }, { value: "50", label: "50" }]}/></SettingRow>
        <SettingRow title="文件预览方式" description="打开处理结果时使用的方式" icon={MdOpenInNew}><SelectControl value={preferences.filePreviewMode} onChange={value => updatePreference("filePreviewMode", value as UserPreferences["filePreviewMode"])} options={[{ value: "new-tab", label: "新标签页打开" }, { value: "current-tab", label: "当前页面打开" }, { value: "download", label: "直接下载" }]}/></SettingRow>
      </div>
    </section>
    {SHOW_NOTIFICATION_SETTINGS && <section className="card p-5 sm:p-6"><h2 className="text-lg font-bold">通知与其他设置</h2><div className="mt-3"><SettingRow title="文件处理完成后邮件通知" description="接收文件处理完成的邮件通知" icon={MdNotificationsNone}><Toggle label="邮件通知" checked={emailNotice} onChange={() => setEmailNotice(value => !value)}/></SettingRow><SettingRow title="自动删除 30 天前的文件" description="节省存储空间，自动清理过期文件" icon={MdDeleteOutline}><Toggle label="自动删除旧文件" checked={autoDelete} onChange={() => setAutoDelete(value => !value)}/></SettingRow><SettingRow title="显示文件扩展名" description="在文件列表中显示文件扩展名" icon={MdInsertDriveFile}><Toggle label="显示文件扩展名" checked={showExtension} onChange={() => setShowExtension(value => !value)}/></SettingRow></div></section>}
  </>;

  const renderSecurity = () => <section className="card p-5 sm:p-6"><h1 className="text-xl font-bold">账户与安全</h1>{!authChecked ? <p className="mt-5 text-sm text-slate-500">正在读取登录信息…</p> : !user ? <LoginGuide onLogin={() => authSession?.openAuth()}/> : <div className="mt-4"><SettingRow title="登录方式" description="微信小程序扫码登录" icon={MdSecurity}/><SettingRow title="账号信息" description={user.displayCode ? `${user.nickname} · ${user.displayCode}` : user.nickname} icon={MdPersonOutline}/><SettingRow title="退出登录" description="退出后将无法继续访问个人处理历史和收藏内容" icon={MdLogout}><button onClick={() => void authSession?.logout()} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30">退出登录</button></SettingRow></div>}</section>;

  const renderData = () => <section className="card p-5 sm:p-6"><h1 className="text-xl font-bold">数据管理</h1>{!authChecked ? <p className="mt-5 text-sm text-slate-500">正在读取数据…</p> : !user ? <LoginGuide onLogin={() => authSession?.openAuth()} title="登录后管理个人数据"/> : <div className="mt-5"><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/30"><MdHistory size={22}/></span><div><p className="text-sm font-semibold">处理历史</p><p className="mt-1 text-xs text-slate-500">{dataLoading ? "正在统计…" : `${historyRecords.length} 条记录`}</p></div></div><button disabled={dataLoading || !historyRecords.length || clearing !== null} onClick={() => void clearHistory()} className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-200 text-sm font-semibold text-red-600 disabled:cursor-not-allowed disabled:opacity-45 dark:border-red-900"><MdDeleteOutline/> {clearing === "history" ? "清空中…" : "清空历史记录"}</button></div><div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-950/30"><MdStar size={22}/></span><div><p className="text-sm font-semibold">收藏夹</p><p className="mt-1 text-xs text-slate-500">{favoritesCount} 条收藏</p></div></div><button disabled={!favoritesCount || clearing !== null} onClick={clearFavoriteList} className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-200 text-sm font-semibold text-red-600 disabled:cursor-not-allowed disabled:opacity-45 dark:border-red-900"><MdDeleteOutline/> {clearing === "favorites" ? "清空中…" : "清空收藏夹"}</button></div></div>{dataError && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/20">{dataError}</p>}</div>}</section>;

  const renderAbout = () => <section className="card p-5 sm:p-6"><h1 className="text-xl font-bold">关于我们</h1><div className="mt-4"><SettingRow title="应用名称" description="龙天文件工坊" icon={MdInfoOutline}/><SettingRow title="版本" description="1.0.0" icon={MdInfoOutline}/><SettingRow title="用户协议" description="使用本应用即代表您同意遵守相关服务规则" icon={MdInsertDriveFile}/><SettingRow title="隐私政策" description="上传文件仅用于您发起的处理任务" icon={MdSecurity}/><SettingRow title="帮助中心" description="查看功能指南和常见问题" icon={MdInfoOutline}><Link href="/help" className="text-sm font-semibold text-blue-600">前往帮助中心</Link></SettingRow><SettingRow title="联系支持" description="2256498040@qq.com" icon={MdMailOutline}><a href="mailto:2256498040@qq.com" className="text-sm font-semibold text-blue-600">发送邮件</a></SettingRow></div></section>;

  const renderContent = () => {
    if (active === "personal") return renderPersonalSettings();
    if (active === "security") return renderSecurity();
    if (active === "data") return renderData();
    if (active === "about") return renderAbout();
    return <section className="card p-5 sm:p-6"><h1 className="text-xl font-bold">{settingNav.find(item => item.key === active)?.label}</h1><div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-8 text-center dark:border-blue-900 dark:bg-blue-950/20"><ActiveIcon className="mx-auto text-blue-500" size={42}/><p className="mt-3 text-sm text-slate-500">该功能暂未开放。</p></div></section>;
  };

  return <div className="mx-auto grid max-w-[1480px] gap-5 p-4 sm:p-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:p-8">
    <aside className="card h-fit p-3 lg:sticky lg:top-20 lg:min-h-[calc(100vh-130px)]"><nav className="space-y-1">{settingNav.map(({ key, label, icon: Icon }) => <button key={key} onClick={() => setActive(key)} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${active === key ? "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300" : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"}`}><Icon size={20}/>{label}</button>)}</nav>{SHOW_MEMBERSHIP_UI && <div className="mt-6 rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4 dark:border-orange-900/60 dark:from-orange-950/30 dark:to-slate-900"><h3 className="flex items-center gap-2 font-bold"><MdWorkspacePremium className="text-orange-500"/>会员权益</h3><p className="mt-2 text-xs leading-5 text-slate-500">升级会员，享受更大文件、更快处理和更多存储空间。</p><button className="mt-3 h-10 w-full rounded-xl bg-blue-600 text-sm font-semibold text-white">查看会员方案</button></div>}</aside>
    <main className="min-w-0 space-y-5">{renderContent()}</main>
  </div>;
}
