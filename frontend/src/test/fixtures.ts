import type {
  Exercise,
  NewRecord,
  PlannedExercise,
  ProgressPoint,
  WorkoutDetail,
  WorkoutSet,
} from "@/api/types";

export const bench: Exercise = {
  id: 10,
  name: "Bench Press",
  muscle_group: "chest",
  muscle_group_label: "Chest",
  equipment: "barbell",
  equipment_label: "Barbell",
  is_custom: false,
};

export const squat: Exercise = {
  id: 11,
  name: "Back Squat",
  muscle_group: "quads",
  muscle_group_label: "Quads",
  equipment: "barbell",
  equipment_label: "Barbell",
  is_custom: false,
};

export function makeWorkout(overrides: Partial<WorkoutDetail> = {}): WorkoutDetail {
  return {
    id: 7,
    date: "2026-12-21",
    notes: "",
    started_at: "2026-12-21T17:05:00Z",
    finished_at: null,
    duration_seconds: null,
    is_active: true,
    exercises: [],
    sets: [],
    ...overrides,
  };
}

export function makePlan(overrides: Partial<PlannedExercise> = {}): PlannedExercise {
  return {
    exercise: bench.id,
    exercise_name: bench.name,
    target_sets: 3,
    ...overrides,
  };
}

export function makeSet(overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: 100,
    exercise: bench.id,
    exercise_name: bench.name,
    muscle_group: "chest",
    muscle_group_label: "Chest",
    order: 1,
    weight_kg: "80.00",
    reps: 8,
    rpe: null,
    estimated_1rm: "101.3",
    ...overrides,
  };
}

export function makeRecord(overrides: Partial<NewRecord> = {}): NewRecord {
  return {
    kind: "weight",
    value: "82.50",
    previous: "80.00",
    set_id: 100,
    weight_kg: "82.50",
    reps: 8,
    exercise: bench.id,
    exercise_name: bench.name,
    ...overrides,
  };
}

export function makePoint(overrides: Partial<ProgressPoint> = {}): ProgressPoint {
  return {
    workout_id: 7,
    date: "2026-12-21",
    set_id: 100,
    weight_kg: "80.00",
    reps: 8,
    estimated_1rm: "101.3",
    ...overrides,
  };
}
