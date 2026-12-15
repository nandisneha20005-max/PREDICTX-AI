import { Cpu, Database, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { formatProbability } from "@/lib/format";
import type { ReadinessResponse } from "@/lib/types";

export function ModelReadinessBanner({
  readiness,
  backendError,
}: {
  readiness: ReadinessResponse | null;
  backendError: string | null;
}) {
  const modelReady = Boolean(readiness?.ready);
  const dbConnected = Boolean(
    readiness?.database.configured && readiness?.database.connected,
  );

  return (
    <div className="space-y-3">
      {/* Live connection & model readiness strip */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-400/15 bg-[#0b1322]/90 px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <StatusIndicator
              tone={modelReady ? "healthy" : backendError ? "critical" : "warning"}
              label={
                modelReady
                  ? `Pipeline Ready (${readiness?.model_name})`
                  : backendError
                    ? "Backend Unreachable"
                    : "Model Not Ready"
              }
              pulse={modelReady}
            />
          </div>

          {readiness && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info">
                Threshold {formatProbability(readiness.classification_threshold, 0)}
              </Badge>
              <Badge variant="neutral">
                Steps: {readiness.pipeline_steps.join(" → ")}
              </Badge>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Database className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <StatusIndicator
            tone={
              dbConnected
                ? "healthy"
                : readiness?.database.configured
                  ? "critical"
                  : "warning"
            }
            label={
              dbConnected
                ? "PostgreSQL Connected"
                : readiness?.database.configured
                  ? "PostgreSQL Error"
                  : "PostgreSQL Unconfigured (Stateless Mode)"
            }
          />
        </div>
      </div>

      {/* Benchmark data limitation notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/[0.07] px-4 py-3 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
        <p className="leading-relaxed">
          <span className="font-semibold text-slate-100">
            Model Scope & Limitations:
          </span>{" "}
          Predictions are statistical estimates generated from the{" "}
          <span className="font-medium text-cyan-200">
            AI4I 2020 synthetic predictive maintenance benchmark
          </span>
          . This model is not yet validated on live factory sensor streams, and all
          maintenance decisions require human engineering review.
        </p>
      </div>
    </div>
  );
}
