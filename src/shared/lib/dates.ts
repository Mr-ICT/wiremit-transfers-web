// Formats the API's UTC ISO timestamps ("2026-12-09T10:15:00Z") for display. The time zone defaults
// to the runtime's own: the browser's in client components, so users see their local time.

type DateOptions = {
  /** IANA zone, e.g. "Africa/Harare". Defaults to the runtime's zone. */
  timeZone?: string;
};

function toDate(iso: string): Date {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError(`Not an ISO 8601 timestamp: "${iso}"`);
  }
  return date;
}

/** "9 Dec 2026" */
export function formatDate(iso: string, options: DateOptions = {}): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: options.timeZone,
  }).format(toDate(iso));
}

/** "9 Dec 2026, 10:15" (24-hour clock) */
export function formatDateTime(iso: string, options: DateOptions = {}): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: options.timeZone,
  }).format(toDate(iso));
}

/** "12 s ago", "3 min ago", "2 h ago" for freshness hints such as a summary's `asOf`. */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.floor((now.getTime() - toDate(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds} s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}
