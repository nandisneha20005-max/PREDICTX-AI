"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Alert, Machine } from "@/lib/types";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [ackFilter, setAckFilter] = useState<string>("all");
  const [acknowledgingId, setAcknowledgingId] = useState<number | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [alertList, machineList] = await Promise.all([
        api.alerts.list({ limit: 200 }),
        api.machines.list({ limit: 500 }),
      ]);
      setAlerts(alertList);
      setMachines(machineList);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAlerts();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchAlerts]);

  const machineNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of machines) {
      map.set(m.id, m.name);
    }
    return map;
  }, [machines]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      const matchesSeverity =
        severityFilter === "all" || a.severity === severityFilter;
      const matchesAck =
        ackFilter === "all" ||
        (ackFilter === "acknowledged" ? a.acknowledged : !a.acknowledged);
      return matchesSeverity && matchesAck;
    });
  }, [alerts, severityFilter, ackFilter]);

  async function handleAcknowledge(id: number) {
    setAcknowledgingId(id);
    try {
      const updated = await api.alerts.acknowledge(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    } catch (err) {
      setError(err);
    } finally {
      setAcknowledgingId(null);
    }
  }

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts"
        description="Monitor high-risk failure notifications triggered when predictions exceed the 72% threshold."
        badge={`${unacknowledgedCount} Unacknowledged`}
        badgeVariant={unacknowledgedCount > 0 ? "danger" : "success"}
      />

      {error !== null ? (
        <ErrorState error={error} onRetry={() => void fetchAlerts()} />
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-4">
              <select
                aria-label="Filter by severity"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
              >
                <option value="all">All Severities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                aria-label="Filter by acknowledgement"
                value={ackFilter}
                onChange={(e) => setAckFilter(e.target.value)}
                className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
              >
                <option value="all">All States</option>
                <option value="unacknowledged">Unacknowledged</option>
                <option value="acknowledged">Acknowledged</option>
              </select>
            </CardContent>
          </Card>

          {loading ? (
            <LoadingState label="Loading alerts..." />
          ) : filteredAlerts.length === 0 ? (
            <EmptyState
              title="No Alerts Found"
              description="No alerts match the selected severity or acknowledgement filters."
              icon={<Bell className="h-5 w-5" aria-hidden="true" />}
            />
          ) : (
            <div className="space-y-3">
              {filteredAlerts.map((alert) => {
                const machineLabel = alert.machine_id
                  ? machineNameById.get(alert.machine_id) ??
                    `Machine #${alert.machine_id}`
                  : "Unassigned Asset";

                return (
                  <Card key={alert.id}>
                    <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              alert.severity === "high"
                                ? "danger"
                                : alert.severity === "medium"
                                  ? "warning"
                                  : "info"
                            }
                          >
                            {alert.severity}
                          </Badge>
                          <Badge variant="neutral">{machineLabel}</Badge>
                          {alert.acknowledged ? (
                            <Badge variant="success">Acknowledged</Badge>
                          ) : (
                            <Badge variant="warning">Pending Review</Badge>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-100">
                          {alert.title}
                        </h3>
                        <p className="text-xs text-slate-300">{alert.message}</p>
                        <p className="text-[11px] text-slate-500">
                          Created {formatDateTime(alert.created_at)}
                          {alert.acknowledged_at
                            ? ` · Acknowledged ${formatDateTime(alert.acknowledged_at)}`
                            : ""}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {alert.acknowledged ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Reviewed
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={acknowledgingId === alert.id}
                            onClick={() => void handleAcknowledge(alert.id)}
                          >
                            Acknowledge
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
