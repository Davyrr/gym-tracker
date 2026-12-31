import type { PlannedExercise, WorkoutSet } from "@/api/types";

export interface ExerciseBlock {
  exerciseId: number;
  name: string;
  sets: WorkoutSet[];
  /** How many sets you plan to do, if you picked a number. */
  targetSets: number | null;
}

/**
 * Groups a workout's sets by exercise, in the order each exercise was first
 * logged, then appends exercises that were added but have no sets yet.
 */
export function buildExerciseBlocks(
  sets: WorkoutSet[],
  planned: PlannedExercise[] = [],
): ExerciseBlock[] {
  const blocks = new Map<number, ExerciseBlock>();
  const ordered = [...sets].sort((a, b) => a.order - b.order || a.id - b.id);

  for (const set of ordered) {
    let block = blocks.get(set.exercise);
    if (!block) {
      block = {
        exerciseId: set.exercise,
        name: set.exercise_name,
        sets: [],
        targetSets: null,
      };
      blocks.set(set.exercise, block);
    }
    block.sets.push(set);
  }
  for (const { exercise, exercise_name, target_sets } of planned) {
    const block = blocks.get(exercise);
    if (block) {
      block.targetSets = target_sets;
    } else {
      blocks.set(exercise, {
        exerciseId: exercise,
        name: exercise_name,
        sets: [],
        targetSets: target_sets,
      });
    }
  }
  return [...blocks.values()];
}
