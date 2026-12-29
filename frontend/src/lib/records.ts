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

/** A record beaten just now, for the banner that shows it off. */
export interface BeatenRecord {
  exerciseName: string;
  kind: RecordKind;
  from: string;
  to: string;
}

/**
 * Compares a workout's records before and after a set was logged, and returns the
 * one that just went up, or null. Deleting a set can only bring an older, lower
 * record back, so that never counts.
 */
export function findBeatenRecord(
  before: NewRecord[],
  after: NewRecord[],
): BeatenRecord | null {
  const earlier = (record: NewRecord) =>
    before.find((r) => r.exercise === record.exercise && r.kind === record.kind);
  const beaten = after.find((record) => {
    const old = earlier(record);
    return !old || Number(record.value) > Number(old.value);
  });
  if (!beaten) return null;
  return {
    exerciseName: beaten.exercise_name,
    kind: beaten.kind,
    from: earlier(beaten)?.value ?? beaten.previous,
    to: beaten.value,
  };
}
