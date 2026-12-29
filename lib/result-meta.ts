const SITE_TIME_ZONE = "Asia/Manila";

export function latestMatchTimestamp(match: Record<string, unknown> | null): string | null {
  if (!match) return null;
  for (const key of ["MatchTimeStamp", "match_start", "matchDate", "played_at"]) {
    const value = match[key];
    if (typeof value === "string" && value.trim() && !Number.isNaN(Date.parse(value))) {
      return value;
    }
  }
  return null;
}

function zonedYmd(value: Date, timeZone: string) {
  return value.toLocaleDateString("en-CA", { timeZone });
}

export function wasPlayedToday(
  iso: string | null,
  now = new Date(),
  timeZone = SITE_TIME_ZONE
) {
  if (!iso) return false;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  return zonedYmd(parsed, timeZone) === zonedYmd(now, timeZone);
}

export function formatPlayedDate(iso: string, timeZone = SITE_TIME_ZONE) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });
}

export function homepageResultDescription(input: {
  answer: string;
  opponent: string;
  score: string;
  tournament: string;
  round: string;
  playedAt: string | null;
  now?: Date;
}) {
  if (input.answer !== "YES" && input.answer !== "NO") {
    return "Did Alex Eala win? See Alex Eala's latest match result, next opponent and season record.";
  }

  const verb = input.answer === "YES" ? "beat" : "lost to";
  const prefix = input.answer === "YES" ? "Yes. " : "No. ";
  const score = input.score ? " " + input.score : "";
  const playedToday = wasPlayedToday(input.playedAt, input.now);
  const resultLabel = playedToday
    ? "Alex Eala result today"
    : input.playedAt
      ? `Alex Eala latest match result on ${formatPlayedDate(input.playedAt)}`
      : "Alex Eala latest match result";

  return (
    "Did Alex Eala win? " +
    prefix +
    resultLabel +
    ": Alexandra Eala " +
    verb +
    " " +
    input.opponent +
    score +
    " at the " +
    input.tournament +
    ", " +
    input.round +
    ". See her next match and season record."
  );
}
