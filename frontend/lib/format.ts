export type RiskCategory = "low" | "elevated" | "critical";

export function formatProbability(value: number, decimals = 1): string {
  const clamped = Math.max(0, Math.min(1, value));
  return `${(clamped * 100).toFixed(decimals)}%`;
}

export function getRiskCategory(probability: number, threshold = 0.72): RiskCategory {
  if (probability >= threshold) return "critical";
  if (probability >= threshold * 0.65) return "elevated";
  return "low";
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(decimals);
}
