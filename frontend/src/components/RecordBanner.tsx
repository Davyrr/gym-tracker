import { useEffect } from "react";

import { useCountUp } from "@/hooks/useCountUp";
import { formatRecordValue, recordLabels, type BeatenRecord } from "@/lib/records";

const VISIBLE_MS = 4500; // same as the record-banner animation in index.css
const COUNT_MS = 1100;

interface RecordBannerProps {
  record: BeatenRecord | null;
  onDone: () => void;
}

/**
 * Drops in from the top when a set beats a record, then leaves by itself.
 * It ignores taps, so you can keep logging underneath it.
 */
export function RecordBanner({ record, onDone }: RecordBannerProps) {
  return (
    // Always on the page: screen readers only announce changes inside a live region.
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-30">
      {record && (
        <Banner
          key={`${record.exerciseName} ${record.kind} ${record.to}`}
          record={record}
          onDone={onDone}
        />
      )}
    </div>
  );
}

function Banner({ record, onDone }: { record: BeatenRecord; onDone: () => void }) {
  const from = Number(record.from);
  const to = Number(record.to);
  // The same number of decimals all the way, so the number doesn't change width.
  const decimals = Math.max(decimalsIn(from), decimalsIn(to));
  const value = useCountUp(from, to, COUNT_MS);

  useEffect(() => {
    const timer = setTimeout(onDone, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  const label = recordLabels[record.kind];

  return (
    <div className="record-banner bg-record text-on-record shadow-xl">
      <p className="sr-only">
        New personal record, {record.exerciseName}. {label}:{" "}
        {formatRecordValue(record.kind, record.to)}, was{" "}
        {formatRecordValue(record.kind, record.from)}.
      </p>
      <div
        aria-hidden="true"
        className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4"
      >
        <div>
          <p className="font-semibold">{record.exerciseName}</p>
          <p className="number text-7xl leading-none">
            {value.toFixed(decimals)}
            <span className="ml-2 text-3xl">
              {record.kind === "reps" ? "reps" : "kg"}
            </span>
          </p>
          <p className="mt-1 text-sm font-medium">
            {label}, was {formatRecordValue(record.kind, record.from)}
          </p>
        </div>
        <p className="record-stamp font-display rounded-lg border-4 border-current px-3 text-5xl font-semibold">
          PR
        </p>
      </div>
    </div>
  );
}

function decimalsIn(value: number): number {
  return String(value).split(".")[1]?.length ?? 0;
}
