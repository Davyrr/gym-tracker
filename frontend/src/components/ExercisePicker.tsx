import { useEffect, useState } from "react";

import { useExercises } from "@/api/hooks";
import type { Exercise } from "@/api/types";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

import { Spinner } from "./Spinner";

interface ExercisePickerProps {
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

/** A full-screen search for choosing which exercise to log next. */
export function ExercisePicker({ onPick, onClose }: ExercisePickerProps) {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query.trim(), 200);
  const { data: exercises, isPending } = useExercises(debounced, "");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-20 flex items-end bg-slate-900/40 sm:items-center sm:justify-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose an exercise"
        className="flex max-h-[85vh] w-full flex-col rounded-t-2xl bg-white sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 p-3">
          <input
            type="search"
            aria-label="Search exercises"
            placeholder="Search exercises…"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <button type="button" onClick={onClose} className="px-2 text-sm text-slate-500">
            Cancel
          </button>
        </div>
        <div className="overflow-y-auto">
          {isPending ? (
            <Spinner />
          ) : !exercises ? (
            <p role="alert" className="p-6 text-center text-sm text-red-600">
              Couldn't load exercises. Check your connection and try again.
            </p>
          ) : exercises.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No exercises found.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {exercises.map((exercise) => (
                <li key={exercise.id}>
                  <button
                    type="button"
                    onClick={() => onPick(exercise)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50"
                  >
                    <span className="font-medium">{exercise.name}</span>
                    <span className="text-sm text-slate-500">
                      {exercise.muscle_group_label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
