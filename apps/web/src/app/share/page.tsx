"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BoardWorkspaceEditor } from "@/components/canvas/BoardWorkspaceEditor";

function SharePageContent() {
  const params = useSearchParams();
  const token = params.get("token");

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-6">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
          Missing share token in URL.
        </div>
      </main>
    );
  }

  return <BoardWorkspaceEditor boardId="pending" shareToken={token} />;
}

export default function SharePage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-[var(--bg-canvas)]" />}>
      <SharePageContent />
    </Suspense>
  );
}
