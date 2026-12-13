export function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    hour12: false,
  }).format(date) + " UTC";
}

export function formatTtl(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds % 86400 === 0) {
    const days = seconds / 86400;
    return `${seconds} (${days}d)`;
  }
  if (seconds % 3600 === 0) {
    const hours = seconds / 3600;
    return `${seconds} (${hours}h)`;
  }
  if (seconds % 60 === 0) {
    const mins = seconds / 60;
    return `${seconds} (${mins}m)`;
  }
  return `${seconds}s`;
}
