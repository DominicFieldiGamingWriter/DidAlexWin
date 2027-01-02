import {
  ASB_CLASSIC_TOURNAMENT_ID,
  ASB_CLASSIC_YEAR,
  hasClockTime,
  isAsbClassic2027Match,
  isKnownOpponent,
  isPostDrawOpponent,
  isQualifierOpponent,
  mergeAsbClassicMatches,
  normalizeRound,
  opponentFromDrawSlot,
  resolveAsbClassic2027Guide,
  type AsbClassic2027Guide,
  type AsbClassicLiveMatch,
} from "./asb-classic-2027";
import { displayPersonName, orientedScore, scoreLabel } from "./format";
import { getIndexableMatches } from "./matches";
import { PLAYER } from "./site";
import { getCanonicalMatches, type CanonicalMatch } from "./supabase";

const WTA_API = "https://api.wtatennis.com/tennis";

type Row = Record<string, unknown>;

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function num(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function canonicalOpponent(match: CanonicalMatch) {
  const raw = match.opponent_name?.trim() || match.raw_opponent_name?.trim() || "";
  return raw ? displayPersonName(raw) : "";
}

function canonicalStartIso(match: CanonicalMatch) {
  for (const value of [match.scheduled_at, match.raw_match_timestamp, match.played_at]) {
    if (hasClockTime(value)) return value;
  }
  return null;
}

function canonicalDateIso(match: CanonicalMatch) {
  for (const value of [match.played_at, match.scheduled_at, match.match_date, match.raw_match_timestamp]) {
    if (typeof value === "string" && value && !Number.isNaN(Date.parse(value))) return value;
  }
  return null;
}

function fromCanonical(match: CanonicalMatch): AsbClassicLiveMatch {
  const opponent = canonicalOpponent(match);
  return {
    opponent: isPostDrawOpponent(opponent) ? (isQualifierOpponent(opponent) ? "Qualifier" : opponent) : null,
    round: normalizeRound(match.round_name),
    startIso: canonicalStartIso(match),
    dateIso: canonicalDateIso(match),
    completed: match.state === "completed" && match.eala_won !== null,
    won: match.eala_won,
    score: scoreLabel(orientedScore(match.score, match.eala_won)),
    sourceMatchId: match.source_match_id,
  };
}

function wtaOpponent(match: Row) {
  const ealaIsA = text(match.PlayerIDA) === String(PLAYER.id);
  const first = text(ealaIsA ? match.PlayerNameFirstB : match.PlayerNameFirstA);
  const last = text(ealaIsA ? match.PlayerNameLastB : match.PlayerNameLastA);
  const name = [first, last].filter(Boolean).join(" ").trim();
  return name ? displayPersonName(name) : "";
}

function wtaWon(match: Row): boolean | null {
  const winner = text(match.Winner).trim();
  const ealaIsA = text(match.PlayerIDA) === String(PLAYER.id);
  if (winner === "2") return ealaIsA;
  if (winner === "3") return !ealaIsA;
  if (winner === "1") return ealaIsA;
  return null;
}

function invertScore(score: string) {
  return score
    .split(",")
    .map((set) => {
      const [first = "", second = ""] = set.trim().split("-");
      return second ? `${second}-${first}` : set.trim();
    })
    .join(", ");
}

function wtaAlexScore(match: Row, won: boolean | null) {
  const raw = text(match.ScoreString).trim().replace(/\s+/g, "");
  if (!raw) return null;
  const winnerFirst = raw.replace(/,/g, ", ");
  if (won === false) return invertScore(winnerFirst);
  return winnerFirst;
}

function fromWtaMatch(match: Row): AsbClassicLiveMatch | null {
  const ids = [match.PlayerIDA, match.PlayerIDB, match.PlayerIDA2, match.PlayerIDB2].map(text);
  if (!ids.includes(String(PLAYER.id))) return null;
  const drawType = text(match.DrawMatchType).toUpperCase();
  const matchId = text(match.MatchID);
  if (drawType === "D" || drawType === "DOUBLES" || matchId.toUpperCase().startsWith("LD")) return null;
  const state = text(match.MatchState).trim().toUpperCase();
  const completed = ["F", "C", "FINISHED", "COMPLETED"].includes(state);
  const won = completed ? wtaWon(match) : null;
  const start = text(match.MatchTimeStamp);
  const opponent = wtaOpponent(match);
  return {
    opponent: isPostDrawOpponent(opponent) ? (isQualifierOpponent(opponent) ? "Qualifier" : opponent) : null,
    round: normalizeRound(text(match.RoundID) || text(match.RoundDesc)),
    startIso: hasClockTime(start) ? start : null,
    dateIso: start || text(match.MatchDate) || null,
    completed: completed && won !== null,
    won,
    score: completed ? wtaAlexScore(match, won) : null,
    sourceMatchId: matchId || null,
  };
}

function records(payload: unknown, key: string): Row[] {
  if (!payload || typeof payload !== "object") return [];
  const value = (payload as Row)[key];
  return Array.isArray(value) ? value.filter((item): item is Row => !!item && typeof item === "object") : [];
}

function drawEvents(payload: unknown): Row[] {
  if (!payload || typeof payload !== "object") return [];
  const raw = (payload as Row).drawInfo;
  if (!Array.isArray(raw)) return [];
  const events: Row[] = [];
  for (const item of raw) {
    let value: unknown = item;
    if (typeof item === "string") {
      try {
        value = JSON.parse(item);
      } catch {
        continue;
      }
    }
    if (!value || typeof value !== "object") continue;
    const eventList = (((value as Row).Draws as Row | undefined)?.Events as Row | undefined)?.Event;
    if (!Array.isArray(eventList)) continue;
    for (const event of eventList) {
      if (event && typeof event === "object") events.push(event as Row);
    }
  }
  return events;
}

function drawMatchPlayers(match: Row): Row[] {
  const pts = (match.Players as Row | undefined)?.PT;
  if (!Array.isArray(pts)) return [];
  return pts.filter((pt): pt is Row => !!pt && typeof pt === "object");
}

function drawPlayerId(pt: Row) {
  const player = pt.Player && typeof pt.Player === "object" ? (pt.Player as Row) : {};
  return num(player.id);
}

function drawPlayerName(pt: Row) {
  const player = pt.Player && typeof pt.Player === "object" ? (pt.Player as Row) : {};
  return text(pt.PTDisplayLine) || [text(player.FirstName), text(player.SurName)].filter(Boolean).join(" ").trim();
}

function drawMatchContainsEala(match: Row) {
  return drawMatchPlayers(match).some((pt) => drawPlayerId(pt) === PLAYER.id);
}

function drawEventMatches(event: Row) {
  const rounds = (event.Results as Row | undefined)?.Round;
  if (!Array.isArray(rounds)) return [] as Array<{ roundId: number; match: Row }>;
  const result: Array<{ roundId: number; match: Row }> = [];
  for (const round of rounds) {
    if (!round || typeof round !== "object") continue;
    const roundId = num((round as Row).roundId);
    const matches = (round as Row).Match;
    if (roundId === null || !Array.isArray(matches)) continue;
    for (const match of matches) {
      if (match && typeof match === "object") result.push({ roundId, match: match as Row });
    }
  }
  return result;
}

function drawRoundName(roundId: number) {
  return ({ 1: "F", 2: "S", 3: "Q", 4: "R16", 5: "R32", 6: "R64", 7: "R128" } as Record<number, string>)[roundId] ?? "TBA";
}

function findDrawOpponent(current: Row) {
  const players = drawMatchPlayers(current);
  const direct = players.find((pt) => drawPlayerId(pt) !== PLAYER.id);
  if (!direct) return "";
  const opponent = opponentFromDrawSlot(drawPlayerName(direct), drawPlayerId(direct));
  return opponent && isKnownOpponent(opponent) ? displayPersonName(opponent) : opponent;
}

function fromWtaDraw(payload: unknown): AsbClassicLiveMatch[] {
  const events = drawEvents(payload).filter(
    (event) => text(event.EventTypeCode) === "LS" || /Women's Singles/i.test(text(event.DrawTypeTitle))
  );
  const matches: AsbClassicLiveMatch[] = [];
  for (const event of events) {
    for (const item of drawEventMatches(event)) {
      if (!drawMatchContainsEala(item.match)) continue;
      const opponent = findDrawOpponent(item.match);
      const start = text(item.match.MatchTimeStamp);
      const finished = num(item.match.finished) === 1 || text(item.match.mState).toUpperCase() === "F";
      matches.push({
        opponent: isPostDrawOpponent(opponent) ? opponent : null,
        round: drawRoundName(item.roundId),
        startIso: hasClockTime(start) ? start : null,
        dateIso: start || null,
        completed: finished,
        won: null,
        score: null,
        sourceMatchId: text(item.match.Id) || null,
      });
    }
  }
  return matches;
}

async function fetchWtaJson(path: string) {
  try {
    const response = await fetch(`${WTA_API}${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 43200, tags: ["eala-dashboard"] },
    });
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

export async function getAsbClassic2027Guide(): Promise<AsbClassic2027Guide> {
  const [canonical, pages, wtaMatchesPayload, wtaDrawPayload] = await Promise.all([
    getCanonicalMatches().catch(() => [] as CanonicalMatch[]),
    getIndexableMatches().catch(() => []),
    fetchWtaJson(`/tournaments/${ASB_CLASSIC_TOURNAMENT_ID}/${ASB_CLASSIC_YEAR}/matches`),
    fetchWtaJson(`/tournaments/${ASB_CLASSIC_TOURNAMENT_ID}/${ASB_CLASSIC_YEAR}/draw`),
  ]);

  const archiveMatches = canonical
    .filter((match) => match.category === "singles" && isAsbClassic2027Match(match))
    .map(fromCanonical);
  const wtaMatches = records(wtaMatchesPayload, "matches")
    .map(fromWtaMatch)
    .filter((match): match is AsbClassicLiveMatch => Boolean(match));
  const wtaDraw = fromWtaDraw(wtaDrawPayload);
  const liveMatches = mergeAsbClassicMatches(mergeAsbClassicMatches(wtaMatches, wtaDraw), archiveMatches);

  return resolveAsbClassic2027Guide({ liveMatches, pages });
}
