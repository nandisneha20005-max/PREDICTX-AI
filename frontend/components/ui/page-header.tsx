import type { ReactNode } from "react";
import { Badge, type BadgeVariant } from "./badge";

export function PageHeader({
  title,
  description,
  badge,
  badgeVariant = "info",
  actions,
}: {
  title: string;
  description: string;
  badge?: string;
  badgeVariant?: BadgeVariant;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-slate-400/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
            {title}
          </h1>
          {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
        </div>
        <p className="mt-1 text-sm text-slate-400">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
