export const PRIVACY_LAST_MODIFIED = "2026-12-29";

export function latestIso(values: Array<string | null | undefined>) {
  let latest: string | undefined;
  let latestTime = Number.NEGATIVE_INFINITY;

  for (const value of values) {
    if (!value) continue;
    const time = Date.parse(value);
    if (Number.isNaN(time) || time <= latestTime) continue;
    latestTime = time;
    latest = value;
  }

  return latest;
}

export function hubLastModified(input: {
  path: string;
  lastUpdated: string | null;
  latestMatchDate: string | null;
  latestMatchUpdated: string | null;
}) {
  if (input.path === "/privacy") return PRIVACY_LAST_MODIFIED;

  if (input.path === "/") {
    return latestIso([input.latestMatchUpdated, input.latestMatchDate, input.lastUpdated]);
  }

  return latestIso([input.lastUpdated, input.latestMatchUpdated, input.latestMatchDate]);
}
