/** "82.50" → "82.5", "80.00" → "80": the API sends decimals as strings. */
export function formatKg(value: string | number): string {
  return String(Number(value));
}

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

// A plain date ("2026-12-21") is read as midnight UTC, so format it in UTC too.
// In local time it would be the day before anywhere west of London.
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});

export function formatDay(isoDate: string): string {
  return dayFormat.format(new Date(isoDate));
}

/** 3120 → "52 min", 4500 → "1 h 15 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** "4820.50" → "4,821 kg". */
export function formatTotalKg(total: string | number): string {
  return `${Math.round(Number(total)).toLocaleString("en-US")} kg`;
}

/** 1 → "1 set", 3 → "3 sets". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Total weight moved: sum of weight × reps, rounded, e.g. "4,820 kg". */
export function formatVolume(sets: { weight_kg: string; reps: number }[]): string {
  const total = sets.reduce((sum, s) => sum + Number(s.weight_kg) * s.reps, 0);
  return formatTotalKg(total);
}
