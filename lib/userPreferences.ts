export type ThemeMode = "system" | "light" | "dark";
export type DefaultLandingPage = "/" | "/ai-tools" | "/pdf-tools" | "/media-tools";
export type FilePreviewMode = "new-tab" | "current-tab" | "download";

export type UserPreferences = {
  themeMode: ThemeMode;
  defaultLandingPage: DefaultLandingPage;
  pageSize: 8 | 12 | 20 | 50;
  filePreviewMode: FilePreviewMode;
};

export const USER_PREFERENCES_STORAGE_KEY = "longtian_user_preferences";
export const USER_PREFERENCES_UPDATED_EVENT = "longtian-user-preferences-updated";

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  themeMode: "system",
  defaultLandingPage: "/",
  pageSize: 20,
  filePreviewMode: "new-tab",
};

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "system" || value === "light" || value === "dark";
}

function isLandingPage(value: unknown): value is DefaultLandingPage {
  return value === "/" || value === "/ai-tools" || value === "/pdf-tools" || value === "/media-tools";
}

function isPageSize(value: unknown): value is UserPreferences["pageSize"] {
  return value === 8 || value === 12 || value === 20 || value === 50;
}

function isPreviewMode(value: unknown): value is FilePreviewMode {
  return value === "new-tab" || value === "current-tab" || value === "download";
}

export function readUserPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_USER_PREFERENCES;
  try {
    const stored = JSON.parse(localStorage.getItem(USER_PREFERENCES_STORAGE_KEY) || "{}") as Partial<UserPreferences>;
    return {
      themeMode: isThemeMode(stored.themeMode) ? stored.themeMode : DEFAULT_USER_PREFERENCES.themeMode,
      defaultLandingPage: isLandingPage(stored.defaultLandingPage) ? stored.defaultLandingPage : DEFAULT_USER_PREFERENCES.defaultLandingPage,
      pageSize: isPageSize(stored.pageSize) ? stored.pageSize : DEFAULT_USER_PREFERENCES.pageSize,
      filePreviewMode: isPreviewMode(stored.filePreviewMode) ? stored.filePreviewMode : DEFAULT_USER_PREFERENCES.filePreviewMode,
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function updateUserPreferences(update: Partial<UserPreferences>) {
  if (typeof window === "undefined") return DEFAULT_USER_PREFERENCES;
  const next = { ...readUserPreferences(), ...update };
  localStorage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(USER_PREFERENCES_UPDATED_EVENT));
  return next;
}
