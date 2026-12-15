import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/states";
import { StatusIndicator, type IndicatorTone } from "@/components/ui/status-indicator";
import { formatDateTime } from "@/lib/format";
import type { Machine, MachineStatus } from "@/lib/types";

const statusToneMap: Record<MachineStatus, IndicatorTone> = {
  operational: "healthy",
  warning: "warning",
  maintenance: "info",
  offline: "critical",
};

const statusLabelMap: Record<MachineStatus, string> = {
  operational: "Operational",
  warning: "Warning",
  maintenance: "Maintenance",
  offline: "Offline",
};

export function MachineStatusCard({
  machines,
  dbUnavailable,
}: {
  machines: Machine[];
  dbUnavailable: boolean;
}) {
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
    {
      key: "location",
      header: "Location",
      render: (m) => (
        <span className="text-slate-400">{m.location || "Unassigned"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <StatusIndicator
          tone={statusToneMap[m.status] ?? "muted"}
          label={statusLabelMap[m.status] ?? m.status}
          pulse={m.status === "warning"}
        />
      ),
    },
    {
      key: "updated",
      header: "Updated",
      render: (m) => (
        <span className="text-xs text-slate-400">{formatDateTime(m.updated_at)}</span>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Machine Status Overview</CardTitle>
          <CardDescription>
            Registered fleet assets and current operational states
          </CardDescription>
        </div>
        <Link
          href="/machines"
          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
        >
          Manage Fleet <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent>
        {dbUnavailable ? (
          <EmptyState
            title="Fleet Table Unavailable"
            description="Machine records require a configured PostgreSQL database (DATABASE_URL)."
          />
        ) : (
          <DataTable
            columns={columns}
            data={machines.slice(0, 8)}
            rowKey={(m) => m.id}
            emptyMessage="No machines registered yet."
          />
        )}
      </CardContent>
    </Card>
  );
}
