export type NextMatchTimeFields = {
  tournament: string;
  round: string;
  date: string;
  timeKnown: boolean;
  matchStartIso: string | null;
  matchTime: string | null;
  matchTimePhilippines: string | null;
};

export type UpcomingFixtureTimeFields = {
  tournament: string;
  round: string;
  opponent?: string;
  dateLabel: string;
  matchStartIso: string | null;
  summary?: string;
};

export type AsbClassicDrawFields = {
  opponentName: string | null;
  opponentQualifier: boolean;
  drawPublished: boolean;
};

function hasClockTime(iso: string | null | undefined) {
  return Boolean(iso && /T\d{2}:\d{2}/.test(iso) && !Number.isNaN(Date.parse(iso)));
}

function isAsbClassicTournament(tournament: string) {
  const text = tournament.trim().toLowerCase();
  return /\basb classic\b/.test(text) || text === "auckland";
}

function isAsbClassicOpener(round: string | null | undefined) {
  const value = (round ?? "").trim().toUpperCase();
  return !value || value === "TBA" || value === "R32" || value === "ROUND OF 32" || value === "1";
}

export function formatNextMatchDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const weekday = date.toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
  const rest = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${weekday} ${rest}`;
}

export function formatNextMatchUtcTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

export function formatNextMatchPhilippinesTime(iso: string) {
  return (
    new Date(iso)
      .toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Manila",
      })
      .replace(":00", "")
      .replace(" AM", "am")
      .replace(" PM", "pm") + " PHT"
  );
}

function formatScheduleDate(iso: string) {
  return formatNextMatchDate(iso);
}

export function applyAsbClassicOpeningTimeToNextMatch<T extends NextMatchTimeFields>(
  nextMatch: T | null,
  openingMatchTimeIso: string | null | undefined
): T | null {
  if (!nextMatch) return null;
  if (!isAsbClassicTournament(nextMatch.tournament)) return nextMatch;
  if (!isAsbClassicOpener(nextMatch.round)) return nextMatch;
  if (hasClockTime(nextMatch.matchStartIso)) return nextMatch;
  if (!hasClockTime(openingMatchTimeIso)) return nextMatch;

  const iso = openingMatchTimeIso as string;
  return {
    ...nextMatch,
    date: formatNextMatchDate(iso),
    timeKnown: true,
    matchStartIso: iso,
    matchTime: formatNextMatchUtcTime(iso),
    matchTimePhilippines: formatNextMatchPhilippinesTime(iso),
  };
}

function asbDrawOpponent(guide: AsbClassicDrawFields) {
  if (guide.opponentName?.trim()) return guide.opponentName.trim();
  if (guide.opponentQualifier || guide.drawPublished) return "Qualifier";
  return null;
}

export function asbClassicFixtureSummary(input: {
  tournament: string;
  opponent: string;
  dateLabel: string;
}) {
  if (input.opponent === "Qualifier") {
    return `The draw was published on 2 January. Alexandra Eala, the No. 3 seed, opens the ${input.tournament} in the first round against a qualifier${input.dateLabel !== "TBA" ? ` on ${input.dateLabel}` : ""}. The opponent's name will be added once qualifying ends.`;
  }
  if (!input.opponent || input.opponent === "TBA") {
    return `Alexandra Eala is scheduled to play the ${input.tournament}${input.dateLabel !== "TBA" ? ` (${input.dateLabel})` : ""}. Her opponent will be added when the draw is published.`;
  }
  return `Alexandra Eala is scheduled to play ${input.opponent} at the ${input.tournament}${input.dateLabel !== "TBA" ? ` on ${input.dateLabel}` : ""}.`;
}

export function applyAsbClassicDrawToNextMatch<T extends NextMatchTimeFields & { opponent: string }>(
  nextMatch: T | null,
  guide: AsbClassicDrawFields
): T | null {
  if (!nextMatch) return null;
  if (!isAsbClassicTournament(nextMatch.tournament)) return nextMatch;
  if (!isAsbClassicOpener(nextMatch.round) && nextMatch.round !== "Round of 32") return nextMatch;
  const opponent = asbDrawOpponent(guide);
  if (!opponent && !guide.drawPublished) return nextMatch;
  return {
    ...nextMatch,
    opponent: opponent ?? nextMatch.opponent,
    round: !nextMatch.round || nextMatch.round === "TBA" ? "R32" : nextMatch.round,
  };
}

export function applyAsbClassicDrawToFixture<T extends UpcomingFixtureTimeFields>(
  fixture: T,
  guide: AsbClassicDrawFields
): T {
  if (!isAsbClassicTournament(fixture.tournament)) return fixture;
  if (!isAsbClassicOpener(fixture.round) && fixture.round !== "Round of 32") return fixture;
  const opponent = asbDrawOpponent(guide) ?? fixture.opponent ?? "TBA";
  const round = !fixture.round || fixture.round === "TBA" ? (guide.drawPublished ? "Round of 32" : fixture.round) : fixture.round;
  return {
    ...fixture,
    opponent,
    round,
    summary: asbClassicFixtureSummary({
      tournament: fixture.tournament,
      opponent,
      dateLabel: fixture.dateLabel,
    }),
  };
}

export function applyAsbClassicOpeningTimeToFixture<T extends UpcomingFixtureTimeFields>(
  fixture: T,
  openingMatchTimeIso: string | null | undefined
): T {
  if (!isAsbClassicTournament(fixture.tournament)) return fixture;
  if (!isAsbClassicOpener(fixture.round)) return fixture;
  if (hasClockTime(fixture.matchStartIso)) return fixture;
  if (!hasClockTime(openingMatchTimeIso)) return fixture;

  const iso = openingMatchTimeIso as string;
  return {
    ...fixture,
    dateLabel: formatScheduleDate(iso),
    matchStartIso: iso,
  };
}
