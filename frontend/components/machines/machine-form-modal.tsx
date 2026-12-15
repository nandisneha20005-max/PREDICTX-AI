"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  Machine,
  MachineCreate,
  MachineStatus,
  MachineUpdate,
  ProductType,
} from "@/lib/types";

interface MachineFormModalProps {
  mode: "create" | "edit";
  initial?: Machine | null;
  onClose: () => void;
  onSubmit: (payload: MachineCreate | MachineUpdate) => Promise<void>;
}

const PRODUCT_TYPES: Array<{ value: ProductType; label: string }> = [
  { value: "L", label: "L — Low Quality Variant" },
  { value: "M", label: "M — Medium Quality Variant" },
  { value: "H", label: "H — High Quality Variant" },
];

const STATUS_OPTIONS: Array<{ value: MachineStatus; label: string }> = [
  { value: "operational", label: "Operational" },
  { value: "warning", label: "Warning" },
  { value: "maintenance", label: "Maintenance" },
  { value: "offline", label: "Offline" },
];

export function MachineFormModal({
  mode,
  initial,
  onClose,
  onSubmit,
}: MachineFormModalProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [machineType, setMachineType] = useState<ProductType>(
    initial?.machine_type ?? "M",
  );
  const [location, setLocation] = useState(initial?.location ?? "");
  const [status, setStatus] = useState<MachineStatus>(
    initial?.status ?? "operational",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Machine name is required.");
      return;
    }
    if (trimmedName.length > 120) {
      setError("Machine name must be 120 characters or fewer.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name: trimmedName,
        machine_type: machineType,
        location: location.trim() || null,
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save machine.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="machine-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-400/20 bg-[#0b1322] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-400/10 px-5 py-4">
          <h2 id="machine-modal-title" className="text-sm font-semibold text-slate-100">
            {mode === "create" ? "Register New Machine" : `Edit ${initial?.name}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800/70 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="machine-name"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Machine Name *
            </label>
            <input
              id="machine-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. CNC-Mill-01"
              className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="machine-type"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Product Type *
              </label>
              <select
                id="machine-type"
                value={machineType}
                onChange={(e) => setMachineType(e.target.value as ProductType)}
                className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {PRODUCT_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="machine-status"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Operational Status
              </label>
              <select
                id="machine-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MachineStatus)}
                className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="machine-location"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Location
            </label>
            <input
              id="machine-location"
              type="text"
              maxLength={200}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Assembly Bay B"
              className="w-full rounded-lg border border-slate-400/20 bg-[#080f1d] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-400/10 pt-4">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {mode === "create" ? "Register Machine" : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
