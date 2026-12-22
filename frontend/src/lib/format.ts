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

const dayFormat = new Intl.DateTimeFormat("en-GB", {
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

/** Total weight moved: sum of weight × reps, rounded, e.g. "4,820 kg". */
export function formatVolume(sets: { weight_kg: string; reps: number }[]): string {
  const total = sets.reduce((sum, s) => sum + Number(s.weight_kg) * s.reps, 0);
  return `${Math.round(total).toLocaleString("en-US")} kg`;
}
