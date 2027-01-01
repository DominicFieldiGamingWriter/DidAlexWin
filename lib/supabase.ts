import {
  canonicalFixtureFromNextMatch,
  isoTimestamp,
  type NextMatchTableRow,
} from "./next-match-fallback";
import {
  formatNextMatchDate,
  formatNextMatchPhilippinesTime,
  formatNextMatchUtcTime,
} from "./next-match-time";
import { isOfficialMatch } from "./official-matches";

export type WtaMatch = Record<string, unknown>;

export type DashboardData = {
  lastUpdated: string | null;
  latestMatch: WtaMatch | null;
  recentSingles: Array<{ result: "W" | "L"; opponent: string; tournament: string; date: string; round: string; score: string | null; sourceMatchId: string }>;
  nextMatch: { tournament: string; round: string; opponent: string; date: string; surface: string; venue: string; tournamentStart: string; tournamentEnd: string; timeKnown: boolean; matchStartIso: string | null; matchTime: string | null; matchTimePhilippines: string | null } | null;
  singlesRank: number | null;
  doublesRank: number | null;
  singlesRecord: { wins: number; losses: number };
  doublesRecord: { wins: number; losses: number };
  singlesTitles: number;
  doublesTitles: number;
  highestSinglesRank: number | null;
  highestDoublesRank: number | null;
  grandSlams: Record<string, { wins: number; losses: number; best: string; bestYear?: number | null }>;
};

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://fsqqngkdwkhkfswgbtyz.supabase.co";

const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_3omtrAoy1lvoch32yhOSxA_WAgotO2T";

const EALA_ID = 330332;

export type CanonicalMatch = {
  source: "wta" | "bornan";
  source_match_id: string;
  canonical_key: string;
  category: "singles" | "doubles";
  state: "event_only" | "scheduled" | "confirmed" | "completed" | "cancelled";
  tournament_name: string | null;
  tournament_id?: number | null;
  tournament_level: string | null;
  season_year: number | null;
  round_name: string | null;
  scheduled_at: string | null;
  played_at: string | null;
  opponent_name: string | null;
  eala_won: boolean | null;
  score: string | null;
  surface: string | null;
  venue: string | null;
  canonical_role: string | null;
  match_date: string | null;
  tournament_start: string | null;
  tournament_end: string | null;
  raw_match_timestamp: string | null;
  raw_opponent_name: string | null;
  updated_at: string;
};

type Ranking = { ranking_type: "singles" | "doubles"; ranking: number | null };
type StatsRow = { highest_singles_ranking: number | null; highest_doubles_ranking: number | null };
type NextMatch = {
  tournament: string;
  round_name: string | null;
  opponent: string | null;
  match_date: string | null;
  match_start: string | null;
  surface: string | null;
  venue: string | null;
  tournament_start: string | null;
  tournament_end: string | null;
};

function isCurrentNextMatch(match: NextMatch, now = Date.now()) {
  // Exact fixtures expire on their own start time even if the tournament
  // continues for several more days. Only event-level placeholders use the
  // tournament window for relevance.
  const exact = match.match_start || match.match_date;
  if (exact) {
    const isDateOnly = !match.match_start && /^\d{4}-\d{2}-\d{2}$/.test(exact);
    const at = Date.parse(isDateOnly ? exact + "T23:59:59.999Z" : exact);
    return Number.isFinite(at) && at >= now - 6 * 60 * 60 * 1000;
  }
  const end = match.tournament_end ? Date.parse(match.tournament_end) : NaN;
  if (Number.isFinite(end)) return end >= now - 6 * 60 * 60 * 1000;
  const start = match.tournament_start ? Date.parse(match.tournament_start) : NaN;
  return Number.isFinite(start) && start >= now - 60 * 24 * 60 * 60 * 1000;
}

async function fetchTable<T>(path: string): Promise<T[]> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY },
    next: { revalidate: 43200, tags: ["eala-dashboard"] },
  });
  if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
  return response.json();
}

