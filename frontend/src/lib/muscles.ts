import type { MuscleSets, WorkoutSet } from "@/api/types";

/** The muscle groups that can be coloured in on the body map. */
export const muscles = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "core",
] as const;

export type Muscle = (typeof muscles)[number];

/** 0 is not trained, 3 is trained the most. */
export type Level = 0 | 1 | 2 | 3;
export type MuscleLevels = Partial<Record<Muscle, Level>>;

/** The number of sets where levels 1, 2 and 3 start. */
export type LevelSteps = readonly [number, number, number];
export const WEEK_STEPS: LevelSteps = [1, 5, 10];
export const WORKOUT_STEPS: LevelSteps = [1, 3, 6];

/** Turns set counts into colours. A full body exercise counts for every muscle. */
export function muscleLevels(counts: MuscleSets[], steps: LevelSteps): MuscleLevels {
  const setsFor = (group: string) =>
    counts.find((c) => c.muscle_group === group)?.sets ?? 0;
  const fullBody = setsFor("full_body");
  return Object.fromEntries(
    muscles.map((muscle) => {
      const sets = setsFor(muscle) + fullBody;
      return [muscle, steps.filter((step) => sets >= step).length];
    }),
  );
}

/** Counts a workout's sets per muscle group, most first. */
export function countMuscleSets(sets: WorkoutSet[]): MuscleSets[] {
  const counts = new Map<string, MuscleSets>();
  for (const { muscle_group, muscle_group_label: label } of sets) {
    const sets = (counts.get(muscle_group)?.sets ?? 0) + 1;
    counts.set(muscle_group, { muscle_group, label, sets });
  }
  return [...counts.values()].sort((a, b) => b.sets - a.sets);
}
