import { formatProbability, getRiskCategory } from "@/lib/format";

export function ProbabilityGauge({
  probability,
  threshold = 0.72,
}: {
  probability: number;
  threshold?: number;
}) {
  const clamped = Math.max(0, Math.min(1, probability));
  const risk = getRiskCategory(clamped, threshold);

  // Semi-circle arc from 180deg (left) to 0deg (right)
  const radius = 84;
  const cx = 110;
  const cy = 104;
  const circumference = Math.PI * radius;
  const dashLength = clamped * circumference;

  const strokeColor =
    risk === "critical"
      ? "#f43f5e"
      : risk === "elevated"
        ? "#f59e0b"
        : "#10b981";

  const riskLabel =
    risk === "critical"
      ? "Critical Risk"
      : risk === "elevated"
        ? "Elevated Risk"
        : "Low Risk";

  // Angle for threshold marker on semi-circle (pi -> 0)
  const thresholdAngle = Math.PI * (1 - threshold);
  const tx1 = cx + (radius - 10) * Math.cos(thresholdAngle);
  const ty1 = cy - (radius - 10) * Math.sin(thresholdAngle);
  const tx2 = cx + (radius + 10) * Math.cos(thresholdAngle);
  const ty2 = cy - (radius + 10) * Math.sin(thresholdAngle);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 220 130"
        className="w-full max-w-[260px]"
        role="img"
        aria-label={`Failure probability ${formatProbability(clamped)} (${riskLabel})`}
      >
        {/* Background track */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth="14"
          strokeLinecap="round"
        />

        {/* Active probability arc */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${dashLength} ${circumference}`}
          className="transition-all duration-500 ease-out"
        />

        {/* Threshold marker */}
        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke="#f8fafc"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Center probability readout */}
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          className="fill-slate-100 font-mono text-3xl font-bold"
        >
          {formatProbability(clamped, 1)}
        </text>
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fill={strokeColor}
          className="text-xs font-semibold uppercase tracking-wider"
        >
          {riskLabel}
        </text>

        {/* Scale labels */}
        <text x="20" y="122" className="fill-slate-500 font-mono text-[10px]">
          0%
        </text>
        <text
          x={cx}
          y="122"
          textAnchor="middle"
          className="fill-slate-400 font-mono text-[10px]"
        >
          Threshold {formatProbability(threshold, 0)}
        </text>
        <text
          x="200"
          y="122"
          textAnchor="end"
          className="fill-slate-500 font-mono text-[10px]"
        >
          100%
        </text>
      </svg>
    </div>
  );
}
