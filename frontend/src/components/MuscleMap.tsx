import type { MuscleSets } from "@/api/types";
import { plural } from "@/lib/format";
import { muscleLevels, type LevelSteps } from "@/lib/muscles";

import { BodyFigure } from "./BodyFigure";

interface MuscleMapProps {
  counts: MuscleSets[]; // most sets first
  steps: LevelSteps;
}

/** The body map next to the same numbers as a list. */
export function MuscleMap({ counts, steps }: MuscleMapProps) {
  const [low, medium, high] = steps;
  return (
    <div className="mt-4 grid items-center gap-6 sm:grid-cols-2">
      <div>
        <BodyFigure levels={muscleLevels(counts, steps)} className="h-72" />
        <ul className="text-muted mt-4 flex justify-center gap-4 text-xs">
          <LegendItem fill="bg-muscle-1" label={`${low} to ${medium - 1}`} />
          <LegendItem fill="bg-muscle-2" label={`${medium} to ${high - 1}`} />
          <LegendItem fill="bg-muscle-3" label={`${high}+ sets`} />
        </ul>
      </div>
      <ul className="divide-line divide-y text-sm">
        {counts.map(({ muscle_group, label, sets }) => (
          <li key={muscle_group} className="flex items-baseline justify-between py-1.5">
            <span>{label}</span> <span className="text-muted">{plural(sets, "set")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LegendItem({ fill, label }: { fill: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`size-3 rounded-sm ${fill}`} />
      {label}
    </li>
  );
}
