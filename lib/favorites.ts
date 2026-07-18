export const FAVORITES_STORAGE_KEY = "longtian_processing_favorites";
export const FAVORITES_UPDATED_EVENT = "processing-favorites-updated";

export type FavoriteEntry = {
  id: string;
  favoritedAt: number;
};

export function readFavorites(): FavoriteEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is FavoriteEntry =>
      !!item && typeof item === "object" &&
      typeof (item as FavoriteEntry).id === "string" &&
      typeof (item as FavoriteEntry).favoritedAt === "number");
  } catch {
    return [];
  }
}

export function toggleFavorite(id: string) {
  const current = readFavorites();
  const exists = current.some(item => item.id === id);
  const next = exists
    ? current.filter(item => item.id !== id)
    : [{ id, favoritedAt: Math.floor(Date.now() / 1000) }, ...current];
  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(FAVORITES_UPDATED_EVENT));
  return next;
}

export function clearFavorites() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(FAVORITES_STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(FAVORITES_UPDATED_EVENT));
}
