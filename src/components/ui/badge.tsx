"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export type BadgeVariant = "default" | "secondary" | "success" | "warning" | "danger";

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-muted/60 text-foreground",
  secondary: "bg-muted/30 text-foreground",
  success: "bg-emerald-600/15 text-emerald-700 border border-emerald-600/20",
  warning: "bg-amber-600/15 text-amber-700 border border-amber-600/20",
  danger: "bg-red-600/15 text-red-700 border border-red-600/20"
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", variantStyles[variant], className)} {...props} />;
}

