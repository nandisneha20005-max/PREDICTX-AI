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
import { EmptyState } from "@/components/ui/states";
import { formatDateTime, formatProbability, getRiskCategory } from "@/lib/format";
import type { PredictionRecord } from "@/lib/types";

export function PredictionActivityCard({
  predictions,
  threshold,
  dbUnavailable,
}: {
  predictions: PredictionRecord[];
  threshold: number;
  dbUnavailable: boolean;
}) {
  // Display oldest -> newest left-to-right in the bar chart (up to 12 most recent).
  const chartItems = [...predictions].slice(0, 12).reverse();
  const thresholdY = 100 - threshold * 100;

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div>
          <CardTitle>Recent Prediction Activity</CardTitle>
          <CardDescription>
            Failure probability vs {formatProbability(threshold, 0)} classification threshold
          </CardDescription>
        </div>
        <Link
          href="/history"
          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
        >
          History <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {dbUnavailable ? (
          <EmptyState
            title="Prediction History Unavailable"
            description="Persisted prediction logs require PostgreSQL. You can still run stateless predictions in New Prediction."
          />
        ) : predictions.length === 0 ? (
          <EmptyState
            title="No Predictions Recorded"
            description="Run a prediction from New Prediction to see probability trends here."
          />
        ) : (
          <>
            {/* SVG probability bar chart with threshold line */}
            <div className="rounded-lg border border-slate-400/10 bg-[#080f1d]/80 p-3">
              <svg
                viewBox="0 0 360 110"
                className="h-32 w-full"
                role="img"
                aria-label="Recent failure probability chart"
              >
                {/* Threshold line */}
                <line
                  x1="0"
                  y1={thresholdY}
                  x2="360"
                  y2={thresholdY}
                  stroke="#f43f5e"
                  strokeOpacity="0.65"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                {chartItems.map((item, idx) => {
                  const slotWidth = 360 / chartItems.length;
                  const barWidth = Math.min(22, slotWidth * 0.58);
                  const x = idx * slotWidth + (slotWidth - barWidth) / 2;
                  const height = Math.max(4, item.failure_probability * 100);
                  const y = 100 - height;
                  const risk = getRiskCategory(item.failure_probability, threshold);
                  const fill =
                    risk === "critical"
                      ? "#f43f5e"
                      : risk === "elevated"
                        ? "#f59e0b"
                        : "#06b6d4";

                  return (
                    <rect
                      key={item.id}
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx="3"
                      fill={fill}
                      fillOpacity="0.88"
                    >
                      <title>
                        {`#${item.id}: ${formatProbability(item.failure_probability)} (${formatDateTime(item.created_at)})`}
                      </title>
                    </rect>
                  );
                })}
              </svg>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>Last {chartItems.length} predictions</span>
                <span className="text-rose-400">
                  Dashed line: {formatProbability(threshold, 0)} threshold
                </span>
              </div>
            </div>

            {/* Compact recent list */}
            <ul className="divide-y divide-slate-400/10">
              {predictions.slice(0, 4).map((rec) => {
                const risk = getRiskCategory(rec.failure_probability, threshold);
                return (
                  <li
                    key={rec.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-medium text-slate-200">
                        Prediction #{rec.id}
                      </span>
                      <span className="ml-2 text-slate-500">
                        {rec.machine_id ? `Machine #${rec.machine_id}` : "Unassigned"} · Type {rec.product_type}
                      </span>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatDateTime(rec.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-semibold text-slate-100">
                        {formatProbability(rec.failure_probability)}
                      </span>
                      <Badge
                        variant={
                          risk === "critical"
                            ? "danger"
                            : risk === "elevated"
                              ? "warning"
                              : "success"
                        }
                      >
                        {rec.predicted_failure ? "Failure Risk" : "Normal"}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
