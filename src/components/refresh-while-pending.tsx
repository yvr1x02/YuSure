"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { markWaiting } from "@/components/dot-field";

const EVERY_MS = 3000;

/**
 * Reloads the report from the server every 3 seconds until PageSpeed's results arrive (the server
 * stops rendering this) or until `until`, after which the server shows them as interrupted (ADR-0003).
 */
export function RefreshWhilePending({ until }: { until: string }) {
  const router = useRouter();
  useEffect(() => {
    markWaiting();
    const end = new Date(until).getTime();
    const timer = setInterval(() => {
      router.refresh();
      if (Date.now() >= end) clearInterval(timer);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [router, until]);
  return null;
}
