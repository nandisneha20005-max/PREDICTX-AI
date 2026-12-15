"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Edit3, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusIndicator, type IndicatorTone } from "@/components/ui/status-indicator";
import { api } from "@/lib/api";
import { formatDateTime, formatProbability } from "@/lib/format";
import type { Alert, Machine, MachineStatus, PredictionRecord } from "@/lib/types";

const statusToneMap: Record<MachineStatus, IndicatorTone> = {
  operational: "healthy",
  warning: "warning",
  maintenance: "info",
  offline: "critical",
};

export function MachineDetailPanel({
  machine,
  onClose,
  onEdit,
  onDelete,
}: {
  machine: Machine;
  onClose: () => void;
  onEdit: (machine: Machine) => void;
  onDelete: (machine: Machine) => void;
}) {
  const [history, setHistory] = useState<PredictionRecord[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadDetails() {
      setLoading(true);
      const [histRes, alertRes] = await Promise.allSettled([
        api.predictions.history({ machine_id: machine.id, limit: 5 }),
        api.alerts.list({ machine_id: machine.id, limit: 5 }),
      ]);
      if (cancelled) return;
      setHistory(histRes.status === "fulfilled" ? histRes.value : []);
      setAlerts(alertRes.status === "fulfilled" ? alertRes.value : []);
      setLoading(false);
    }
    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [machine.id]);

  return (
    <Card className="h-fit">
      <CardHeader>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CardTitle className="truncate">{machine.name}</CardTitle>
            <Badge variant="neutral">Type {machine.machine_type}</Badge>
          </div>
          <p className="mt-1 font-mono text-xs text-slate-500">
            Asset ID #{machine.id}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close machine details"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/70 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5 text-xs">
          <div>
            <span className="text-slate-500">Status</span>
            <div className="mt-1">
              <StatusIndicator
                tone={statusToneMap[machine.status] ?? "muted"}
                label={machine.status}
              />
            </div>
          </div>
          <div>
            <span className="text-slate-500">Location</span>
            <p className="mt-1 font-medium text-slate-200">
              {machine.location || "Unassigned"}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Created</span>
            <p className="mt-1 text-slate-300">{formatDateTime(machine.created_at)}</p>
          </div>
          <div>
            <span className="text-slate-500">Updated</span>
            <p className="mt-1 text-slate-300">{formatDateTime(machine.updated_at)}</p>
          </div>
        </div>

        {/* Recent predictions for this machine */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Recent Predictions
          </h3>
          {loading ? (
            <p className="text-xs text-slate-500">Loading history...</p>
          ) : history.length === 0 ? (
            <p className="text-xs text-slate-500">
              No predictions recorded for this machine yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {history.map((rec) => (
                <li
                  key={rec.id}
                  className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/70 px-3 py-2 text-xs"
                >
                  <span className="text-slate-400">
                    {formatDateTime(rec.created_at)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-100">
                      {formatProbability(rec.failure_probability)}
                    </span>
                    <Badge variant={rec.predicted_failure ? "danger" : "success"}>
                      {rec.predicted_failure ? "Risk" : "Normal"}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Alerts for this machine */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Recent Alerts
          </h3>
          {loading ? (
            <p className="text-xs text-slate-500">Loading alerts...</p>
          ) : alerts.length === 0 ? (
            <p className="text-xs text-slate-500">No alerts for this machine.</p>
          ) : (
            <ul className="space-y-2">
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  className="rounded-lg border border-slate-400/10 bg-[#080f1d]/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200">{alert.title}</span>
                    <Badge variant={alert.acknowledged ? "neutral" : "danger"}>
                      {alert.acknowledged ? "Ack" : alert.severity}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 border-t border-slate-400/10 pt-4">
          <Link href={`/predict?machine_id=${machine.id}`} className="flex-1">
            <Button
              size="sm"
              className="w-full"
              icon={<Activity className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Run Prediction
            </Button>
          </Link>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onEdit(machine)}
            icon={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => onDelete(machine)}
            icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
