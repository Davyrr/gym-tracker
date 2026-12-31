// Shapes of the JSON returned by the Django API.

export interface User {
  id: number;
  username: string;
}

export interface MeResponse {
  user: User | null;
}

export interface Exercise {
  id: number;
  name: string;
  muscle_group: string;
  muscle_group_label: string;
  equipment: string;
  equipment_label: string;
  is_custom: boolean;
}

export interface NewExercise {
  name: string;
  muscle_group: string;
  equipment: string;
}

export interface Option {
  value: string;
  label: string;
}

export interface ExerciseChoices {
  muscle_groups: Option[];
  equipment: Option[];
}

export interface WorkoutSummary {
  id: number;
  date: string; // YYYY-MM-DD
  notes: string;
  started_at: string; // ISO datetime
  finished_at: string | null; // null while in progress
  duration_seconds: number | null;
  set_count: number;
  total_volume: string; // decimal as string, in kg
  exercise_names: string[]; // in the order they were done
}

export interface WorkoutSet {
  id: number;
  exercise: number;
  exercise_name: string;
  muscle_group: string;
  muscle_group_label: string;
  order: number;
  weight_kg: string; // decimal as string
  reps: number;
  rpe: string | null;
  estimated_1rm: string;
}

/** An exercise added to a workout, with how many sets you plan to do. */
export interface PlannedExercise {
  exercise: number;
  exercise_name: string;
  target_sets: number;
}

export interface WorkoutDetail {
  id: number;
  date: string;
  notes: string;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
  is_active: boolean;
  exercises: PlannedExercise[]; // in the order they were added
  sets: WorkoutSet[];
}

export interface NewWorkoutSet {
  exercise: number;
  weight_kg: string;
  reps: number;
  rpe?: string | null;
}

export interface PreviousSet {
  weight_kg: string;
  reps: number;
  rpe: string | null;
}

export interface LastPerformance {
  last: { workout_id: number; date: string; sets: PreviousSet[] } | null;
}

/** What to lift next, worked out from your recent workouts. */
export interface Suggestion {
  weight_kg: string; // decimal as string
  reps: number;
  kind: "increase" | "more_reps" | "repeat" | "deload";
  reason: string;
}

/** How many sets trained a muscle group. */
export interface MuscleSets {
  muscle_group: string;
  label: string;
  sets: number;
}

export type RecordKind = "weight" | "estimated_1rm" | "reps";

/** A personal record broken in a workout, with the set that did it. */
export interface NewRecord {
  kind: RecordKind;
  value: string; // kg, or a number of reps
  previous: string; // the old best
  set_id: number;
  weight_kg: string; // decimal as string
  reps: number;
  exercise: number;
  exercise_name: string;
}

/** One of your all-time bests for an exercise, with the workout it's from. */
export interface ExerciseRecord {
  kind: RecordKind;
  value: string; // kg, or a number of reps
  set_id: number;
  weight_kg: string; // decimal as string
  reps: number;
  workout_id: number;
  date: string; // YYYY-MM-DD
}

/** The best set of one workout, by estimated 1-rep max. */
export interface ProgressPoint {
  workout_id: number;
  date: string; // YYYY-MM-DD
  set_id: number;
  weight_kg: string; // decimal as string
  reps: number;
  estimated_1rm: string; // decimal as string, in kg
}

/** Rep range and weight jump used for suggestions on one exercise. */
export interface ExerciseSettings {
  rep_min: number;
  rep_max: number;
  increment_kg: string; // decimal as string
  is_custom: boolean; // false = the defaults
}

/** DRF validation errors: field name -> messages. */
export type FieldErrors = Record<string, string[]>;
