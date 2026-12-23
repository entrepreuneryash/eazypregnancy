import React from 'react';

export interface SeriesPoint {
  label: string;
  value: number | null;
}

/**
 * Clean, responsive bar chart for Hydration or daily count metrics.
 */
export function BarTrendChart({
  data,
  maxValue,
  goalValue,
  unit,
  color = '#6E4378',
}: {
  data: SeriesPoint[];
  maxValue: number;
  goalValue?: number;
  unit: string;
  color?: string;
}) {
  const dataMax = Math.max(0, ...data.map((d) => d.value ?? 0));
  const safeMax = Math.max(maxValue, goalValue || 0, dataMax, 1);
  const w = 320;
  const h = 148;
  const padTop = 14;
  const padBottom = 26;
  const chartH = h - padTop - padBottom;
  const barGap = 8;
  const barW = Math.max(8, (w - barGap * (data.length + 1)) / Math.max(1, data.length));
  const goalY = goalValue !== undefined ? padTop + chartH * (1 - goalValue / safeMax) : null;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[148px]" role="img" aria-label={`Trend chart in ${unit}`}>
        {goalY !== null && (
          <>
            <line
              x1={6}
              y1={goalY}
              x2={w - 6}
              y2={goalY}
              stroke="#C9B7D1"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={w - 6}
              y={Math.max(10, goalY - 4)}
              textAnchor="end"
              fill="#7D7184"
              fontSize="9.5"
              fontFamily="DM Sans, sans-serif"
            >
              Guide {goalValue}
            </text>
          </>
        )}

        {data.map((pt, idx) => {
          const val = pt.value ?? 0;
          const valH = val > 0 ? Math.max(3, (val / safeMax) * chartH) : 3;
          const x = barGap + idx * (barW + barGap);
          const y = padTop + chartH - valH;
          return (
            <g key={`${pt.label}-${idx}`}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={valH}
                rx={Math.min(6, barW / 2)}
                fill={val > 0 ? color : '#ECE4F0'}
              />
              {pt.value !== null && val > 0 && data.length <= 10 && (
                <text
                  x={x + barW / 2}
                  y={Math.max(10, y - 4)}
                  textAnchor="middle"
                  fill="#4F4554"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="DM Sans, sans-serif"
                >
                  {val}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={h - 8}
                textAnchor="middle"
                fill="#8C8093"
                fontSize="9.5"
                fontFamily="DM Sans, sans-serif"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Clean line/area chart for Sleep Hours or Mood/Energy history.
 */
export function LineTrendChart({
  data,
  minValue = 0,
  maxValue,
  color = '#6E4378',
  formatValue = (v) => String(v),
}: {
  data: SeriesPoint[];
  minValue?: number;
  maxValue: number;
  color?: string;
  formatValue?: (v: number) => string;
}) {
  const w = 320;
  const h = 152;
  const padX = 20;
  const padTop = 18;
  const padBottom = 26;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBottom;
  const dataMax = Math.max(0, ...data.map((d) => d.value ?? 0));
  const safeMax = Math.max(maxValue, dataMax, minValue + 1);
  const span = Math.max(1, safeMax - minValue);

  const coords = data.map((pt, idx) => {
    const x = data.length === 1 ? w / 2 : padX + (idx / (data.length - 1)) * innerW;
    if (pt.value === null) {
      return { x, y: null as number | null, label: pt.label, value: null as number | null };
    }
    const clamped = Math.max(minValue, Math.min(safeMax, pt.value));
    const y = padTop + innerH * (1 - (clamped - minValue) / span);
    return { x, y, label: pt.label, value: pt.value };
  });

  // Build contiguous line & area segments so unlogged days show clean gaps instead of plunging to 0
  const segments: Array<Array<{ x: number; y: number }>> = [];
  let current: Array<{ x: number; y: number }> = [];
  for (const c of coords) {
    if (c.y === null) {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push({ x: c.x, y: c.y });
    }
  }
  if (current.length > 0) segments.push(current);

  const baseBottomY = (padTop + innerH).toFixed(1);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[152px]" role="img" aria-label="Trend line chart">
        {/* Hairline baseline */}
        <line
          x1={padX}
          y1={padTop + innerH}
          x2={w - padX}
          y2={padTop + innerH}
          stroke="#EFE7F3"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padTop + innerH / 2}
          x2={w - padX}
          y2={padTop + innerH / 2}
          stroke="#F4EEF7"
          strokeWidth="1"
          strokeDasharray="3 4"
        />

        {segments.map((seg, sIdx) => {
          const linePath = seg
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
          const areaPath =
            seg.length > 1
              ? `${linePath} L ${seg[seg.length - 1].x.toFixed(1)} ${baseBottomY} L ${seg[0].x.toFixed(1)} ${baseBottomY} Z`
              : '';
          return (
            <g key={sIdx}>
              {areaPath && <path d={areaPath} fill={color} fillOpacity="0.1" />}
              {seg.length > 1 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        })}

        {coords.map((c, idx) => (
          <g key={`${c.label}-${idx}`}>
            {c.y !== null && c.value !== null ? (
              <>
                <circle cx={c.x} cy={c.y} r="4.2" fill="#FFFFFF" stroke={color} strokeWidth="2.2" />
                {data.length <= 8 && (
                  <text
                    x={c.x}
                    y={Math.max(11, c.y - 9)}
                    textAnchor="middle"
                    fill="#4F4554"
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="DM Sans, sans-serif"
                  >
                    {formatValue(c.value)}
                  </text>
                )}
              </>
            ) : (
              <circle cx={c.x} cy={padTop + innerH} r="2.2" fill="#DDD2E3" />
            )}
            <text
              x={c.x}
              y={h - 8}
              textAnchor="middle"
              fill="#8C8093"
              fontSize="9.5"
              fontFamily="DM Sans, sans-serif"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Horizontal frequency distribution bars for Signals or Mood breakdown.
 */
export function FrequencyBarList({
  items,
  color = '#6E4378',
}: {
  items: Array<{ label: string; count: number }>;
  color?: string;
}) {
  const maxCount = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-[#3C3341] font-medium">{item.label}</span>
              <span className="text-[#7D7184] tabular-nums">
                {item.count} {item.count === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#F1EAF4] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Compact dot/pill consistency strip for Gentle Movement history.
 */
export function ConsistencyDots({
  days,
}: {
  days: Array<{ label: string; done: boolean; logged: boolean }>;
}) {
  return (
    <div className="flex items-center justify-between gap-1.5 py-2">
      {days.map((day, idx) => (
        <div key={`${day.label}-${idx}`} className="flex-1 flex flex-col items-center gap-1.5">
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold transition-colors ${
              day.done
                ? 'bg-[#446B5C] text-white'
                : day.logged
                  ? 'bg-[#EFE7F3] text-[#7D7184]'
                  : 'bg-[#F8F6FA] text-[#C2B7C8]'
            }`}
          >
            {day.done ? '✓' : '·'}
          </span>
          <span className="text-[10.5px] text-[#7D7184]">{day.label}</span>
        </div>
      ))}
    </div>
  );
}
