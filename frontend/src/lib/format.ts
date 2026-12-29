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

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Like formatDay, but with the year, for lists that go back further. */
export function formatDate(isoDate: string): string {
  return dateFormat.format(new Date(isoDate));
}

/** 3120 → "52 min", 4500 → "1 h 15 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** 1 → "1 set", 3 → "3 sets". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
