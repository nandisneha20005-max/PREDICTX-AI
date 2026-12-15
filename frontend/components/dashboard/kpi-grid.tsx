import type { LucideIcon } from "lucide-react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Cpu } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export interface KpiMetrics {
  totalMachines: number | null;
  healthyMachines: number | null;
  atRiskMachines: number | null;
  criticalMachines: number | null;
}

interface KpiItem {
  label: string;
  value: number | null;
  sublabel: string;
  icon: LucideIcon;
  accentClass: string;
  iconBgClass: string;
}

export function KpiGrid({
  metrics,
  loading,
}: {
  metrics: KpiMetrics;
  loading: boolean;
}) {
  const items: KpiItem[] = [
    {
      label: "Total Machines",
      value: metrics.totalMachines,
      sublabel: "Registered fleet assets",
      icon: Cpu,
      accentClass: "text-cyan-300",
      iconBgClass: "border-cyan-400/25 bg-cyan-500/10 text-cyan-300",
    },
    {
      label: "Healthy",
      value: metrics.healthyMachines,
      sublabel: "Operational status",
      icon: CheckCircle2,
      accentClass: "text-emerald-300",
      iconBgClass: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
    },
    {
      label: "At Risk",
      value: metrics.atRiskMachines,
      sublabel: "Warning or maintenance",
      icon: AlertTriangle,
      accentClass: "text-amber-300",
      iconBgClass: "border-amber-400/25 bg-amber-500/10 text-amber-300",
    },
    {
      label: "Critical",
      value: metrics.criticalMachines,
      sublabel: "Active failure alerts or offline",
      icon: AlertOctagon,
      accentClass: "text-rose-300",
      iconBgClass: "border-rose-400/25 bg-rose-500/10 text-rose-300",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} interactive>
            <CardContent className="flex items-start justify-between gap-4 p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {item.label}
                </p>
                <p className={`mt-2 font-mono text-3xl font-semibold tracking-tight ${item.accentClass}`}>
                  {loading ? "…" : item.value === null ? "—" : item.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">{item.sublabel}</p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${item.iconBgClass}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
