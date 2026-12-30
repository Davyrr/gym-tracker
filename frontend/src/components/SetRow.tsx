import { useState, type FormEvent } from "react";

import { useDeleteSet, useUpdateSet } from "@/api/hooks";
import type { RecordKind, WorkoutSet } from "@/api/types";
import { formatKg } from "@/lib/format";
import { recordLabels } from "@/lib/records";
import { validateSet, type SetDraft } from "@/lib/sets";

interface SetProps {
  set: WorkoutSet;
  number: number;
  workoutId: number;
}

interface SetRowProps extends SetProps {
  /** The personal records this set broke, if any. */
  records?: RecordKind[];
}

/** One logged set. Tap it to fix a typo or delete it. */
export function SetRow({ set, number, workoutId, records = [] }: SetRowProps) {
  const [editing, setEditing] = useState(false);
  const saving = set.id < 0; // still on its way to the server
  // Only sets logged just now slide in, not the ones that were already there.
  const [isNew] = useState(saving);
  const enter = isNew ? "set-enter" : "";

  const summary = (
    <>
      <span className="text-faint w-5 text-sm">{number}</span>
      <span className="number text-xl leading-7">
        {formatKg(set.weight_kg)} kg × {set.reps}
        {set.rpe && <span className="text-muted text-base"> @ {Number(set.rpe)}</span>}
      </span>
    </>
  );

  if (saving) {
    return (
      <li
        className={`${enter} text-faint flex items-baseline gap-3 py-1`}
        aria-busy="true"
      >
        {summary}
      </li>
    );
  }
  if (!editing) {
    return (
      <li className={`${enter} flex items-center gap-2`}>
        <button
          type="button"
          aria-label={`Edit set ${number}`}
          onClick={() => setEditing(true)}
          className="hover:bg-raised flex flex-1 items-baseline gap-3 rounded py-1 text-left"
        >
          {summary}
        </button>
        {records.length > 0 && <RecordBadge kinds={records} />}
      </li>
    );
  }
  return (
    <li>
      <SetEditor
        set={set}
        number={number}
        workoutId={workoutId}
        onDone={() => setEditing(false)}
      />
    </li>
  );
}

function RecordBadge({ kinds }: { kinds: RecordKind[] }) {
  const details = kinds.map((kind) => recordLabels[kind]).join(", ");
  return (
    <span
      title={`Personal record: ${details}`}
      className="record-badge bg-record text-on-record rounded px-2 py-0.5 text-sm font-semibold"
    >
      PR
    </span>
  );
}

interface SetEditorProps extends SetProps {
  onDone: () => void;
}

function SetEditor({ set, number, workoutId, onDone }: SetEditorProps) {
  const [draft, setDraft] = useState<SetDraft>({
    weight: formatKg(set.weight_kg),
    reps: String(set.reps),
    rpe: set.rpe ? String(Number(set.rpe)) : "",
  });
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateSet(workoutId);
  const remove = useDeleteSet(workoutId);
  const busy = update.isPending || remove.isPending;

  const field = (key: keyof SetDraft) => ({
    value: draft[key],
    onChange: (e: { target: { value: string } }) =>
      setDraft({ ...draft, [key]: e.target.value.replace(",", ".") }),
  });

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    const result = validateSet(draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    update.mutate(
      { id: set.id, changes: result.set },
      {
        onSuccess: onDone,
        onError: () => setError("Couldn't save the change. Try again."),
      },
    );
  };

  const handleDelete = () => {
    remove.mutate(set.id, {
      onError: () => setError("Couldn't delete the set. Try again."),
    });
  };

  const input =
    "w-full rounded-lg border border-line-strong bg-canvas px-2 py-1.5 text-center text-ink focus:border-accent focus:outline-none";

  return (
    <form
      onSubmit={handleSave}
      aria-label={`Editing set ${number}`}
      className="bg-raised my-1 rounded-lg p-2"
    >
      <div className="text-muted grid grid-cols-3 gap-2 text-xs font-medium">
        <label>
          Weight (kg)
          <input inputMode="decimal" className={input} {...field("weight")} />
        </label>
        <label>
          Reps
          <input inputMode="numeric" className={input} {...field("reps")} />
        </label>
        <label>
          RPE
          <input
            inputMode="decimal"
            placeholder="–"
            className={input}
            {...field("rpe")}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2 text-sm">
        <button type="submit" className="btn-primary px-3 py-1.5" disabled={busy}>
          Save
        </button>
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          className="text-danger hover:text-danger ml-auto px-3 py-1.5 font-medium"
          onClick={handleDelete}
          disabled={busy}
        >
          {remove.isPending ? "Deleting…" : "Delete"}
        </button>
      </div>
    </form>
  );
}
