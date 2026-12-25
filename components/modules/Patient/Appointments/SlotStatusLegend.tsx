"use client"

interface SlotStatusLegendProps {
  variant?: "default" | "compact"
  className?: string
}

export const SlotStatusLegend = ({
  variant = "default",
  className = "",
}: SlotStatusLegendProps) => {
  const isCompact = variant === "compact"
  const swatchSize = isCompact ? "size-2.5" : "size-3"
  const itemGap = isCompact ? "gap-1.5" : "gap-2"

  return (
    <div
      className={`flex flex-wrap items-center rounded-xl border text-xs ${
        isCompact
          ? "gap-x-4 gap-y-1.5 border-slate-200 bg-slate-50/80 px-3 py-2 text-slate-600"
          : "gap-x-5 gap-y-2 bg-muted/30 px-3.5 py-2.5 text-muted-foreground"
      } ${className}`.trim()}
      aria-label="Appointment slot status legend"
    >
      <span
        className={`inline-flex items-center ${itemGap} font-medium ${
          isCompact ? "text-slate-700" : "text-foreground"
        }`}
      >
        <span
          className={`${swatchSize} rounded-xs border ${
            isCompact ? "border-slate-300 bg-white" : "border-border bg-background"
          }`}
          aria-hidden="true"
        />
        Available
      </span>
      <span className={`inline-flex items-center ${itemGap} font-medium text-emerald-900`}>
        <span
          className={`${swatchSize} rounded-xs border border-emerald-600 bg-emerald-100`}
          aria-hidden="true"
        />
        Selected
      </span>
      <span className={`inline-flex items-center ${itemGap} font-medium text-amber-900`}>
        <span
          className={`${swatchSize} shrink-0 rounded-xs border border-amber-400 bg-amber-100`}
          aria-hidden="true"
        />
        <span>
          In process <span className="font-normal text-amber-800">(someone is booking this slot)</span>
        </span>
      </span>
    </div>
  )
}
