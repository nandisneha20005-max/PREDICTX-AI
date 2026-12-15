import Link from "next/link";
import { ArrowRight, BellRing } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { formatDateTime } from "@/lib/format";
import type { Alert } from "@/lib/types";

export function RecentAlertsCard({
  alerts,
  dbUnavailable,
}: {
  alerts: Alert[];
  dbUnavailable: boolean;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div>
          <CardTitle>Recent Alerts</CardTitle>
          <CardDescription>
            Automated notifications from threshold-exceeding predictions
          </CardDescription>
        </div>
        <Link
          href="/alerts"
          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
        >
          All Alerts <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent className="flex-1">
        {dbUnavailable ? (
          <EmptyState
            title="Alerts Unavailable"
            description="Persisted alerts require a configured PostgreSQL database."
            icon={<BellRing className="h-5 w-5" aria-hidden="true" />}
          />
        ) : alerts.length === 0 ? (
          <EmptyState
            title="No Active Alerts"
            description="No failure alerts have been triggered."
            icon={<BellRing className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <ul className="space-y-3">
            {alerts.slice(0, 5).map((alert) => (
              <li
                key={alert.id}
                className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-100">
                      {alert.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {alert.message}
                    </p>
                  </div>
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
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{formatDateTime(alert.created_at)}</span>
                  <span>
                    {alert.acknowledged ? "Acknowledged" : "Unacknowledged"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
