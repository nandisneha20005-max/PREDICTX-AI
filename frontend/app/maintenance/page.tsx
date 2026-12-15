"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Wrench, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type {
  Machine,
  MaintenanceLog,
  MaintenanceStatus,
  MaintenanceType,
} from "@/lib/types";

export default function MaintenancePage() {
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [machineFilter, setMachineFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [formMachineId, setFormMachineId] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formType, setFormType] = useState<MaintenanceType>("preventive");
  const [formStatus, setFormStatus] = useState<MaintenanceStatus>("scheduled");
  const [formScheduledAt, setFormScheduledAt] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchMaintenance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [logList, machineList] = await Promise.all([
        api.maintenance.list({
          machine_id: machineFilter !== "all" ? Number(machineFilter) : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          limit: 200,
        }),
        api.machines.list({ limit: 500 }),
      ]);
      setLogs(logList);
      setMachines(machineList);
      setFormMachineId((prev) =>
        prev || (machineList.length > 0 ? String(machineList[0].id) : ""),
      );
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [machineFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMaintenance();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMaintenance]);

  const machineNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of machines) {
      map.set(m.id, m.name);
    }
    return map;
  }, [machines]);

  async function handleStatusChange(logId: number, newStatus: MaintenanceStatus) {
    setUpdatingId(logId);
    try {
      const updated = await api.maintenance.update(logId, { status: newStatus });
      setLogs((prev) => prev.map((item) => (item.id === logId ? updated : item)));
    } catch (err) {
      setError(err);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!formMachineId) {
      setFormError("Please select a machine.");
      return;
    }
    const title = formTitle.trim();
    if (!title) {
      setFormError("Maintenance title is required.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await api.maintenance.create({
        machine_id: Number(formMachineId),
        title,
        description: formDesc.trim() || null,
        maintenance_type: formType,
        status: formStatus,
        scheduled_at: formScheduledAt
          ? new Date(formScheduledAt).toISOString()
          : null,
      });
      setModalOpen(false);
      setFormTitle("");
      setFormDesc("");
      setFormScheduledAt("");
      await fetchMaintenance();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to create maintenance log.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const columns: Column<MaintenanceLog>[] = [
    {
      key: "title",
      header: "Work Order",
      render: (log) => (
        <div>
          <p className="font-medium text-slate-100">{log.title}</p>
          {log.description && (
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
              {log.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "machine",
      header: "Machine",
      render: (log) => (
        <span className="text-xs text-slate-200">
          {machineNameById.get(log.machine_id) ?? `Machine #${log.machine_id}`}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (log) => <Badge variant="neutral">{log.maintenance_type}</Badge>,
    },
    {
      key: "dates",
      header: "Schedule / Completed",
      render: (log) => (
        <div className="text-xs text-slate-400">
          <div>
            {log.scheduled_at
              ? `Sched: ${formatDateTime(log.scheduled_at)}`
              : `Created: ${formatDateTime(log.created_at)}`}
          </div>
          {log.completed_at && (
            <div className="text-emerald-400">
              Done: {formatDateTime(log.completed_at)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (log) => (
        <select
          aria-label={`Status for ${log.title}`}
          disabled={updatingId === log.id}
          value={log.status}
          onChange={(e) =>
            void handleStatusChange(log.id, e.target.value as MaintenanceStatus)
          }
          className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-50 focus:border-cyan-400 focus:outline-none"
        >
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance"
        description="Schedule preventive, corrective, and inspection work orders for registered machines."
        badge={`${logs.length} Records`}
        badgeVariant="neutral"
        actions={
          <Button
            disabled={error !== null || machines.length === 0}
            onClick={() => setModalOpen(true)}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Log Maintenance
          </Button>
        }
      />

      {error !== null ? (
        <ErrorState error={error} onRetry={() => void fetchMaintenance()} />
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-4">
              <select
                aria-label="Filter by machine"
                value={machineFilter}
                onChange={(e) => setMachineFilter(e.target.value)}
                className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
              >
                <option value="all">All Machines</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (#{m.id})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </CardContent>
          </Card>

          {loading ? (
            <LoadingState label="Loading maintenance logs..." />
          ) : logs.length === 0 ? (
            <EmptyState
              title="No Maintenance Logs"
              description={
                machines.length === 0
                  ? "Register a machine first before creating maintenance logs."
                  : "Create a maintenance work order to track scheduled or completed service."
              }
              icon={<Wrench className="h-5 w-5" aria-hidden="true" />}
            />
          ) : (
            <DataTable columns={columns} data={logs} rowKey={(l) => l.id} />
          )}
        </>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="maint-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-400/20 bg-[#0b1322] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-400/10 px-5 py-4">
              <h2 id="maint-modal-title" className="text-sm font-semibold text-slate-100">
                Create Maintenance Log
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 p-5">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                >
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="maint-machine"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Machine *
                </label>
                <select
                  id="maint-machine"
                  required
                  value={formMachineId}
                  onChange={(e) => setFormMachineId(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                >
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (#{m.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="maint-title"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Title *
                </label>
                <input
                  id="maint-title"
                  type="text"
                  required
                  maxLength={200}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Replace spindle bearing"
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="maint-type"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Type
                  </label>
                  <select
                    id="maint-type"
                    value={formType}
                    onChange={(e) =>
                      setFormType(e.target.value as MaintenanceType)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="preventive">Preventive</option>
                    <option value="corrective">Corrective</option>
                    <option value="inspection">Inspection</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="maint-status"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Initial Status
                  </label>
                  <select
                    id="maint-status"
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as MaintenanceStatus)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="maint-date"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Scheduled Date/Time (Optional)
                </label>
                <input
                  id="maint-date"
                  type="datetime-local"
                  value={formScheduledAt}
                  onChange={(e) => setFormScheduledAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="maint-desc"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Description
                </label>
                <textarea
                  id="maint-desc"
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Inspection notes or work instructions..."
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-400/10 pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={submitting}>
                  Save Work Order
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
