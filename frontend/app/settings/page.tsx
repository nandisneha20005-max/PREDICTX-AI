"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Cpu, Database, Info, RefreshCw, Server } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { api } from "@/lib/api";
import { formatDateTime, formatProbability } from "@/lib/format";
import type { HealthResponse, ReadinessResponse } from "@/lib/types";

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [readiness, setReadiness] = useState<ReadinessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const checkDiagnostics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const [healthRes, readyRes] = await Promise.allSettled([
      api.health.check(),
      api.health.ready(),
    ]);

    if (healthRes.status === "fulfilled") {
      setHealth(healthRes.value);
    } else {
      setHealth(null);
      setError(healthRes.reason);
    }

    if (readyRes.status === "fulfilled") {
      setReadiness(readyRes.value);
    } else {
      setReadiness(null);
      if (healthRes.status === "fulfilled") {
        setError(readyRes.reason);
      }
    }

    setCheckedAt(new Date().toISOString());
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void checkDiagnostics(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [checkDiagnostics]);

  const dbStatus = readiness?.database ?? health?.database ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Live backend diagnostics, ML pipeline readiness, database connectivity, and proxy configuration."
        badge={checkedAt ? `Checked ${formatDateTime(checkedAt)}` : undefined}
        badgeVariant="neutral"
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => void checkDiagnostics(true)}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Recheck Status
          </Button>
        }
      />

      {error !== null && <ErrorState error={error} onRetry={() => void checkDiagnostics(true)} />}

      {loading ? (
        <LoadingState label="Checking backend health and model readiness..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Backend & Proxy Connection */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Backend & API Proxy</CardTitle>
                <CardDescription>
                  Status from GET /api/health via Next.js server-side rewrite
                </CardDescription>
              </div>
              <Server className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3.5 py-2.5">
                <span className="text-slate-400">Service Health</span>
                <StatusIndicator
                  tone={health?.status === "healthy" ? "healthy" : "critical"}
                  label={health?.status === "healthy" ? "Healthy" : "Unavailable"}
                  pulse={health?.status === "healthy"}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3.5 py-2.5">
                <span className="text-slate-400">Project</span>
                <span className="font-mono text-slate-200">
                  {health?.project ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3.5 py-2.5">
                <span className="text-slate-400">Client API Route</span>
                <span className="font-mono text-cyan-300">/api/:path* (proxied)</span>
              </div>
            </CardContent>
          </Card>

          {/* Database Connectivity */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>PostgreSQL Connectivity</CardTitle>
                <CardDescription>
                  Persistence layer status reported by backend health checks
                </CardDescription>
              </div>
              <Database className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3.5 py-2.5">
                <span className="text-slate-400">DATABASE_URL Configured</span>
                <Badge variant={dbStatus?.configured ? "success" : "warning"}>
                  {dbStatus?.configured ? "Configured" : "Not Set"}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3.5 py-2.5">
                <span className="text-slate-400">Connection State</span>
                <StatusIndicator
                  tone={
                    dbStatus?.connected
                      ? "healthy"
                      : dbStatus?.configured
                        ? "critical"
                        : "warning"
                  }
                  label={
                    dbStatus?.connected
                      ? "Connected"
                      : dbStatus?.configured
                        ? `Error (${dbStatus.error ?? "Failed"})`
                        : "Stateless Mode"
                  }
                />
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                When PostgreSQL is not configured, stateless predictions (/predict and /batch) remain fully operational while fleet, history, alert, and maintenance endpoints return 503.
              </p>
            </CardContent>
          </Card>

          {/* ML Model Readiness */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>ML Pipeline Readiness</CardTitle>
                <CardDescription>
                  Verified metadata from GET /api/health/ready
                </CardDescription>
              </div>
              <Cpu className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {!readiness ? (
                <p className="text-slate-400">
                  Model readiness details are unavailable while the pipeline is offline.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5">
                      <span className="text-slate-500">Readiness</span>
                      <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Ready for Inference
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5">
                      <span className="text-slate-500">Model Identifier</span>
                      <p className="mt-1.5 font-mono text-sm font-semibold text-slate-100">
                        {readiness.model_name}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5">
                      <span className="text-slate-500">Classification Threshold</span>
                      <p className="mt-1.5 font-mono text-sm font-semibold text-cyan-300">
                        {formatProbability(readiness.classification_threshold, 0)} (
                        {readiness.classification_threshold})
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5">
                      <span className="text-slate-400">Pipeline Steps</span>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {readiness.pipeline_steps.map((step) => (
                          <Badge key={step} variant="info">
                            {step}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5">
                      <span className="text-slate-400">
                        Expected Feature Order ({readiness.expected_features.length})
                      </span>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {readiness.expected_features.map((feat, idx) => (
                          <Badge key={feat} variant="neutral">
                            {idx + 1}. {feat}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-start gap-2.5 rounded-lg border border-blue-500/20 bg-blue-500/[0.07] px-3.5 py-3 text-slate-300">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                <p className="leading-relaxed">
                  PREDICTX AI uses the AI4I 2020 synthetic predictive maintenance benchmark. Outputs are statistical estimates and require human engineering review before operational action.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
