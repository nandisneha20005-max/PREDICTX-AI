import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatProbability, getRiskCategory } from "@/lib/format";
import type { PredictionRequest, PredictionResponse } from "@/lib/types";
import { ProbabilityGauge } from "./probability-gauge";

function getMaintenanceGuidance(probability: number, threshold: number) {
  const risk = getRiskCategory(probability, threshold);
  if (risk === "critical") {
    return {
      title: "Suggested Engineering Review: Immediate Inspection",
      items: [
        "Verify torque load, rotational speed, and accumulated tool wear on the physical unit.",
        "Consider scheduling a preventive/corrective inspection before the next production cycle.",
        "Cross-check recent alert history and physical diagnostics before taking the asset offline.",
      ],
    };
  }
  if (risk === "elevated") {
    return {
      title: "Suggested Engineering Review: Increased Monitoring",
      items: [
        "Monitor subsequent sensor readings for upward drift in tool wear or thermal differential.",
        "Review upcoming preventive maintenance intervals for this asset.",
      ],
    };
  }
  return {
    title: "Suggested Engineering Review: Standard Operation",
    items: [
      "Estimated risk is below the classification threshold; continue standard operating procedures.",
      "Maintain scheduled routine inspections as defined by plant policy.",
    ],
  };
}

export function PredictionResultPanel({
  result,
  inputs,
}: {
  result: PredictionResponse;
  inputs: PredictionRequest;
}) {
  const risk = getRiskCategory(
    result.failure_probability,
    result.classification_threshold,
  );
  const guidance = getMaintenanceGuidance(
    result.failure_probability,
    result.classification_threshold,
  );

  const sensorSummary = [
    { label: "Air Temp", value: `${inputs.air_temperature_k} K` },
    { label: "Process Temp", value: `${inputs.process_temperature_k} K` },
    { label: "Speed", value: `${inputs.rotational_speed_rpm} rpm` },
    { label: "Torque", value: `${inputs.torque_nm} Nm` },
    { label: "Tool Wear", value: `${inputs.tool_wear_min} min` },
    { label: "Product Type", value: `Type ${inputs.product_type}` },
  ];

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Prediction Result</CardTitle>
          <CardDescription>
            Model: <span className="font-mono text-slate-300">{result.model_name}</span> · Threshold{" "}
            <span className="font-mono text-slate-300">
              {formatProbability(result.classification_threshold, 0)}
            </span>
          </CardDescription>
        </div>
        <Badge
          variant={
            result.predicted_failure
              ? "danger"
              : risk === "elevated"
                ? "warning"
                : "success"
          }
        >
          {result.predicted_failure ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Failure Risk Detected
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Normal Operation
            </>
          )}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-xl border border-slate-400/10 bg-[#080f1d]/80 py-5">
          <ProbabilityGauge
            probability={result.failure_probability}
            threshold={result.classification_threshold}
          />
        </div>

        {/* Sensor values used */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Sensor Readings Evaluated
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {sensorSummary.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-400/10 bg-[#080f1d]/70 px-3 py-2"
              >
                <p className="text-[11px] text-slate-500">{item.label}</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-slate-200">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Human-reviewed maintenance guidance */}
        <div
          className={`rounded-xl border p-4 ${
            risk === "critical"
              ? "border-rose-500/25 bg-rose-500/[0.07]"
              : risk === "elevated"
                ? "border-amber-500/25 bg-amber-500/[0.07]"
                : "border-emerald-500/20 bg-emerald-500/[0.06]"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <AlertTriangle className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>{guidance.title}</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-300">
            {guidance.items.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        {/* Benchmark limitation disclaimer */}
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-400/10 bg-[#080f1d]/60 px-3.5 py-3 text-[11px] text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" aria-hidden="true" />
          <p className="leading-relaxed">
            This output is a statistical estimate from the AI4I 2020 benchmark-trained
            XGBoost pipeline, not a guaranteed real-world forecast. All maintenance
            actions require human engineering review.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
