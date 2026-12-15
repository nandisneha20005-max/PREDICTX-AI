import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import type { Machine } from "@/lib/types";

interface Segment {
  key: string;
  label: string;
  count: number;
  color: string;
  dotClass: string;
}

export function HealthDistributionCard({
  machines,
  dbUnavailable,
}: {
  machines: Machine[];
  dbUnavailable: boolean;
}) {
  const counts = {
    operational: machines.filter((m) => m.status === "operational").length,
    warning: machines.filter((m) => m.status === "warning").length,
    maintenance: machines.filter((m) => m.status === "maintenance").length,
    offline: machines.filter((m) => m.status === "offline").length,
  };

  const segments: Segment[] = [
    {
      key: "operational",
      label: "Operational",
      count: counts.operational,
      color: "#10b981",
      dotClass: "bg-emerald-400",
    },
    {
      key: "warning",
      label: "Warning",
      count: counts.warning,
      color: "#f59e0b",
      dotClass: "bg-amber-400",
    },
    {
      key: "maintenance",
      label: "Maintenance",
      count: counts.maintenance,
      color: "#3b82f6",
      dotClass: "bg-blue-400",
    },
    {
      key: "offline",
      label: "Offline",
      count: counts.offline,
      color: "#f43f5e",
      dotClass: "bg-rose-400",
    },
  ];

  const total = machines.length;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  // Build SVG arc segments using reduce so offsets are deterministic.
  const arcs = segments.reduce<
    Array<Segment & { dash: number; offset: number }>
  >((acc, seg) => {
    const prevSum = acc.reduce((sum, item) => sum + item.dash, 0);
    const dash = total > 0 ? (seg.count / total) * circumference : 0;
    acc.push({ ...seg, dash, offset: -prevSum });
    return acc;
  }, []);

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div>
          <CardTitle>Machine Health Distribution</CardTitle>
          <CardDescription>
            Breakdown of registered assets by operational status
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        {dbUnavailable ? (
          <EmptyState
            title="Database Unavailable"
            description="Machine health distribution requires a configured PostgreSQL database."
          />
        ) : total === 0 ? (
          <EmptyState
            title="No Machines Registered"
            description="Register your first machine to track fleet health distribution."
          />
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
            {/* Donut chart */}
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 140 140"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label="Machine health distribution chart"
              >
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth="14"
                />
                {arcs.map(
                  (arc) =>
                    arc.dash > 0 && (
                      <circle
                        key={arc.key}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth="14"
                        strokeDasharray={`${arc.dash} ${circumference}`}
                        strokeDashoffset={arc.offset}
                        strokeLinecap="butt"
                      />
                    ),
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-semibold text-slate-100">
                  {total}
                </span>
                <span className="text-[11px] text-slate-400">Assets</span>
              </div>
            </div>

            {/* Legend */}
            <div className="w-full space-y-2.5">
              {segments.map((seg) => {
                const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
                return (
                  <div
                    key={seg.key}
                    className="flex items-center justify-between rounded-lg border border-slate-400/10 bg-[#080f1d]/70 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                      <span className="font-medium text-slate-200">{seg.label}</span>
                    </div>
                    <div className="font-mono text-slate-300">
                      {seg.count}{" "}
                      <span className="text-slate-500">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
