"use client";

import * as React from "react";
import {
  Tabs as TabsPrimitive,
  TabsContent as AnimateTabsContent,
  TabsList as AnimateTabsList,
  TabsTrigger as AnimateTabsTrigger,
  type TabsContentProps,
  type TabsListProps,
  type TabsTriggerProps,
} from "@animate-ui/react/primitives/radix-ui/tabs";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

function TabsList({ className, ...props }: TabsListProps) {
  return (
    <AnimateTabsList
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1 text-[var(--text-secondary)]",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsTriggerProps) {
  return (
    <AnimateTabsTrigger
      className={cn(
        "t-interactive inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium data-[state=active]:bg-[var(--bg-surface)] data-[state=active]:text-[var(--text-primary)] data-[state=active]:shadow-xs",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsContentProps) {
  return <AnimateTabsContent className={cn("mt-2 outline-none", className)} {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
