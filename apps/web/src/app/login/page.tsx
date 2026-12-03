"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LoginRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/board?id=sandbox");
  }, [router]);

  return <div className="min-h-screen bg-[var(--bg-canvas)]" />;
}
