export type IndicatorTone = "healthy" | "warning" | "critical" | "info" | "muted";

const dotColors: Record<IndicatorTone, string> = {
  healthy: "bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.55)]",
  warning: "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.5)]",
  critical: "bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.55)]",
  info: "bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.5)]",
  muted: "bg-slate-500",
};

const textColors: Record<IndicatorTone, string> = {
  healthy: "text-emerald-300",
  warning: "text-amber-300",
  critical: "text-rose-300",
  info: "text-cyan-300",
  muted: "text-slate-400",
};

export function StatusIndicator({
  tone,
  label,
  pulse = false,
}: {
  tone: IndicatorTone;
  label: string;
  pulse?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium">
      <span className="relative flex h-2 w-2">
        {pulse && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${dotColors[tone]}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dotColors[tone]}`} />
      </span>
      <span className={textColors[tone]}>{label}</span>
    </span>
  );
}
