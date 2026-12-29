import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";

import { ApiError, formErrorMessage } from "@/api/client";
import { useCreateExercise, useExerciseChoices, useExercises } from "@/api/hooks";
import type { NewExercise, Option } from "@/api/types";
import { FormField } from "@/components/FormField";
import { Spinner } from "@/components/Spinner";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { plural } from "@/lib/format";

export function Exercises() {
  // Search and filter live in the URL, so they survive reloads and can be shared.
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const muscle = searchParams.get("muscle") ?? "";
  const debouncedQuery = useDebouncedValue(query.trim(), 250);

  const { data: exercises, isPending } = useExercises(debouncedQuery, muscle);
  const { data: choices } = useExerciseChoices();

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <h1 className="text-2xl font-bold">Exercises</h1>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          aria-label="Search exercises"
          placeholder="Search exercises…"
          className="input flex-1"
          value={query}
          onChange={(e) => updateParam("q", e.target.value)}
        />
        <select
          aria-label="Filter by muscle group"
          className="input sm:w-56"
          value={muscle}
          onChange={(e) => updateParam("muscle", e.target.value)}
        >
          <option value="">All muscle groups</option>
          {choices?.muscle_groups.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        {isPending ? (
          <Spinner />
        ) : !exercises ? (
          <p className="text-sm text-red-600">Couldn't load exercises.</p>
        ) : (
          <>
            <p className="mb-2 text-sm text-slate-500">
              {plural(exercises.length, "exercise")}
            </p>
            <ul className="card divide-y divide-slate-100">
              {exercises.map((exercise) => (
                <li key={exercise.id}>
                  <Link
                    to={`/exercises/${exercise.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50"
                  >
                    <span className="font-medium">
                      {exercise.name}
                      {exercise.is_custom && (
                        <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">
                          custom
                        </span>
                      )}
                    </span>
                    <span className="text-sm text-slate-500">
                      {exercise.muscle_group_label} · {exercise.equipment_label}
                    </span>
                  </Link>
                </li>
              ))}
              {exercises.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-slate-500">
                  No exercises match your search.
                </li>
              )}
            </ul>
          </>
        )}
      </div>

      {choices && (
        <AddExerciseForm
          muscleGroups={choices.muscle_groups}
          equipment={choices.equipment}
        />
      )}
    </>
  );
}

interface AddExerciseFormProps {
  muscleGroups: Option[];
  equipment: Option[];
}

function AddExerciseForm({ muscleGroups, equipment }: AddExerciseFormProps) {
  const empty: NewExercise = {
    name: "",
    muscle_group: muscleGroups[0]?.value ?? "",
    equipment: equipment[0]?.value ?? "",
  };
  const [form, setForm] = useState<NewExercise>(empty);
  const [added, setAdded] = useState<string | null>(null);
  const create = useCreateExercise();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(form, {
      onSuccess: (exercise) => {
        setAdded(exercise.name);
        setForm(empty);
      },
    });
  };

  const errors = create.error instanceof ApiError ? create.error.fieldErrors : {};
  const formError = formErrorMessage(create.error);
  const set = (key: keyof NewExercise) => (value: string) => {
    setAdded(null);
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <section className="card mt-10 p-6">
      <h2 className="font-semibold">Add a custom exercise</h2>
      {added && (
        <p
          role="status"
          className="mt-3 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800"
        >
          Added “{added}”.
        </p>
      )}
      {formError && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {formError}
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-3">
        <FormField label="Name" errors={errors.name}>
          {(field) => (
            <input
              {...field}
              className="input"
              placeholder="e.g. Cable Y-Raise"
              value={form.name}
              onChange={(e) => set("name")(e.target.value)}
              required
              maxLength={100}
            />
          )}
        </FormField>
        <FormField label="Muscle group" errors={errors.muscle_group}>
          {(field) => (
            <select
              {...field}
              className="input"
              value={form.muscle_group}
              onChange={(e) => set("muscle_group")(e.target.value)}
            >
              {muscleGroups.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Equipment" errors={errors.equipment}>
          {(field) => (
            <select
              {...field}
              className="input"
              value={form.equipment}
              onChange={(e) => set("equipment")(e.target.value)}
            >
              {equipment.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <div className="sm:col-span-3">
          <button type="submit" className="btn-primary" disabled={create.isPending}>
            {create.isPending ? "Adding…" : "Add exercise"}
          </button>
        </div>
      </form>
    </section>
  );
}
