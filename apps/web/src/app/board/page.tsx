"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BoardWorkspaceEditor } from "@/components/canvas/BoardWorkspaceEditor";

function BoardPageContent() {
  const params = useSearchParams();
  const boardId = params.get("id") ?? params.get("room") ?? "board-welcome";
  const modeParam = params.get("mode");
  const mode = modeParam === "view" ? "view" : modeParam === "edit" ? "edit" : null;
  const templateId = params.get("template");
  return <BoardWorkspaceEditor boardId={boardId} initialMode={mode} templateId={templateId} />;
}

export default function BoardPage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-[var(--bg-canvas)]" />}>
      <BoardPageContent />
    </Suspense>
  );
}
