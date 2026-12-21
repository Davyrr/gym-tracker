import type { WorkoutSet } from "@/api/types";

export interface ExerciseBlock {
  exerciseId: number;
  name: string;
  sets: WorkoutSet[];
}

/**
 * Groups a workout's sets by exercise, in the order each exercise was first
 * logged, then appends exercises that were picked but have no sets yet.
 */
export function buildExerciseBlocks(
  sets: WorkoutSet[],
  pending: { id: number; name: string }[] = [],
): ExerciseBlock[] {
  const blocks = new Map<number, ExerciseBlock>();
  const ordered = [...sets].sort((a, b) => a.order - b.order || a.id - b.id);

  for (const set of ordered) {
    let block = blocks.get(set.exercise);
    if (!block) {
      block = { exerciseId: set.exercise, name: set.exercise_name, sets: [] };
      blocks.set(set.exercise, block);
    }
    block.sets.push(set);
  }
  for (const exercise of pending) {
    if (!blocks.has(exercise.id)) {
      blocks.set(exercise.id, { exerciseId: exercise.id, name: exercise.name, sets: [] });
    }
  }
  return [...blocks.values()];
}
