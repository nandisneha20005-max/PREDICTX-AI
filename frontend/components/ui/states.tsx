import type { ReactNode } from "react";
import { AlertTriangle, Database, Inbox, Loader2, RefreshCw } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { Button } from "./button";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-400/15 bg-[#0b1322]/70 px-6 py-12 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-cyan-400" aria-hidden="true" />
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-400/20 bg-[#080f1d]/70 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-400/20 bg-[#0e182b] text-slate-400">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
        <p className="mt-1 max-w-md text-xs text-slate-400">{description}</p>
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const isDbUnavailable =
    error instanceof ApiClientError && error.isDatabaseUnavailable;
  const message =
    error instanceof Error
      ? error.message
      : "An unexpected error occurred while communicating with the backend.";

  return (
    <div
      role="alert"
      className={`flex flex-col items-start justify-between gap-4 rounded-xl border px-5 py-4 sm:flex-row sm:items-center ${
        isDbUnavailable
          ? "border-amber-500/30 bg-amber-500/10"
          : "border-rose-500/30 bg-rose-500/10"
      }`}
    >
      <div className="flex items-start gap-3">
        {isDbUnavailable ? (
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
        )}
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            {isDbUnavailable ? "PostgreSQL Database Not Configured" : "Backend Request Failed"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-300">
            {isDbUnavailable
              ? "Configure DATABASE_URL in the backend environment to enable persisted machines, history, alerts, and maintenance logs. Stateless predictions remain available."
              : message}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Retry
        </Button>
      )}
    </div>
  );
}
