interface ProgressBarProps {
  value: number;
  max?: number;
  className?: string;
  tone?: "brand" | "accent";
}

export function ProgressBar({ value, max = 100, className = "", tone = "brand" }: ProgressBarProps) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  const fill = tone === "accent" ? "bg-accent-500" : "bg-brand-500";
  return (
    <div className={`h-3 w-full overflow-hidden rounded-full bg-sand-200 ${className}`}>
      <div
        className={`h-full rounded-full ${fill} transition-[width] duration-500 ease-out`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
