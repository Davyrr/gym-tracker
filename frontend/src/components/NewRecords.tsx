import { useId } from "react";

import type { NewRecord } from "@/api/types";
import { formatRecordValue, groupRecords, recordLabels } from "@/lib/records";

/** The records a finished workout broke, each with the old best. */
export function NewRecords({ records }: { records: NewRecord[] }) {
  const headingId = useId();
  if (records.length === 0) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="border-record-line bg-record-soft mt-4 rounded-xl border p-4"
    >
      <h2 id={headingId} className="text-record">
        {records.length === 1 ? "New personal record" : "New personal records"}
      </h2>
      <div className="mt-2 space-y-3 text-sm">
        {groupRecords(records).map((group) => (
          <div key={group.exerciseId}>
            <h3 className="font-medium">{group.name}</h3>
            <ul>
              {group.records.map((record) => (
                <li
                  key={record.kind}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 py-0.5"
                >
                  <span className="text-muted">{recordLabels[record.kind]}</span>{" "}
                  <span>
                    <span className="number text-lg">
                      {formatRecordValue(record.kind, record.value)}
                    </span>{" "}
                    <span className="text-muted ml-1">
                      (was {formatRecordValue(record.kind, record.previous)})
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
