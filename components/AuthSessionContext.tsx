"use client";

import { createContext, useContext } from "react";
import type { AuthUser } from "./AuthModal";

export type AuthSession = {
  user: AuthUser | null;
  authChecked: boolean;
  openAuth: () => void;
  logout: () => Promise<boolean>;
};

const AuthSessionContext = createContext<AuthSession | null>(null);

export const AuthSessionProvider = AuthSessionContext.Provider;

export function useAuthSession() {
  return useContext(AuthSessionContext);
}