function roundRank(round: string | null) {
  return ({ R128: 1, R64: 2, R32: 3, R16: 4, Q: 5, S: 6, F: 7 } as Record<string, number>)[round ?? ""] ?? 0;
}

function rawValue(raw: WtaMatch, ...keys: string[]) {
  for (const key of keys) {
    const value = raw[key];
    if (value !== null && value !== undefined && String(value).trim()) return value;
  }
  return null;
}

function opponentName(match: CanonicalMatch) {
  if (match.opponent_name?.trim()) return match.opponent_name.trim();
  if (match.raw_opponent_name?.trim()) return match.raw_opponent_name.trim();
  return "Opponent";
}

function orientedScore(value: string | null, ealaWon: boolean | null) {
  if (!value?.trim()) return null;
  const sets = value.trim().split(/\s+/).map((set) => {
    const [first = "", secondRaw = ""] = set.split("-");
    return { first, second: secondRaw.replace(/\(.*/, ""), a: Number(first), b: Number(secondRaw) };
  });
  const aWins = sets.filter(s => Number.isFinite(s.a) && Number.isFinite(s.b) && s.a > s.b).length;
  const bWins = sets.filter(s => Number.isFinite(s.a) && Number.isFinite(s.b) && s.b > s.a).length;
  const ealaIsFirst = ealaWon === true ? aWins >= bWins : ealaWon === false ? aWins < bWins : true;
  return sets.map(s => ealaIsFirst ? `${s.first}-${s.second}` : `${s.second}-${s.first}`).join(" ");
}

function matchTimestamp(match: CanonicalMatch) {
  for (const value of [match.played_at, match.scheduled_at, match.raw_match_timestamp]) {
    if (typeof value !== "string" || !value) continue;
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Number.NEGATIVE_INFINITY;
}

function newestFirst(matches: CanonicalMatch[]) {
  return [...matches].sort((a, b) => matchTimestamp(b) - matchTimestamp(a));
}

function uiMatch(match: CanonicalMatch): WtaMatch {
  const timestamp = match.played_at ?? match.scheduled_at ?? match.match_date ?? match.raw_match_timestamp;
  const opponent = match.opponent_name ?? match.raw_opponent_name;
  return {
    TournamentName: match.tournament_name,
    round_name: match.round_name,
    eala_won: match.eala_won,
    scores: match.score,
    match_start: match.played_at ?? match.scheduled_at,
    match_date: match.match_date ?? timestamp,
    MatchTimeStamp: timestamp,
    opponent: opponent ? { fullName: opponent } : undefined,
    Surface: match.surface,
    city: match.venue,
    source_match_id: match.source_match_id,
  };
}

function latestMatch(matches: CanonicalMatch[]) {
  const latest = newestFirst(matches).find(m => m.category === "singles" && m.state === "completed" && m.eala_won !== null);
  return latest ? uiMatch(latest) : null;
}

function recentSingles(matches: CanonicalMatch[]): DashboardData["recentSingles"] {
  return newestFirst(matches)
    .filter(m => m.category === "singles" && m.state === "completed" && m.eala_won !== null)
    .slice(0, 5)
    .map(m => ({
      result: m.eala_won === true ? "W" : "L",
      opponent: opponentName(m),
      tournament: m.tournament_name ?? "Tournament",
      date: m.played_at
        ? new Date(m.played_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        : "—",
      round: m.round_name ?? "—",
      score: orientedScore(m.score, m.eala_won),
      sourceMatchId: m.source_match_id,
    }));
}

function records(matches: CanonicalMatch[], category: "singles" | "doubles", year?: number) {
  const completed = matches.filter(m =>
    m.category === category &&
    m.state === "completed" &&
    m.eala_won !== null &&
    (year === undefined || m.season_year === year)
  );
  return {
    wins: completed.filter(m => m.eala_won === true).length,
    losses: completed.filter(m => m.eala_won === false).length,
  };
}

function titles(matches: CanonicalMatch[], category: "singles" | "doubles", year?: number) {
  return matches.filter(m =>
    m.category === category &&
    m.state === "completed" &&
    m.eala_won === true &&
    m.round_name === "F" &&
    (year === undefined || m.season_year === year) &&
    !/125/i.test(m.tournament_name ?? "")
  ).length;
}

function grandSlamYears(matches: CanonicalMatch[]) {
  const result: Record<string, { wins: number; losses: number; best: string; bestYear?: number | null }> = {};
  const keys: Record<string, string> = {
    "AUSTRALIAN OPEN": "Australian Open",
    "ROLAND GARROS": "French Open",
    "FRENCH OPEN": "French Open",
    "WIMBLEDON": "Wimbledon",
    "US OPEN": "US Open",
  };
  const labels: Record<string, string> = { R128: "1R", R64: "2R", R32: "3R", R16: "4R", Q: "QF", S: "SF", F: "F" };
  const rank: Record<string, number> = { R128: 1, R64: 2, R32: 3, R16: 4, Q: 5, S: 6, F: 7 };
  const bestRank: Record<string, number> = {};

  for (const match of matches) {
    if (match.category !== "singles" || match.state !== "completed") continue;
    const name = (match.tournament_name ?? "").toUpperCase();
    const key = Object.entries(keys).find(([needle]) => name.includes(needle))?.[1];
    if (!key) continue;
    result[key] ??= { wins: 0, losses: 0, best: "", bestYear: null };
    if (match.eala_won === true) result[key].wins++;
    if (match.eala_won === false) result[key].losses++;
    const r = rank[match.round_name ?? ""] ?? 0;
    const year = match.season_year;
    if (r > (bestRank[key] ?? 0) || (r === (bestRank[key] ?? 0) && (year ?? 0) > (result[key].bestYear ?? 0))) {
      bestRank[key] = r;
      result[key] = { ...result[key], best: labels[match.round_name ?? ""] ?? match.round_name ?? "—", bestYear: year };
    }
  }
  return result;
}

function latestRanking(rows: Ranking[], type: "singles" | "doubles") {
  return rows.find(r => r.ranking_type === type)?.ranking ?? null;
}

const MATCH_SELECT =
  "source,source_match_id,canonical_key,category,state,tournament_name,tournament_id,tournament_level,season_year,round_name,scheduled_at,played_at,opponent_name,eala_won,score,surface,venue,canonical_role,match_date,tournament_start,tournament_end,raw_match_timestamp,raw_opponent_name,updated_at";

export async function getAllCanonicalMatches(): Promise<CanonicalMatch[]> {
  return fetchTable<CanonicalMatch>(
    `eala_canonical_matches?player_id=eq.${EALA_ID}&select=${MATCH_SELECT}&limit=1000`
  );
}

async function getRetainedNextMatch(): Promise<NextMatchTableRow | null> {
  const rows = await fetchTable<NextMatchTableRow>(
    `eala_next_match?player_id=eq.${EALA_ID}&select=tournament,round_name,opponent,match_date,match_start,surface,venue,tournament_start,tournament_end,updated_at&limit=1`
  );
  return rows[0] ?? null;
}

function withIsoTournamentDates(match: CanonicalMatch): CanonicalMatch {
  if (match.canonical_role !== "next_fixture") return match;
  return {
    ...match,
    tournament_start: isoTimestamp(match.tournament_start) ?? match.tournament_start,
    tournament_end: isoTimestamp(match.tournament_end) ?? match.tournament_end,
  };
}

export async function getCanonicalMatches(): Promise<CanonicalMatch[]> {
  const matches = (await getAllCanonicalMatches()).filter(isOfficialMatch).map(withIsoTournamentDates);
  if (matches.some((match) => match.canonical_role === "next_fixture" && match.state !== "completed" && match.state !== "cancelled")) {
    return matches;
  }

  const retained = await getRetainedNextMatch().catch(() => null);
  const fallback = retained ? canonicalFixtureFromNextMatch(retained) : null;
  return fallback ? [...matches, fallback] : matches;
}

export async function getEalaDashboardFromSupabase(): Promise<DashboardData> {
  const seasonYear = new Date().getUTCFullYear();

  const [matches, rankings, stats] = await Promise.all([
    getCanonicalMatches(),
    fetchTable<Ranking>(
      `eala_rankings?player_id=eq.${EALA_ID}&select=ranking_type,ranking&order=ranking_date.desc&limit=20`
    ),
    fetchTable<StatsRow>(
      `eala_stats?player_id=eq.${EALA_ID}&select=highest_singles_ranking,highest_doubles_ranking&limit=1`
    ),
  ]);

  const completedSingles = matches.filter(m => m.category === "singles" && m.state === "completed" && m.eala_won !== null);
  const latestUpdated = matches.reduce<string | null>((latest, m) => !latest || m.updated_at > latest ? m.updated_at : latest, null);
  const seasonSingles = records(matches, "singles", seasonYear);
  const seasonDoubles = records(matches, "doubles", seasonYear);
  const careerSingles = records(matches, "singles");
  const careerDoubles = records(matches, "doubles");
  const canonicalNext = matches
    .filter(m => m.canonical_role === "next_fixture" && m.state !== "completed" && m.state !== "cancelled")
    .sort((a,b) => {
      const aTime = Date.parse(a.scheduled_at ?? a.match_date ?? a.tournament_start ?? a.raw_match_timestamp ?? "");
      const bTime = Date.parse(b.scheduled_at ?? b.match_date ?? b.tournament_start ?? b.raw_match_timestamp ?? "");
      return (Number.isFinite(aTime) ? aTime : Number.MAX_SAFE_INTEGER) -
        (Number.isFinite(bTime) ? bTime : Number.MAX_SAFE_INTEGER);
    })[0] ?? null;
  const candidateNext: NextMatch | null = canonicalNext ? {
    tournament: canonicalNext.tournament_name ?? "Upcoming tournament",
    round_name: canonicalNext.round_name,
    opponent: canonicalNext.opponent_name,
    match_date: canonicalNext.match_date ?? canonicalNext.raw_match_timestamp,
    match_start: canonicalNext.scheduled_at,
    surface: canonicalNext.surface,
    venue: canonicalNext.venue,
    tournament_start: canonicalNext.tournament_start,
    tournament_end: canonicalNext.tournament_end,
  } : null;
  const next = candidateNext && isCurrentNextMatch(candidateNext) ? candidateNext : null;

  return {
    lastUpdated: latestUpdated,
    latestMatch: latestMatch(completedSingles),
    recentSingles: recentSingles(completedSingles),
    nextMatch: next ? {
      tournament: next.tournament,
      round: next.round_name ?? "TBA",
      opponent: next.opponent ?? "TBA",
      date: next.match_date
        ? formatNextMatchDate(next.match_date)
        : next.match_start
          ? formatNextMatchDate(next.match_start)
          : next.tournament_start
            ? (() => {
                const start = new Date(next.tournament_start);
                const end = next.tournament_end ? new Date(next.tournament_end) : null;
                if (Number.isNaN(start.getTime())) return "TBA";
                const a = start.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
                if (!end || Number.isNaN(end.getTime())) return start.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
                return a + " – " + end.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
              })()
            : "TBA",
      surface: next.surface ?? "—",
      venue: next.venue ?? "—",
      tournamentStart: next.tournament_start ?? "",
      tournamentEnd: next.tournament_end ?? "",
      timeKnown: Boolean(next.match_start),
      matchStartIso: next.match_start ?? null,
      matchTime: next.match_start ? formatNextMatchUtcTime(next.match_start) : null,
      matchTimePhilippines: next.match_start ? formatNextMatchPhilippinesTime(next.match_start) : null,
    } : null,
    singlesRank: latestRanking(rankings, "singles"),
    doublesRank: latestRanking(rankings, "doubles"),
    singlesRecord: seasonSingles,
    doublesRecord: seasonDoubles,
    singlesTitles: titles(matches, "singles", seasonYear),
    doublesTitles: titles(matches, "doubles", seasonYear),
    highestSinglesRank: stats[0]?.highest_singles_ranking ?? null,
    highestDoublesRank: stats[0]?.highest_doubles_ranking ?? null,
    grandSlams: grandSlamYears(matches),
  };
}
