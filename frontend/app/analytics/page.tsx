"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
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
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api, ApiClientError } from "@/lib/api";
import {
  formatDateTime,
  formatNumber,
  formatProbability,
  getRiskCategory,
} from "@/lib/format";
import type { Machine, PredictionRecord } from "@/lib/types";

export default function AnalyticsPage() {
  const [records, setRecords] = useState<PredictionRecord[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [threshold, setThreshold] = useState(0.72);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const [readyRes, histRes, machineRes] = await Promise.allSettled([
      api.health.ready(),
      api.predictions.history({ limit: 200 }),
      api.machines.list({ limit: 500 }),
    ]);

    if (readyRes.status === "fulfilled") {
      setThreshold(readyRes.value.classification_threshold);
    }

    if (histRes.status === "rejected") {
      setError(histRes.reason);
      setRecords([]);
      setMachines([]);
    } else {
      setRecords(histRes.value);
      setMachines(
        machineRes.status === "fulfilled" ? machineRes.value : [],
      );
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAnalytics(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAnalytics]);

  const machineNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of machines) {
      map.set(m.id, m.name);
    }
    return map;
  }, [machines]);

  const analytics = useMemo(() => {
    if (records.length === 0) return null;

    const total = records.length;
    const failureCount = records.filter((r) => r.predicted_failure).length;
    const avgProb =
      records.reduce((sum, r) => sum + r.failure_probability, 0) / total;

    const riskCounts = {
      low: records.filter(
        (r) => getRiskCategory(r.failure_probability, threshold) === "low",
      ).length,
      elevated: records.filter(
        (r) => getRiskCategory(r.failure_probability, threshold) === "elevated",
      ).length,
      critical: records.filter(
        (r) => getRiskCategory(r.failure_probability, threshold) === "critical",
      ).length,
    };

    // Chronological trend (oldest -> newest, up to 30 points)
    const trend = [...records].slice(0, 30).reverse();

    // Machine-level aggregation
    const byMachine = new Map<
      string,
      { label: string; count: number; failures: number; sumProb: number }
    >();
    for (const rec of records) {
      const key = rec.machine_id ? String(rec.machine_id) : "unassigned";
      const label = rec.machine_id
        ? machineNameById.get(rec.machine_id) ?? `Machine #${rec.machine_id}`
        : "Unassigned";
      const cur = byMachine.get(key) ?? {
        label,
        count: 0,
        failures: 0,
        sumProb: 0,
      };
      cur.count += 1;
      cur.failures += rec.predicted_failure ? 1 : 0;
      cur.sumProb += rec.failure_probability;
      byMachine.set(key, cur);
    }

    const machineStats = Array.from(byMachine.values())
      .map((m) => ({
        ...m,
        avgProb: m.sumProb / m.count,
      }))
      .sort((a, b) => b.avgProb - a.avgProb);

    // Sensor averages across all records vs failure-risk records
    const sensorFields = [
      { key: "air_temperature_k", label: "Air Temp", unit: "K" },
      { key: "process_temperature_k", label: "Process Temp", unit: "K" },
      { key: "rotational_speed_rpm", label: "Rotational Speed", unit: "rpm" },
      { key: "torque_nm", label: "Torque", unit: "Nm" },
      { key: "tool_wear_min", label: "Tool Wear", unit: "min" },
    ] as const;

    const failureRecords = records.filter((r) => r.predicted_failure);
    const normalRecords = records.filter((r) => !r.predicted_failure);

    const sensorInsights = sensorFields.map((field) => {
      const vals = records.map((r) => r[field.key]);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avgAll = vals.reduce((a, b) => a + b, 0) / vals.length;
      const avgFail =
        failureRecords.length > 0
          ? failureRecords.reduce((a, r) => a + r[field.key], 0) /
            failureRecords.length
          : null;
      const avgNormal =
        normalRecords.length > 0
          ? normalRecords.reduce((a, r) => a + r[field.key], 0) /
            normalRecords.length
          : null;

      return {
        ...field,
        min,
        max,
        avgAll,
        avgFail,
        avgNormal,
      };
    });

    return {
      total,
      failureCount,
      failureRate: failureCount / total,
      avgProb,
      riskCounts,
      trend,
      machineStats,
      sensorInsights,
    };
  }, [records, threshold, machineNameById]);

  const isDbUnavailable =
    error instanceof ApiClientError && error.isDatabaseUnavailable;

  const thresholdY = 120 - threshold * 100;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Statistical trends, risk distribution, and sensor insights computed strictly from persisted prediction history."
        badge={analytics ? `${analytics.total} Records` : undefined}
        badgeVariant="violet"
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => void loadAnalytics(true)}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
        }
      />

      {error !== null ? (
        <ErrorState error={error} onRetry={() => void loadAnalytics(true)} />
      ) : loading ? (
        <LoadingState label="Computing analytics from prediction history..." />
      ) : !analytics ? (
        <EmptyState
          title={
            isDbUnavailable
              ? "Analytics Unavailable Without Database"
              : "No Prediction Data Available"
          }
          description="Run single or batch predictions with PostgreSQL configured to populate real trend and sensor analytics."
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
        />
      ) : (
        <>
          {/* Summary strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Evaluated Predictions
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-cyan-300">
                  {analytics.total}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Failure Risk Rate
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-rose-300">
                  {formatProbability(analytics.failureRate)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Mean Failure Probability
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-violet-300">
                  {formatProbability(analytics.avgProb)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Critical Predictions
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-amber-300">
                  {analytics.failureCount}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Probability Trend Chart */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Prediction Probability Trend</CardTitle>
                  <CardDescription>
                    Chronological failure probability across the last {analytics.trend.length} records
                  </CardDescription>
                </div>
                <Badge variant="danger">
                  Threshold {formatProbability(threshold, 0)}
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-4">
                  <svg
                    viewBox="0 0 560 140"
                    className="h-48 w-full"
                    role="img"
                    aria-label="Prediction probability trend chart"
                  >
                    {/* Grid lines */}
                    {[20, 45, 70, 95, 120].map((y) => (
                      <line
                        key={y}
                        x1="32"
                        y1={y}
                        x2="550"
                        y2={y}
                        stroke="rgba(148,163,184,0.1)"
                        strokeWidth="1"
                      />
                    ))}
                    <text x="4" y="24" className="fill-slate-500 font-mono text-[9px]">
                      100%
                    </text>
                    <text x="4" y="74" className="fill-slate-500 font-mono text-[9px]">
                      50%
                    </text>
                    <text x="10" y="124" className="fill-slate-500 font-mono text-[9px]">
                      0%
                    </text>

                    {/* Threshold line */}
                    <line
                      x1="32"
                      y1={thresholdY}
                      x2="550"
                      y2={thresholdY}
                      stroke="#f43f5e"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                    />

                    {/* Line path */}
                    {analytics.trend.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#06b6d4"
                        strokeWidth="2"
                        points={analytics.trend
                          .map((pt, idx) => {
                            const x =
                              36 +
                              (idx / (analytics.trend.length - 1)) * 508;
                            const y = 120 - pt.failure_probability * 100;
                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    )}

                    {/* Points */}
                    {analytics.trend.map((pt, idx) => {
                      const x =
                        analytics.trend.length === 1
                          ? 290
                          : 36 + (idx / (analytics.trend.length - 1)) * 508;
                      const y = 120 - pt.failure_probability * 100;
                      const fill = pt.predicted_failure ? "#f43f5e" : "#06b6d4";
                      return (
                        <circle key={pt.id} cx={x} cy={y} r="3.5" fill={fill}>
                          <title>
                            {`#${pt.id}: ${formatProbability(pt.failure_probability)} · ${formatDateTime(pt.created_at)}`}
                          </title>
                        </circle>
                      );
                    })}
                  </svg>
                </div>
              </CardContent>
            </Card>

            {/* Failure-Risk Distribution */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Risk Distribution</CardTitle>
                  <CardDescription>
                    Grouped by distance to {formatProbability(threshold, 0)} threshold
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    label: "Critical (≥ 72%)",
                    count: analytics.riskCounts.critical,
                    barClass: "bg-rose-500",
                  },
                  {
                    label: "Elevated (47%–72%)",
                    count: analytics.riskCounts.elevated,
                    barClass: "bg-amber-400",
                  },
                  {
                    label: "Low Risk (< 47%)",
                    count: analytics.riskCounts.low,
                    barClass: "bg-emerald-400",
                  },
                ].map((bucket) => {
                  const pct = Math.round(
                    (bucket.count / analytics.total) * 100,
                  );
                  return (
                    <div key={bucket.label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-200">
                          {bucket.label}
                        </span>
                        <span className="font-mono text-slate-400">
                          {bucket.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${bucket.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Machine Comparisons */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Machine-Level Comparison</CardTitle>
                  <CardDescription>
                    Mean failure probability and sample count per asset
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {analytics.machineStats.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3"
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-100">{m.label}</span>
                      <span className="font-mono text-slate-400">
                        Avg {formatProbability(m.avgProb)} · {m.count} runs ·{" "}
                        {m.failures} high-risk
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          m.avgProb >= threshold
                            ? "bg-rose-500"
                            : m.avgProb >= threshold * 0.65
                              ? "bg-amber-400"
                              : "bg-cyan-400"
                        }`}
                        style={{ width: `${Math.round(m.avgProb * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Sensor-Level Insights */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Sensor-Level Summary</CardTitle>
                  <CardDescription>
                    Observed ranges across persisted records (normal vs failure-risk)
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {analytics.sensorInsights.map((s) => (
                  <div
                    key={s.key}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-slate-400/10 bg-[#080f1d]/80 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-medium text-slate-100">
                        {s.label}{" "}
                        <span className="text-slate-500">({s.unit})</span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        Range: {formatNumber(s.min)} – {formatNumber(s.max)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                      <Badge variant="neutral">
                        Avg {formatNumber(s.avgAll)}
                      </Badge>
                      {s.avgNormal !== null && (
                        <Badge variant="success">
                          Normal {formatNumber(s.avgNormal)}
                        </Badge>
                      )}
                      {s.avgFail !== null && (
                        <Badge variant="danger">
                          Risk {formatNumber(s.avgFail)}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
