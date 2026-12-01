"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Copy, Mail, Trash2, UserPlus, Users } from "lucide-react";
import type { WorkspaceInviteDto, WorkspaceMemberDto } from "@unamed/shared";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectTriggerButton } from "@/components/ui/select-trigger";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient } from "@/lib/apiClient";

export function WorkspaceMembersDialog({
  open,
  onOpenChange,
  workspaceId,
  workspaceName,
  currentUserId,
  currentRole,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  workspaceName: string;
  currentUserId: string;
  currentRole: "owner" | "editor" | "viewer";
}) {
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [invites, setInvites] = useState<WorkspaceInviteDto[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!open || !workspaceId) return;
    try {
      const [detail, inv] = await Promise.all([
        apiClient.getWorkspaceDetail(workspaceId),
        apiClient.listWorkspaceInvites(workspaceId),
      ]);
      setMembers(detail.members);
      setInvites(inv.invites);
    } catch {
      // Ignore if offline or unauthenticated
    }
  }, [open, workspaceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      const res = await apiClient.createWorkspaceInvite(workspaceId, {
        email: email.trim(),
        role,
      });
      setInviteUrl(res.inviteUrl);
      setEmail("");
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-[var(--accent)]" />
            Team &amp; Invites — {workspaceName}
          </DialogTitle>
        </DialogHeader>

        {currentRole !== "viewer" && (
          <form onSubmit={handleInvite} className="mt-2 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <Input
                type="email"
                controlSize="default"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="pl-8 text-xs"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SelectTriggerButton controlSize="default" className="w-28 capitalize text-xs">
                  {role}
                </SelectTriggerButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32">
                {(["editor", "viewer"] as const).map((r) => (
                  <DropdownMenuItem key={r} onClick={() => setRole(r)} className="justify-between capitalize">
                    <span>{r}</span>
                    {role === r && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button type="submit" size="default" disabled={busy}>
              <UserPlus className="h-3.5 w-3.5" />
              Invite
            </Button>
          </form>
        )}

        {inviteUrl && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--accent)]/30 bg-[var(--bg-active-tool)] px-3 py-2 text-xs">
            <span className="truncate font-mono text-[11px]">{inviteUrl}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(inviteUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--accent)]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        )}

        <div className="mt-4 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Members ({members.length})
          </p>
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {members.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <UserAvatar name={m.name} color={m.avatarColor} size="xs" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {m.name} {m.userId === currentUserId ? "(you)" : ""}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">{m.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {currentRole === "owner" && m.role !== "owner" ? (
                    <>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs capitalize text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                          >
                            <span>{m.role}</span>
                            <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {(["editor", "viewer"] as const).map((r) => (
                            <DropdownMenuItem
                              key={r}
                              onClick={async () => {
                                await apiClient.updateMemberRole(workspaceId, m.userId, r);
                                await loadData();
                              }}
                              className="justify-between capitalize"
                            >
                              <span>{r}</span>
                              {m.role === r && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <button
                        type="button"
                        aria-label="Remove member"
                        onClick={async () => {
                          await apiClient.removeWorkspaceMember(workspaceId, m.userId);
                          await loadData();
                        }}
                        className="rounded p-1 text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] capitalize text-[var(--text-secondary)]">
                      {m.role}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {invites.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pending Invites ({invites.length})
            </p>
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded-lg border border-dashed border-[var(--border-subtle)] px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
              >
                <span className="truncate">{inv.email}</span>
                <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 capitalize">
                  {inv.role}
                </span>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
