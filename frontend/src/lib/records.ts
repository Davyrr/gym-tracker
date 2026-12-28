import type { NewRecord, RecordKind } from "@/api/types";

import { formatKg, plural } from "./format";

export const recordLabels: Record<RecordKind, string> = {
  weight: "Heaviest weight",
  estimated_1rm: "Estimated 1RM",
  reps: "Most reps",
};

/** "82.50" → "82.5 kg", or "12 reps" for a bodyweight record. */
export function formatRecordValue(kind: RecordKind, value: string): string {
  return kind === "reps" ? plural(Number(value), "rep") : `${formatKg(value)} kg`;
}

export interface ExerciseRecords {
  exerciseId: number;
  name: string;
  records: NewRecord[];
}

/** Groups records by exercise, keeping the order the API sent them in. */
export function groupRecords(records: NewRecord[]): ExerciseRecords[] {
  const groups = new Map<number, ExerciseRecords>();
  for (const record of records) {
    const group = groups.get(record.exercise);
    if (group) {
      group.records.push(record);
    } else {
      groups.set(record.exercise, {
        exerciseId: record.exercise,
        name: record.exercise_name,
        records: [record],
      });
    }
  }
  return [...groups.values()];
}
