"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Activity, RotateCcw, Sparkles } from "lucide-react";
import { PredictionResultPanel } from "@/components/predict/prediction-result-panel";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { api, ApiClientError } from "@/lib/api";
import type {
  Machine,
  PredictionRequest,
  PredictionResponse,
  ProductType,
} from "@/lib/types";

interface FormState {
  air_temperature_k: string;
  process_temperature_k: string;
  rotational_speed_rpm: string;
  torque_nm: string;
  tool_wear_min: string;
  product_type: ProductType;
  machine_id: string;
}

const NORMAL_PRESET: Omit<FormState, "machine_id"> = {
  air_temperature_k: "298.1",
  process_temperature_k: "308.6",
  rotational_speed_rpm: "1551",
  torque_nm: "42.8",
  tool_wear_min: "15",
  product_type: "M",
};

const HIGH_RISK_PRESET: Omit<FormState, "machine_id"> = {
  air_temperature_k: "303.5",
  process_temperature_k: "312.0",
  rotational_speed_rpm: "1250",
  torque_nm: "72.5",
  tool_wear_min: "230",
  product_type: "L",
};

function PredictContent() {
  const searchParams = useSearchParams();
  const initialMachineId = searchParams.get("machine_id") ?? "";

  const [form, setForm] = useState<FormState>({
    ...NORMAL_PRESET,
    machine_id: initialMachineId,
  });
  const [machines, setMachines] = useState<Machine[]>([]);
  const [dbAvailable, setDbAvailable] = useState<boolean | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [lastInputs, setLastInputs] = useState<PredictionRequest | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadMachines() {
      try {
        const list = await api.machines.list({ limit: 200 });
        if (!cancelled) {
          setMachines(list);
          setDbAvailable(true);
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiClientError && err.isDatabaseUnavailable) {
            setDbAvailable(false);
          } else {
            setDbAvailable(false);
          }
        }
      }
    }
    void loadMachines();
    return () => {
      cancelled = true;
    };
  }, []);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function validateAndBuildPayload(): PredictionRequest | null {
    const air = Number(form.air_temperature_k);
    const process = Number(form.process_temperature_k);
    const speed = Number(form.rotational_speed_rpm);
    const torque = Number(form.torque_nm);
    const wear = Number(form.tool_wear_min);

    if (!Number.isFinite(air) || air <= 0) {
      setValidationError("Air temperature (K) must be greater than 0.");
      return null;
    }
    if (!Number.isFinite(process) || process <= 0) {
      setValidationError("Process temperature (K) must be greater than 0.");
      return null;
    }
    if (!Number.isFinite(speed) || speed < 0) {
      setValidationError("Rotational speed (rpm) must be 0 or greater.");
      return null;
    }
    if (!Number.isFinite(torque) || torque < 0) {
      setValidationError("Torque (Nm) must be 0 or greater.");
      return null;
    }
    if (!Number.isFinite(wear) || wear < 0) {
      setValidationError("Tool wear (min) must be 0 or greater.");
      return null;
    }

    return {
      air_temperature_k: air,
      process_temperature_k: process,
      rotational_speed_rpm: speed,
      torque_nm: torque,
      tool_wear_min: wear,
      product_type: form.product_type,
    };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);
    setApiError(null);

    const payload = validateAndBuildPayload();
    if (!payload) return;

    const machineId =
      dbAvailable && form.machine_id ? Number(form.machine_id) : undefined;

    setSubmitting(true);
    try {
      const response = await api.predictions.predict(payload, machineId);
      setResult(response);
      setLastInputs(payload);
    } catch (err) {
      setApiError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Prediction"
        description="Submit raw machine sensor readings to estimate failure risk using the fitted XGBoost pipeline."
        badge="Threshold 72%"
        badgeVariant="info"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setForm((prev) => ({ ...prev, ...NORMAL_PRESET }))
              }
              icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Normal Sample
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setForm((prev) => ({ ...prev, ...HIGH_RISK_PRESET }))
              }
              icon={<Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              High-Stress Sample
            </Button>
          </div>
        }
      />

      {apiError !== null && <ErrorState error={apiError} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Input Form */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div>
              <CardTitle>Sensor Input Parameters</CardTitle>
              <CardDescription>
                All six AI4I 2020 features are passed directly to the saved pipeline.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {validationError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                >
                  {validationError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="air-temp"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Air Temperature (K) *
                  </label>
                  <input
                    id="air-temp"
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={form.air_temperature_k}
                    onChange={(e) =>
                      updateField("air_temperature_k", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Ambient air temperature in kelvin (&gt; 0).
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="process-temp"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Process Temperature (K) *
                  </label>
                  <input
                    id="process-temp"
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={form.process_temperature_k}
                    onChange={(e) =>
                      updateField("process_temperature_k", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Operating process temperature in kelvin (&gt; 0).
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="rot-speed"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Rotational Speed (rpm) *
                  </label>
                  <input
                    id="rot-speed"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={form.rotational_speed_rpm}
                    onChange={(e) =>
                      updateField("rotational_speed_rpm", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Spindle speed in revolutions per minute (≥ 0).
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="torque"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Torque (Nm) *
                  </label>
                  <input
                    id="torque"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={form.torque_nm}
                    onChange={(e) => updateField("torque_nm", e.target.value)}
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Rotational torque in newton-metres (≥ 0).
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="tool-wear"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Tool Wear (min) *
                  </label>
                  <input
                    id="tool-wear"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={form.tool_wear_min}
                    onChange={(e) =>
                      updateField("tool_wear_min", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Accumulated cutting tool wear in minutes (≥ 0).
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="product-type"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Product Type *
                  </label>
                  <select
                    id="product-type"
                    value={form.product_type}
                    onChange={(e) =>
                      updateField("product_type", e.target.value as ProductType)
                    }
                    className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="L">L — Low</option>
                    <option value="M">M — Medium</option>
                    <option value="H">H — High</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Quality variant category (L, M, or H).
                  </p>
                </div>
              </div>

              {/* Optional machine link */}
              <div>
                <label
                  htmlFor="machine-link"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Link to Machine (Optional)
                </label>
                <select
                  id="machine-link"
                  disabled={!dbAvailable}
                  value={dbAvailable ? form.machine_id : ""}
                  onChange={(e) => updateField("machine_id", e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 disabled:cursor-not-allowed disabled:opacity-50 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="">
                    {dbAvailable === false
                      ? "Stateless mode (PostgreSQL not configured)"
                      : "Unassigned (do not link to a machine)"}
                  </option>
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (#{m.id} · Type {m.machine_type})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  {dbAvailable
                    ? "Linking a machine persists the prediction and triggers an alert if risk ≥ 72%."
                    : "Predictions run normally without a database; history persistence requires PostgreSQL."}
                </p>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  loading={submitting}
                  className="w-full"
                  icon={<Activity className="h-4 w-4" aria-hidden="true" />}
                >
                  Run Failure Risk Prediction
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Result Panel */}
        <div className="lg:col-span-6">
          {result && lastInputs ? (
            <PredictionResultPanel result={result} inputs={lastInputs} />
          ) : (
            <EmptyState
              title="Awaiting Sensor Readings"
              description="Enter the six machine sensor values or load a sample preset, then submit to compute failure probability."
              icon={<Activity className="h-5 w-5" aria-hidden="true" />}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function PredictPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-400">Loading prediction form...</div>}>
      <PredictContent />
    </Suspense>
  );
}
