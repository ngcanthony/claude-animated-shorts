"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-render the current server page periodically (used while any reel is in progress). */
export default function AutoRefresh({ everyMs }: { everyMs: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(t);
  }, [router, everyMs]);
  return null;
}
