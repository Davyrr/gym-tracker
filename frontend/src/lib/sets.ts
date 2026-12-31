import type { PreviousSet } from "@/api/types";

import { formatKg } from "./format";

/** Planned sets for an exercise you haven't done before. */
export const DEFAULT_TARGET_SETS = 3;
/** The most sets the API accepts as a target. */
export const MAX_TARGET_SETS = 20;

export interface SetDraft {
  weight: string;
  reps: string;
  rpe: string;
}

export type ValidSet = { weight_kg: string; reps: number; rpe: string | null };

/** Whether a number has at most `places` decimals, which is all the API stores. */
function fitsDecimals(value: number, places: number): boolean {
  return Number(value.toFixed(places)) === value;
}

/** Checks a set typed into the form; returns the values to send, or an error. */
export function validateSet(
  draft: SetDraft,
): { ok: true; set: ValidSet } | { ok: false; error: string } {
  const weight = Number(draft.weight);
  if (
    draft.weight.trim() === "" ||
    !Number.isFinite(weight) ||
    weight < 0 ||
    weight > 9999
  ) {
    return { ok: false, error: "Enter a weight (0 for bodyweight)." };
  }
  if (!fitsDecimals(weight, 2)) {
    return { ok: false, error: "Weight can have at most 2 decimals." };
  }
  const reps = Number(draft.reps);
  if (!Number.isInteger(reps) || reps < 1 || reps > 999) {
    return { ok: false, error: "Reps must be a whole number from 1 to 999." };
  }
  let rpe: string | null = null;
  if (draft.rpe.trim() !== "") {
    const value = Number(draft.rpe);
    if (!Number.isFinite(value) || value < 1 || value > 10) {
      return { ok: false, error: "RPE must be between 1 and 10." };
    }
    if (!fitsDecimals(value, 1)) {
      return { ok: false, error: "RPE can have at most 1 decimal, like 8.5." };
    }
    rpe = String(value);
  }
  return { ok: true, set: { weight_kg: String(weight), reps, rpe } };
}

/**
 * "80 kg × 8, 8, 7" when every set used the same weight,
 * otherwise "80 × 8, 82.5 × 6" (kg).
 */
export function describeSets(sets: PreviousSet[]): string {
  const [first] = sets;
  if (!first) return "";
  const weights = new Set(sets.map((s) => formatKg(s.weight_kg)));
  if (weights.size === 1) {
    return `${formatKg(first.weight_kg)} kg × ${sets.map((s) => s.reps).join(", ")}`;
  }
  return sets.map((s) => `${formatKg(s.weight_kg)} × ${s.reps}`).join(", ") + " (kg)";
}
