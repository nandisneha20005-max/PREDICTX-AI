"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Cpu, Edit3, Plus, Search, Trash2 } from "lucide-react";
import { MachineDetailPanel } from "@/components/machines/machine-detail-panel";
import { MachineFormModal } from "@/components/machines/machine-form-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { StatusIndicator, type IndicatorTone } from "@/components/ui/status-indicator";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Machine, MachineCreate, MachineStatus, MachineUpdate, ProductType } from "@/lib/types";

const statusToneMap: Record<MachineStatus, IndicatorTone> = {
  operational: "healthy",
  warning: "warning",
  maintenance: "info",
  offline: "critical",
};

export default function MachinesPage() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);
  const [deletingMachine, setDeletingMachine] = useState<Machine | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMachines = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.machines.list({ limit: 500 });
      setMachines(list);
      setSelectedMachine((prev) =>
        prev ? list.find((m) => m.id === prev.id) ?? null : null,
      );
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMachines();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMachines]);

  const filteredMachines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return machines.filter((m) => {
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        (m.location ?? "").toLowerCase().includes(q) ||
        String(m.id).includes(q);
      const matchesStatus = statusFilter === "all" || m.status === statusFilter;
      const matchesType =
        typeFilter === "all" || m.machine_type === (typeFilter as ProductType);
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [machines, search, statusFilter, typeFilter]);

  async function handleCreate(payload: MachineCreate | MachineUpdate) {
    const created = await api.machines.create(payload as MachineCreate);
    await fetchMachines();
    setSelectedMachine(created);
  }

  async function handleUpdate(payload: MachineCreate | MachineUpdate) {
    if (!editingMachine) return;
    const updated = await api.machines.update(editingMachine.id, payload);
    await fetchMachines();
    setSelectedMachine(updated);
  }

  async function confirmDelete() {
    if (!deletingMachine) return;
    setDeleting(true);
    try {
      await api.machines.remove(deletingMachine.id);
      if (selectedMachine?.id === deletingMachine.id) {
        setSelectedMachine(null);
      }
      setDeletingMachine(null);
      await fetchMachines();
    } catch (err) {
      setError(err);
      setDeletingMachine(null);
    } finally {
      setDeleting(false);
    }
  }

  const columns: Column<Machine>[] = [
    {
      key: "name",
      header: "Machine",
      render: (m) => (
        <div>
          <span className="font-medium text-slate-100">{m.name}</span>
          <span className="ml-2 font-mono text-xs text-slate-500">#{m.id}</span>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (m) => <Badge variant="neutral">Type {m.machine_type}</Badge>,
    },
    ...(selectedMachine
      ? []
      : [
          {
            key: "location",
            header: "Location",
            render: (m: Machine) => (
              <span className="text-slate-400">{m.location || "Unassigned"}</span>
            ),
          },
        ]),
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <StatusIndicator
          tone={statusToneMap[m.status] ?? "muted"}
          label={m.status}
          pulse={m.status === "warning"}
        />
      ),
    },
    ...(selectedMachine
      ? []
      : [
          {
            key: "updated",
            header: "Updated",
            render: (m: Machine) => (
              <span className="text-xs text-slate-400">{formatDateTime(m.updated_at)}</span>
            ),
          },
        ]),
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (m) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Edit ${m.name}`}
            onClick={() => {
              setEditingMachine(m);
              setModalMode("edit");
            }}
            icon={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Delete ${m.name}`}
            onClick={() => setDeletingMachine(m)}
            className="text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
            icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machines"
        description="Register industrial assets, monitor operational status, and inspect machine-level prediction history."
        badge={`${machines.length} Assets`}
        badgeVariant="info"
        actions={
          <Button
            onClick={() => {
              setEditingMachine(null);
              setModalMode("create");
            }}
            disabled={error !== null}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Register Machine
          </Button>
        }
      />

      {error !== null ? (
        <ErrorState error={error} onRetry={() => void fetchMachines()} />
      ) : loading ? (
        <LoadingState label="Loading registered machines..." />
      ) : (
        <>
          {/* Filter bar */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by machine name, location, or ID..."
                  aria-label="Search machines"
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-2.5">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="operational">Operational</option>
                  <option value="warning">Warning</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="offline">Offline</option>
                </select>
                <select
                  aria-label="Filter by product type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="all">All Types</option>
                  <option value="L">Type L</option>
                  <option value="M">Type M</option>
                  <option value="H">Type H</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {machines.length === 0 ? (
            <EmptyState
              title="No Machines Registered"
              description="Register your first industrial asset to link predictions, track maintenance, and receive alerts."
              icon={<Cpu className="h-5 w-5" aria-hidden="true" />}
              action={
                <Button
                  onClick={() => {
                    setEditingMachine(null);
                    setModalMode("create");
                  }}
                  icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Register First Machine
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className={selectedMachine ? "min-w-0 xl:col-span-2" : "min-w-0 xl:col-span-3"}>
                <DataTable
                  columns={columns}
                  data={filteredMachines}
                  rowKey={(m) => m.id}
                  onRowClick={(m) => setSelectedMachine(m)}
                  emptyMessage="No machines match your current search or filter criteria."
                />
              </div>

              {selectedMachine && (
                <div className="min-w-0">
                  <MachineDetailPanel
                    machine={selectedMachine}
                    onClose={() => setSelectedMachine(null)}
                    onEdit={(m) => {
                      setEditingMachine(m);
                      setModalMode("edit");
                    }}
                    onDelete={(m) => setDeletingMachine(m)}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {modalMode && (
        <MachineFormModal
          mode={modalMode}
          initial={editingMachine}
          onClose={() => {
            setModalMode(null);
            setEditingMachine(null);
          }}
          onSubmit={modalMode === "create" ? handleCreate : handleUpdate}
        />
      )}

      {deletingMachine && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-machine-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-rose-500/25 bg-[#0b1322] p-5 shadow-2xl">
            <h2 id="delete-machine-title" className="text-sm font-semibold text-slate-100">
              Delete Machine &ldquo;{deletingMachine.name}&rdquo;?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              This will permanently remove the machine and its maintenance logs. Existing prediction history records will remain with an unassigned machine reference.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeletingMachine(null)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={deleting}
                onClick={() => void confirmDelete()}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
