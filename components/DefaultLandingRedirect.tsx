"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { readUserPreferences } from "@/lib/userPreferences";

export function DefaultLandingRedirect() {
  const router = useRouter();

  useEffect(() => {
    const target = readUserPreferences().defaultLandingPage;
    if (target !== "/") router.replace(target);
  }, [router]);

  return null;
}
