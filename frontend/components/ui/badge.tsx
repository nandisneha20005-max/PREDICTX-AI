import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "violet";

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "bg-slate-500/15 text-slate-300 border-slate-400/20",
  info: "bg-cyan-500/15 text-cyan-300 border-cyan-400/25",
  success: "bg-emerald-500/15 text-emerald-300 border-emerald-400/25",
  warning: "bg-amber-500/15 text-amber-300 border-amber-400/25",
  danger: "bg-rose-500/15 text-rose-300 border-rose-400/25",
  violet: "bg-violet-500/15 text-violet-300 border-violet-400/25",
};

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
