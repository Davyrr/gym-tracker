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
