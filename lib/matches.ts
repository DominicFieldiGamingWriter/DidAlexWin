import {
  displayPersonName,
  formatDate,
  formatDateRange,
  formatDateShort,
  formatTournament,
  orientedScore,
  roundText,
  scoreLabel,
  slugify,
  titleCase,
} from "./format";
import {
  asbClassicOpenerOpponent,
  asbClassicOpenerRound,
  drawHasBeenPublished,
  isAsbClassic2027Match,
} from "./asb-classic-2027";
import { asbClassicFixtureSummary, formatNextMatchDate } from "./next-match-time";
import { isExcludedMatchSlug, isOfficialMatch } from "./official-matches";
import {
  matchEventFacts,
  resolveEventPlace,
  resolveMatchEventStart,
  resolveMatchTournamentLevel,
} from "./event-markup";
import { getAllCanonicalMatches, getCanonicalMatches, type CanonicalMatch } from "./supabase";

export type MatchPage = {
  slug: string;
  sourceMatchId: string;
  tournament: string;
  round: string;
  roundCode: string;
  opponent: string;
  dateIso: string | null;
  dateLabel: string;
  seasonYear: number | null;
  score: string | null;
  scoreLabel: string | null;
  won: boolean;
  resultLabel: "Win" | "Loss";
  surface: string | null;
  venue: string | null;
  eventStartDate: string | null;
  eventLocationName: string | null;
  eventLocality: string | null;
  eventCountry: string | null;
  tournamentLevel: string | null;
  summary: string;
  updatedAt: string;
};

export type UpcomingFixture = {
  tournament: string;
  round: string;
  opponent: string;
  dateLabel: string;
  startDate: string | null;
  endDate: string | null;
  surface: string | null;
  venue: string | null;
  matchStartIso: string | null;
  summary: string;
};

function opponentName(match: CanonicalMatch) {
  if (match.opponent_name?.trim()) return displayPersonName(match.opponent_name);
  if (match.raw_opponent_name?.trim()) return displayPersonName(match.raw_opponent_name);
  return "";
}

function matchDateIso(match: CanonicalMatch) {
  for (const value of [match.played_at, match.scheduled_at, match.match_date, match.raw_match_timestamp]) {
    if (typeof value === "string" && value && !Number.isNaN(Date.parse(value))) {
      return value;
    }
  }
  return null;
}

function hasIndexableResult(match: CanonicalMatch) {
  if (match.category !== "singles" || match.state !== "completed" || match.eala_won === null) {
    return false;
  }
  const opponent = opponentName(match);
  const tournament = match.tournament_name?.trim();
  if (!opponent || opponent === "Opponent" || opponent.toUpperCase() === "BYE") return false;
  if (!tournament) return false;
  if (!match.score?.trim() && match.eala_won === null) return false;
  return Boolean(match.score?.trim() || match.round_name);
}

export function matchSlug(match: CanonicalMatch) {
  const year = match.season_year ? String(match.season_year) : "season";
  const date = matchDateIso(match)?.slice(0, 10) ?? year;
  const tournament = slugify(formatTournament(match.tournament_name) || "tournament");
  const round = slugify(roundText(match.round_name) || "round");
  const opponent = slugify(opponentName(match) || "opponent");
  const id = slugify(match.source_match_id) || slugify(match.canonical_key) || "match";
  return [date, tournament, round, opponent, id].filter(Boolean).join("-");
}

function matchSummary(page: Omit<MatchPage, "summary" | "slug">) {
  const score = page.scoreLabel ? ` ${page.scoreLabel}` : "";
  const when = page.dateIso
    ? ` on ${formatDate(page.dateIso)}`
    : page.seasonYear
      ? ` during the ${page.seasonYear} season`
      : "";
  const venue = page.venue?.trim() ?? "";
  const where =
    venue && venue.toLowerCase() !== page.tournament.toLowerCase()
      ? ` in ${venue}`
      : "";
  if (page.won) {
    return `Yes. Alexandra Eala beat ${page.opponent}${score} in the ${page.round} at ${page.tournament}${when}${where}.`;
  }
  return `No. Alexandra Eala lost to ${page.opponent}${score} in the ${page.round} at ${page.tournament}${when}${where}.`;
}

export function toMatchPage(match: CanonicalMatch): MatchPage | null {
  if (!hasIndexableResult(match) || match.eala_won === null) return null;
  const dateIso = matchDateIso(match);
  const score = orientedScore(match.score, match.eala_won);
  const base: Omit<MatchPage, "summary" | "slug"> = {
    sourceMatchId: match.source_match_id,
    tournament: formatTournament(match.tournament_name),
    round: roundText(match.round_name),
    roundCode: match.round_name ?? "",
    opponent: opponentName(match),
    dateIso,
    dateLabel: dateIso ? formatDateShort(dateIso) : match.season_year ? `${match.season_year} season` : "Date unavailable",
    seasonYear: match.season_year,
    score,
    scoreLabel: scoreLabel(score),
    won: match.eala_won,
    resultLabel: match.eala_won ? ("Win" as const) : ("Loss" as const),
    surface: match.surface ? titleCase(match.surface) : null,
    venue: match.venue ? titleCase(match.venue) : null,
    eventStartDate: resolveMatchEventStart({
      dateIso,
      tournamentStart: match.tournament_start,
      sourceMatchId: match.source_match_id,
    }),
    eventLocationName: null,
    eventLocality: null,
    eventCountry: null,
    tournamentLevel: resolveMatchTournamentLevel(match.source_match_id, match.tournament_level),
    updatedAt: match.updated_at,
  };
  const facts = matchEventFacts(match.source_match_id);
  const place = resolveEventPlace({
    venue: base.venue,
    city: facts?.city || match.venue,
    country: facts?.country,
    tournament: match.tournament_name,
  });
  base.eventLocationName = place?.name ?? null;
  base.eventLocality = place?.locality ?? null;
  base.eventCountry = place?.country ?? null;
  return {
    ...base,
    slug: matchSlug(match),
    summary: matchSummary(base),
  };
}

