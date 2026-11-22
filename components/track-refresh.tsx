"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function TrackRefresh() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 20000);
    return () => window.clearInterval(timer);
  }, [router]);

  return null;
}
