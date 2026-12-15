"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Cpu, RefreshCw } from "lucide-react";
import { HealthDistributionCard } from "@/components/dashboard/health-distribution-card";
import { KpiGrid, type KpiMetrics } from "@/components/dashboard/kpi-grid";
import { MachineStatusCard } from "@/components/dashboard/machine-status-card";
import { ModelReadinessBanner } from "@/components/dashboard/model-readiness-banner";
import { PredictionActivityCard } from "@/components/dashboard/prediction-activity-card";
import { RecentAlertsCard } from "@/components/dashboard/recent-alerts-card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, ApiClientError } from "@/lib/api";
import type {
  Alert,
  Machine,
  PredictionRecord,
  ReadinessResponse,
} from "@/lib/types";

export default function OverviewPage() {
  const [readiness, setReadiness] = useState<ReadinessResponse | null>(null);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [backendError, setBackendError] = useState<unknown>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setBackendError(null);

    const [readyRes, machinesRes, historyRes, alertsRes] =
      await Promise.allSettled([
        api.health.ready(),
        api.machines.list({ limit: 100 }),
        api.predictions.history({ limit: 20 }),
        api.alerts.list({ limit: 10 }),
      ]);

    if (readyRes.status === "fulfilled") {
      setReadiness(readyRes.value);
    } else {
      setReadiness(null);
      setBackendError(readyRes.reason);
    }

    const dbErrors = [machinesRes, historyRes, alertsRes]
      .filter((r): r is PromiseRejectedResult => r.status === "rejected")
      .map((r) => r.reason);

    const hasDb503 = dbErrors.some(
      (err) => err instanceof ApiClientError && err.isDatabaseUnavailable,
    );
    setDbUnavailable(hasDb503);

    if (!hasDb503 && dbErrors.length > 0 && readyRes.status === "fulfilled") {
      setBackendError(dbErrors[0]);
    }

    setMachines(machinesRes.status === "fulfilled" ? machinesRes.value : []);
    setPredictions(historyRes.status === "fulfilled" ? historyRes.value : []);
    setAlerts(alertsRes.status === "fulfilled" ? alertsRes.value : []);

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const metrics: KpiMetrics = useMemo(() => {
    if (dbUnavailable) {
      return {
        totalMachines: null,
        healthyMachines: null,
        atRiskMachines: null,
        criticalMachines: null,
      };
    }

    const criticalAlertMachineIds = new Set(
      alerts
        .filter((a) => !a.acknowledged && a.severity === "high" && a.machine_id !== null)
        .map((a) => a.machine_id as number),
    );

    const criticalCount = machines.filter(
      (m) => m.status === "offline" || criticalAlertMachineIds.has(m.id),
    ).length;

    return {
      totalMachines: machines.length,
      healthyMachines: machines.filter((m) => m.status === "operational").length,
      atRiskMachines: machines.filter(
        (m) => m.status === "warning" || m.status === "maintenance",
      ).length,
      criticalMachines: criticalCount,
    };
  }, [machines, alerts, dbUnavailable]);

  const threshold = readiness?.classification_threshold ?? 0.72;
  const backendErrorMessage =
    backendError instanceof Error ? backendError.message : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Fleet-wide predictive maintenance posture, recent scoring activity, and active risk alerts."
        badge={readiness?.ready ? "Live API" : undefined}
        badgeVariant="success"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={refreshing}
              onClick={() => void loadDashboard(true)}
              icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Refresh
            </Button>
            <Link href="/machines">
              <Button
                variant="secondary"
                size="sm"
                icon={<Cpu className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Machines
              </Button>
            </Link>
            <Link href="/predict">
              <Button
                size="sm"
                icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                New Prediction
              </Button>
            </Link>
          </>
        }
      />

      <ModelReadinessBanner
        readiness={readiness}
        backendError={backendErrorMessage}
      />

      {backendError !== null && (
        <ErrorState
          error={backendError}
          onRetry={() => void loadDashboard(true)}
        />
      )}

      {loading ? (
        <LoadingState label="Loading fleet overview and model readiness..." />
      ) : (
        <>
          <KpiGrid metrics={metrics} loading={refreshing} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <HealthDistributionCard
              machines={machines}
              dbUnavailable={dbUnavailable}
            />
            <PredictionActivityCard
              predictions={predictions}
              threshold={threshold}
              dbUnavailable={dbUnavailable}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <MachineStatusCard
                machines={machines}
                dbUnavailable={dbUnavailable}
              />
            </div>
            <div>
              <RecentAlertsCard
                alerts={alerts}
                dbUnavailable={dbUnavailable}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