function matchTime(match: CanonicalMatch) {
  const iso = matchDateIso(match);
  if (iso) return Date.parse(iso);
  if (match.season_year) return Date.parse(`${match.season_year}-01-01T00:00:00Z`);
  return 0;
}

export async function getIndexableMatches(): Promise<MatchPage[]> {
  const matches = await getCanonicalMatches();
  return matches
    .map(toMatchPage)
    .filter((match): match is MatchPage => Boolean(match))
    .sort((a, b) => {
      const aTime = a.dateIso ? Date.parse(a.dateIso) : (a.seasonYear ?? 0) * 10_000;
      const bTime = b.dateIso ? Date.parse(b.dateIso) : (b.seasonYear ?? 0) * 10_000;
      return bTime - aTime;
    });
}

export async function getMatchBySlug(slug: string) {
  const matches = await getIndexableMatches();
  return matches.find((match) => match.slug === slug) ?? null;
}

export async function shouldRedirectExcludedMatchSlug(slug: string) {
  if (isExcludedMatchSlug(slug)) return true;
  const matches = await getAllCanonicalMatches();
  return matches.some((match) => matchSlug(match) === slug && !isOfficialMatch(match));
}

function isCurrentUpcoming(match: CanonicalMatch, now = Date.now()) {
  if (match.state === "completed" || match.state === "cancelled") return false;
  const exact = match.scheduled_at || match.match_date;
  if (exact) {
    const isDateOnly = !match.scheduled_at && /^\d{4}-\d{2}-\d{2}$/.test(exact);
    const at = Date.parse(isDateOnly ? exact + "T23:59:59.999Z" : exact);
    return Number.isFinite(at) && at >= now - 6 * 60 * 60 * 1000;
  }
  const end = match.tournament_end ? Date.parse(match.tournament_end) : NaN;
  if (Number.isFinite(end)) return end >= now - 6 * 60 * 60 * 1000;
  const start = match.tournament_start ? Date.parse(match.tournament_start) : NaN;
  return Number.isFinite(start) && start >= now - 24 * 60 * 60 * 1000;
}

export async function getUpcomingFixtures(): Promise<UpcomingFixture[]> {
  const matches = await getCanonicalMatches();
  const upcoming = matches
    .filter((match) => match.category === "singles" && isCurrentUpcoming(match))
    .sort((a, b) => matchTime(a) - matchTime(b));

  const preferred = upcoming.filter((match) => match.canonical_role === "next_fixture");
  const source = preferred.length ? preferred : upcoming;

  return source.map((match) => {
    const tournament = formatTournament(match.tournament_name) || "Upcoming tournament";
    const opponentRaw = opponentName(match);
    const asbOpener =
      isAsbClassic2027Match(match) &&
      (!match.round_name || ["TBA", "R32", "1"].includes(match.round_name.trim().toUpperCase()));
    const drawPublished = asbOpener && drawHasBeenPublished();
    const opponent = asbOpener
      ? asbClassicOpenerOpponent(opponentRaw, drawPublished)
      : !opponentRaw || opponentRaw.toUpperCase() === "TBA"
        ? "TBA"
        : opponentRaw;
    const roundCode = asbOpener ? asbClassicOpenerRound(match.round_name, drawPublished) : match.round_name;
    const round = roundCode && roundCode !== "TBA" ? roundText(roundCode) : "TBA";
    const matchIso = matchDateIso(match);
    const dateLabel = matchIso
      ? formatNextMatchDate(matchIso)
      : formatDateRange(match.tournament_start, match.tournament_end) || "TBA";
    const venue = match.venue ? titleCase(match.venue) : tournament === "ASB Classic" ? "Auckland" : null;
    const summary = asbClassicFixtureSummary({ tournament, opponent, dateLabel });
    return {
      tournament,
      round,
      opponent,
      dateLabel,
      startDate: match.tournament_start,
      endDate: match.tournament_end,
      surface: match.surface ? titleCase(match.surface) : null,
      venue,
      matchStartIso: match.scheduled_at,
      summary,
    };
  });
}

export function groupMatchesByYear(matches: MatchPage[]) {
  const groups = new Map<string, MatchPage[]>();
  for (const match of matches) {
    const key = match.seasonYear ? String(match.seasonYear) : "Season unknown";
    const list = groups.get(key) ?? [];
    list.push(match);
    groups.set(key, list);
  }
  return [...groups.entries()].sort((a, b) => Number(b[0]) - Number(a[0]));
}
