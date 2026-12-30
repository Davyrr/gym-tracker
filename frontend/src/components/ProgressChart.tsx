import { useState, type KeyboardEvent, type PointerEvent } from "react";

import type { ProgressPoint } from "@/api/types";
import { useElementWidth } from "@/hooks/useElementWidth";
import { dateTicks, nearestIndex, niceTicks } from "@/lib/chart";
import { formatDate, formatKg } from "@/lib/format";

const HEIGHT = 240;
const MARGIN = { top: 24, right: 24, bottom: 28, left: 40 };
const PLOT_BOTTOM = HEIGHT - MARGIN.bottom;
const TOOLTIP_WIDTH = 116;

/**
 * A line chart of the estimated 1-rep max, one point per workout.
 * Point at it, tap it or use the arrow keys to read a single workout.
 */
export function ProgressChart({ points }: { points: ProgressPoint[] }) {
  const [ref, width] = useElementWidth();
  const [selected, setSelected] = useState<number | null>(null);

  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return null;

  const label =
    `Estimated 1-rep max: ${formatKg(first.estimated_1rm)} kg on ${formatDate(first.date)}, ` +
    `${formatKg(last.estimated_1rm)} kg on ${formatDate(last.date)}.`;

  const handleKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === "Escape") setSelected(null);
    if (step === undefined) return;
    event.preventDefault();
    setSelected((current) =>
      current === null
        ? points.length - 1
        : Math.min(points.length - 1, Math.max(0, current + step)),
    );
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onBlur={() => setSelected(null)}
      className="focus-visible:outline-accent relative rounded-lg focus-visible:outline-2"
      style={{ height: HEIGHT }}
    >
      {width > 0 && (
        <Plot points={points} width={width} selected={selected} onSelect={setSelected} />
      )}
    </div>
  );
}

interface PlotProps {
  points: ProgressPoint[];
  width: number;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

function Plot({ points, width, selected, onSelect }: PlotProps) {
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const days = points.map((p) => Date.parse(p.date));
  const values = points.map((p) => Number(p.estimated_1rm));

  // Workouts sit at their real dates, so a break from training shows as a gap.
  const firstDay = Math.min(...days);
  const lastDay = Math.max(...days);
  const x = (day: number) =>
    MARGIN.left +
    (lastDay === firstDay ? 0.5 : (day - firstDay) / (lastDay - firstDay)) * plotWidth;

  // The axis doesn't start at 0: strength changes by a few percent at a time.
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  const low = yTicks[0] ?? 0;
  const high = yTicks.at(-1) ?? 1;
  const y = (value: number) =>
    PLOT_BOTTOM - ((value - low) / (high - low)) * (PLOT_BOTTOM - MARGIN.top);

  const dots = points.map((point, i) => ({
    point,
    x: x(days[i] ?? firstDay),
    y: y(values[i] ?? low),
  }));
  const active = selected === null ? undefined : dots[selected];
  const last = dots.at(-1);
  // With a lot of workouts the dots would touch, so only the line is drawn.
  const showDots = plotWidth / points.length >= 14;

  const selectNearest = (event: PointerEvent<SVGSVGElement>) => {
    const pointerX = event.clientX - event.currentTarget.getBoundingClientRect().left;
    onSelect(
      nearestIndex(
        dots.map((dot) => dot.x),
        pointerX,
      ),
    );
  };

  return (
    <>
      <svg
        width={width}
        height={HEIGHT}
        aria-hidden="true"
        className="block touch-pan-y text-xs"
        onPointerDown={selectNearest}
        onPointerMove={selectNearest}
        onPointerLeave={(event) => {
          // After a tap the value stays, or it would be gone before you read it.
          if (event.pointerType === "mouse") onSelect(null);
        }}
      >
        {/* Makes the empty space between the lines react to the pointer too. */}
        <rect width={width} height={HEIGHT} fill="transparent" />

        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-line"
            />
            <text
              x={MARGIN.left - 8}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="central"
              className="fill-muted tabular-nums"
            >
              {tick}
            </text>
          </g>
        ))}
        {dateTicks(firstDay, lastDay, Math.floor(plotWidth / 75)).map((day) => (
          <text
            key={day}
            x={x(day)}
            y={HEIGHT - 8}
            textAnchor="middle"
            className="fill-muted"
          >
            {axisDate.format(day)}
          </text>
        ))}

        {active && (
          <line
            x1={active.x}
            x2={active.x}
            y1={MARGIN.top}
            y2={PLOT_BOTTOM}
            className="stroke-line-strong"
          />
        )}
        <polyline
          points={dots.map((dot) => `${dot.x},${dot.y}`).join(" ")}
          pathLength={1} // lets the CSS draw the line without knowing its length
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="chart-line stroke-accent"
        />
        {dots.map(
          (dot) =>
            (showDots || dot === active || dot === last) && (
              <circle
                key={dot.point.workout_id}
                cx={dot.x}
                cy={dot.y}
                r={dot === active ? 6 : 4}
                strokeWidth={2}
                className="chart-dot fill-accent stroke-surface"
              />
            ),
        )}
        {last && !active && (
          <text
            x={last.x}
            y={last.y - 12}
            textAnchor="middle"
            className="fill-ink font-semibold"
          >
            {formatKg(last.point.estimated_1rm)}
          </text>
        )}
      </svg>

      {active && <Tooltip point={active.point} x={active.x} chartWidth={width} />}
    </>
  );
}

const axisDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

interface TooltipProps {
  point: ProgressPoint;
  x: number;
  chartWidth: number;
}

function Tooltip({ point, x, chartWidth }: TooltipProps) {
  // Beside the point, on the side with more room, so it never covers it.
  const left = x > chartWidth / 2 ? x - TOOLTIP_WIDTH - 12 : x + 12;
  return (
    <div
      role="status"
      className="border-line bg-surface pointer-events-none absolute top-2 rounded-lg border px-3 py-2 text-xs shadow-sm"
      style={{ left, width: TOOLTIP_WIDTH }}
    >
      <p className="text-sm font-semibold">{formatKg(point.estimated_1rm)} kg</p>
      <p className="text-muted">
        {formatKg(point.weight_kg)} kg × {point.reps}
      </p>
      <p className="text-muted">{formatDate(point.date)}</p>
    </div>
  );
}
