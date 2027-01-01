export const ASB_CLASSIC_2027_OPENING_ISO = "2027-01-05T12:30:00+08:00";

export type NextMatchTableRow = {
  tournament: string | null;
  round_name: string | null;
  opponent: string | null;
  match_date: string | null;
  match_start: string | null;
  surface: string | null;
  venue: string | null;
  tournament_start: string | null;
  tournament_end: string | null;
  updated_at: string | null;
};

export type CanonicalNextFixture = {
  source: "wta" | "bornan";
  source_match_id: string;
  canonical_key: string;
  category: "singles";
  state: "event_only" | "scheduled" | "confirmed";
  tournament_name: string | null;
  tournament_id: number | null;
  tournament_level: string | null;
  season_year: number | null;
  round_name: string | null;
  scheduled_at: string | null;
  played_at: null;
  opponent_name: string | null;
  eala_won: null;
  score: null;
  surface: string | null;
  venue: string | null;
  canonical_role: "next_fixture";
  match_date: string | null;
  tournament_start: string | null;
  tournament_end: string | null;
  raw_match_timestamp: string | null;
  raw_opponent_name: string | null;
  updated_at: string;
};

export function isoTimestamp(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const raw = value.trim();
  const normalized = raw.includes("T") || raw.includes("GMT") ? raw : raw.replace(" ", "T");
  const withOffset = /[+-]\d{2}$/.test(normalized) ? `${normalized}:00` : normalized;
  const parsed = Date.parse(withOffset);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function isOpenerRound(round: string | null | undefined) {
  const value = (round ?? "").trim().toUpperCase();
  return !value || value === "TBA" || value === "R32" || value === "1";
}

function isAsbClassic2027(tournament: string | null, tournamentStart: string | null) {
  const name = (tournament ?? "").toLowerCase();
  const year = isoTimestamp(tournamentStart)?.slice(0, 4) ?? "";
  return (/\basb classic\b/.test(name) || /\bauckland\b/.test(name)) && (year === "2027" || year === "");
}

function parseTimestamp(value: string) {
  const iso = isoTimestamp(value);
  return iso ? Date.parse(iso) : NaN;
}

export function isCurrentNextMatchRow(row: NextMatchTableRow, now = Date.now()) {
  const exact = row.match_start || row.match_date;
  if (exact) {
    const isDateOnly = !row.match_start && /^\d{4}-\d{2}-\d{2}$/.test(exact);
    const at = parseTimestamp(isDateOnly ? exact + "T23:59:59.999Z" : exact);
    return Number.isFinite(at) && at >= now - 6 * 60 * 60 * 1000;
  }
  const end = row.tournament_end ? parseTimestamp(row.tournament_end) : NaN;
  if (Number.isFinite(end)) return end >= now - 6 * 60 * 60 * 1000;
  const start = row.tournament_start ? parseTimestamp(row.tournament_start) : NaN;
  return Number.isFinite(start) && start >= now - 60 * 24 * 60 * 60 * 1000;
}

export function canonicalFixtureFromNextMatch(row: NextMatchTableRow): CanonicalNextFixture | null {
  if (!row.tournament?.trim() || !isCurrentNextMatchRow(row)) return null;

  const tournamentStart = isoTimestamp(row.tournament_start) ?? row.tournament_start;
  const tournamentEnd = isoTimestamp(row.tournament_end) ?? row.tournament_end;
  const asbOpener = isAsbClassic2027(row.tournament, tournamentStart) && isOpenerRound(row.round_name);
  const scheduledAt = row.match_start || (asbOpener ? ASB_CLASSIC_2027_OPENING_ISO : null);
  const matchDate = row.match_date || (asbOpener ? "2027-01-05" : null);
  const roundName = row.round_name?.trim() || "TBA";
  const opponent = row.opponent?.trim() || "TBA";
  const seasonYear = Number((isoTimestamp(matchDate) || tournamentStart || "").slice(0, 4)) || null;
  const state = scheduledAt || matchDate ? "scheduled" : opponent.toUpperCase() !== "TBA" ? "confirmed" : "event_only";

  return {
    source: "wta",
    source_match_id: ["next", row.tournament, roundName, opponent].join("|"),
    canonical_key: ["next", "wta", row.tournament, roundName, opponent, matchDate || row.tournament_start || ""].join("|"),
    category: "singles",
    state,
    tournament_name: row.tournament,
    tournament_id: asbOpener ? 1049 : null,
    tournament_level: asbOpener ? "WTA 250" : null,
    season_year: seasonYear,
    round_name: roundName,
    scheduled_at: scheduledAt,
    played_at: null,
    opponent_name: opponent,
    eala_won: null,
    score: null,
    surface: row.surface || (asbOpener ? "Hard" : null),
    venue: row.venue || (asbOpener ? "Auckland" : null),
    canonical_role: "next_fixture",
    match_date: matchDate,
    tournament_start: tournamentStart,
    tournament_end: tournamentEnd,
    raw_match_timestamp: scheduledAt,
    raw_opponent_name: opponent,
    updated_at: row.updated_at || new Date().toISOString(),
  };
}
