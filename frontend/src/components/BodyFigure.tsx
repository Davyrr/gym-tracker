import { bodyBack, bodyFront } from "@/assets/bodyOutlines";
import { muscles, type Level, type MuscleLevels } from "@/lib/muscles";

const fills: Record<Level, string> = {
  0: "fill-muscle-0",
  1: "fill-muscle-1",
  2: "fill-muscle-2",
  3: "fill-muscle-3",
};

const sides = [
  { outlines: bodyFront, viewBox: "50 90 628 1258" },
  { outlines: bodyBack, viewBox: "772 90 628 1258" },
];

interface BodyFigureProps {
  levels: MuscleLevels;
  className?: string;
}

/** A body from the front and the back, with the trained muscles coloured in. */
export function BodyFigure({ levels, className = "" }: BodyFigureProps) {
  return (
    <div aria-hidden="true" className={`flex justify-center gap-4 ${className}`}>
      {sides.map(({ outlines, viewBox }) => (
        <svg key={viewBox} viewBox={viewBox} className="h-full min-w-0">
          <path d={outlines.other} className="fill-body" />
          {muscles.map((muscle) => (
            <path
              key={muscle}
              d={outlines[muscle]}
              className={`muscle ${fills[levels[muscle] ?? 0]}`}
            />
          ))}
        </svg>
      ))}
    </div>
  );
}
