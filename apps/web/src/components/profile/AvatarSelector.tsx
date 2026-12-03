"use client";

import React, { useEffect, useState } from "react";
import {
  AVATAR_CATALOG,
  FEMALE_AVATARS,
  MALE_AVATARS,
  type AvatarGender,
} from "@unamed/shared";
import { cn } from "@/lib/utils";

interface AvatarSelectorProps {
  selectedAvatarId: string;
  onSelect: (avatarId: string) => void;
  size?: "sm" | "md";
}

/**
 * Clean gender-filtered circular avatar picker using the 10 monochrome-yellow 3D busts.
 */
export function AvatarSelector({
  selectedAvatarId,
  onSelect,
  size = "md",
}: AvatarSelectorProps) {
  const initialGender: AvatarGender =
    AVATAR_CATALOG.find((a) => a.id === selectedAvatarId)?.gender ?? "male";
  const [gender, setGender] = useState<AvatarGender>(initialGender);

  useEffect(() => {
    const match = AVATAR_CATALOG.find((a) => a.id === selectedAvatarId);
    if (match && match.gender !== gender) {
      setGender(match.gender);
    }
  }, [selectedAvatarId, gender]);

  const options = gender === "male" ? MALE_AVATARS : FEMALE_AVATARS;
  const circleSize = size === "sm" ? "h-12 w-12" : "h-14 w-14";

  const handleGenderChange = (nextGender: AvatarGender) => {
    setGender(nextGender);
    const group = nextGender === "male" ? MALE_AVATARS : FEMALE_AVATARS;
    if (!group.some((a) => a.id === selectedAvatarId) && group[0]) {
      onSelect(group[0].id);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[var(--text-secondary)]">Avatar</label>
        <div
          role="tablist"
          aria-label="Avatar style"
          className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5"
        >
          {(["male", "female"] as const).map((g) => {
            const active = gender === g;
            return (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`avatar-gender-${g}`}
                onClick={() => handleGenderChange(g)}
                className={cn(
                  "t-interactive rounded-md px-2.5 py-1 text-xs font-medium capitalize",
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                )}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {options.map((preset) => {
          const active = selectedAvatarId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelect(preset.id)}
              title={preset.label}
              aria-label={preset.label}
              aria-pressed={active}
              data-testid={`avatar-pick-${preset.id}`}
              className={cn(
                "t-interactive relative shrink-0 overflow-hidden rounded-full bg-[var(--bg-muted)] transition-transform hover:scale-105",
                circleSize,
                active
                  ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                  : "ring-1 ring-[var(--border-subtle)] hover:ring-[var(--border-strong)]",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preset.url}
                alt={preset.label}
                className="h-full w-full translate-y-[8%] scale-[1.1] object-cover object-bottom"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
