"use client";

import * as React from "react";
import {
  Dialog as DialogPrimitive,
  DialogClose,
  DialogContent as AnimateDialogContent,
  DialogDescription as AnimateDialogDescription,
  DialogOverlay as AnimateDialogOverlay,
  DialogPortal,
  DialogTitle as AnimateDialogTitle,
  DialogTrigger,
  type DialogContentProps,
  type DialogDescriptionProps,
  type DialogProps,
  type DialogTitleProps,
} from "@animate-ui/react/primitives/radix-ui/dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

function Dialog(props: DialogProps) {
  return <DialogPrimitive.Root {...props} />;
}

function DialogContent({
  className,
  children,
  hideCloseButton = false,
  ...props
}: DialogContentProps & { hideCloseButton?: boolean }) {
  return (
    <DialogPortal>
      <AnimateDialogOverlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
      <AnimateDialogContent
        className={cn(
          "fixed inset-0 z-50 m-auto h-fit w-[calc(100vw-2rem)] max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-[var(--text-primary)] shadow-[var(--shadow-popover)] focus:outline-none",
          className,
        )}
        {...props}
      >
        {children}
        {!hideCloseButton && (
          <DialogClose className="t-interactive absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]">
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </DialogClose>
        )}
      </AnimateDialogContent>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col space-y-1.5 text-left", className)} {...props} />;
}

function DialogTitle({ className, ...props }: DialogTitleProps) {
  return (
    <AnimateDialogTitle
      className={cn("text-base font-semibold leading-none tracking-tight", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: DialogDescriptionProps) {
  return (
    <AnimateDialogDescription
      className={cn("text-sm text-[var(--text-secondary)]", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
