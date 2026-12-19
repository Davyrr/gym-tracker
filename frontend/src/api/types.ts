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
  set_count: number;
  total_volume: string; // decimal as string, in kg
}

/** DRF validation errors: field name -> messages. */
export type FieldErrors = Record<string, string[]>;
