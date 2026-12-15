"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, Menu } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { getPageTitle } from "@/lib/navigation";
import type { Alert } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { StatusIndicator, type IndicatorTone } from "@/components/ui/status-indicator";

interface TopNavProps {
  onOpenMobile: () => void;
}

export function TopNav({ onOpenMobile }: TopNavProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);

  const [systemTone, setSystemTone] = useState<IndicatorTone>("muted");
  const [systemLabel, setSystemLabel] = useState("Checking API...");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [dbConfigured, setDbConfigured] = useState<boolean | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const ready = await api.health.ready();
        if (cancelled) return;
        setSystemTone("healthy");
        setSystemLabel(`Model Ready (${ready.model_name})`);
        setDbConfigured(ready.database.configured && ready.database.connected);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.isModelUnavailable) {
          setSystemTone("warning");
          setSystemLabel("Model Not Ready");
        } else {
          setSystemTone("critical");
          setSystemLabel("Backend Offline");
        }
      }

      try {
        const unread = await api.alerts.list({ acknowledged: false, limit: 5 });
        if (!cancelled) {
          setAlerts(unread);
          setDbConfigured(true);
        }
      } catch (err) {
        if (!cancelled && err instanceof ApiClientError && err.isDatabaseUnavailable) {
          setDbConfigured(false);
        }
      }
    }

    loadStatus();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setBellOpen(false);
      }
    }
    if (bellOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [bellOpen]);

  return (
    <header className="surface-glass sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-400/10 px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800/60 hover:text-white lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
            PREDICTX AI
          </span>
          <h2 className="text-sm font-semibold text-slate-100 sm:text-base">
            {pageTitle}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden rounded-full border border-slate-400/15 bg-[#0a1322] px-3 py-1.5 sm:block">
          <StatusIndicator
            tone={systemTone}
            label={systemLabel}
            pulse={systemTone === "healthy"}
          />
        </div>

        {/* Notifications popover */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setBellOpen((prev) => !prev)}
            aria-label="Toggle notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-400/15 bg-[#0b1322] text-slate-300 transition-colors hover:border-slate-400/30 hover:text-white"
          >
            <Bell className="h-4 w-4" />
            {alerts.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
                {alerts.length}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-400/20 bg-[#0b1322] p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between border-b border-slate-400/10 pb-2">
                <span className="text-xs font-semibold text-slate-200">
                  Active Alerts
                </span>
                <Link
                  href="/alerts"
                  onClick={() => setBellOpen(false)}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  View all
                </Link>
              </div>
              {dbConfigured === false ? (
                <p className="py-3 text-xs text-slate-400">
                  PostgreSQL is not configured. Persisted alerts are unavailable.
                </p>
              ) : alerts.length === 0 ? (
                <p className="py-3 text-xs text-slate-400">
                  No unacknowledged alerts.
                </p>
              ) : (
                <ul className="space-y-2">
                  {alerts.map((alert) => (
                    <li
                      key={alert.id}
                      className="rounded-lg border border-slate-400/10 bg-[#080f1d] p-2.5"
                    >
                      <p className="text-xs font-medium text-slate-100">
                        {alert.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatDateTime(alert.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <Link href="/predict" className="hidden sm:inline-flex">
          <Button
            size="sm"
            icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            New Prediction
          </Button>
        </Link>
      </div>
    </header>
  );
}
