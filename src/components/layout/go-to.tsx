"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageLoading } from "./page";

/**
 * Leads to another screen. Use it in place of redirect() inside a page: once the loading screen has been sent,
 * redirect() of Next.js 16.1 ends in React error 310.
 */
export function GoTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => router.replace(href), [router, href]);
  return <PageLoading />;
}
