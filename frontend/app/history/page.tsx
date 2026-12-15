"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, History, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api } from "@/lib/api";
import { formatDateTime, formatProbability, getRiskCategory } from "@/lib/format";
import type { Machine, PredictionRecord } from "@/lib/types";

const PAGE_SIZE = 25;

export default function PredictionHistoryPage() {
  const [records, setRecords] = useState<PredictionRecord[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [machineFilter, setMachineFilter] = useState<string>("all");
  const [outcomeFilter, setOutcomeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [hist, machineList] = await Promise.all([
        api.predictions.history({
          machine_id: machineFilter !== "all" ? Number(machineFilter) : undefined,
          predicted_failure:
            outcomeFilter === "all"
              ? undefined
              : outcomeFilter === "failure",
          limit: PAGE_SIZE,
          offset,
        }),
        api.machines.list({ limit: 500 }),
      ]);
      setRecords(hist);
      setMachines(machineList);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [machineFilter, outcomeFilter, offset]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchHistory();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchHistory]);

  const machineNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of machines) {
      map.set(m.id, m.name);
    }
    return map;
  }, [machines]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((rec) => {
      const mName = rec.machine_id ? machineNameById.get(rec.machine_id) ?? "" : "";
      return (
        String(rec.id).includes(q) ||
        mName.toLowerCase().includes(q) ||
        rec.product_type.toLowerCase().includes(q) ||
        rec.model_name.toLowerCase().includes(q)
      );
    });
  }, [records, search, machineNameById]);

  const columns: Column<PredictionRecord>[] = [
    {
      key: "id",
      header: "ID",
      render: (r) => <span className="font-mono text-xs text-slate-300">#{r.id}</span>,
    },
    {
      key: "machine",
      header: "Machine",
      render: (r) => {
        if (!r.machine_id) {
          return <span className="text-xs text-slate-500">Unassigned</span>;
        }
        const name = machineNameById.get(r.machine_id);
        return (
          <span className="text-xs font-medium text-slate-200">
            {name ?? `Machine #${r.machine_id}`}
          </span>
        );
      },
    },
    {
      key: "sensors",
      header: "Sensor Snapshot",
      render: (r) => (
        <span className="font-mono text-xs text-slate-400">
          {r.air_temperature_k}K / {r.process_temperature_k}K · {r.rotational_speed_rpm}rpm · {r.torque_nm}Nm · {r.tool_wear_min}m · Type {r.product_type}
        </span>
      ),
    },
    {
      key: "probability",
      header: "Probability",
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-slate-100">
          {formatProbability(r.failure_probability)}
        </span>
      ),
    },
    {
      key: "outcome",
      header: "Outcome",
      render: (r) => {
        const risk = getRiskCategory(
          r.failure_probability,
          r.classification_threshold,
        );
        return (
          <Badge
            variant={
              r.predicted_failure
                ? "danger"
                : risk === "elevated"
                  ? "warning"
                  : "success"
            }
          >
            {r.predicted_failure ? "Failure Risk" : "Normal"}
          </Badge>
        );
      },
    },
    {
      key: "date",
      header: "Timestamp",
      render: (r) => (
        <span className="text-xs text-slate-400">{formatDateTime(r.created_at)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prediction History"
        description="Audit persisted failure-risk predictions, sensor snapshots, and threshold outcomes."
        badge={`${records.length} Shown`}
        badgeVariant="neutral"
      />

      {error !== null ? (
        <ErrorState error={error} onRetry={() => void fetchHistory()} />
      ) : (
        <>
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
                  placeholder="Search by prediction ID, machine name, or product type..."
                  aria-label="Search prediction history"
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <select
                  aria-label="Filter by machine"
                  value={machineFilter}
                  onChange={(e) => {
                    setOffset(0);
                    setMachineFilter(e.target.value);
                  }}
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
                  aria-label="Filter by outcome"
                  value={outcomeFilter}
                  onChange={(e) => {
                    setOffset(0);
                    setOutcomeFilter(e.target.value);
                  }}
                  className="rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="all">All Outcomes</option>
                  <option value="failure">Failure Risk Only</option>
                  <option value="normal">Normal Only</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <LoadingState label="Loading prediction history..." />
          ) : records.length === 0 && offset === 0 ? (
            <EmptyState
              title="No Prediction History"
              description="No persisted predictions match the selected filters."
              icon={<History className="h-5 w-5" aria-hidden="true" />}
            />
          ) : (
            <div className="space-y-4">
              <DataTable
                columns={columns}
                data={filteredRecords}
                rowKey={(r) => r.id}
                emptyMessage="No records match your search query on this page."
              />

              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Showing offset {offset + 1}–{offset + records.length}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={offset === 0}
                    onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                    icon={<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={records.length < PAGE_SIZE}
                    onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                    icon={<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
