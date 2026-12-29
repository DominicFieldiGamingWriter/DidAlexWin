export type MatchLike = {
  source?: string | null;
  tournament_name?: string | null;
  tournament_level?: string | null;
  venue?: string | null;
  canonical_key?: string | null;
};

const EXHIBITION_PATTERNS = [
  /\bexhibition\b/i,
  /\bworld tennis league\b/i,
  /\bwtl\b/i,
  /\bsix kings(?: slam)?\b/i,
  /\bultimate tennis showdown\b/i,
  /\buts\b/i,
  /\bhopman\b/i,
  /\bkooyong\b/i,
  /\bcharity\b/i,
  /\binvitational\b/i,
  /\bshowdown\b/i,
  /\bgame\.\s*set\.\s*celebrate\b/i,
  /\bphilippine arena\b/i,
  /\bthe six\b/i,
];

const NON_OFFICIAL_EVENT_PATTERNS = [
  /\basian games\b/i,
  /\bsea games\b/i,
  /\bsoutheast asian games\b/i,
];

const OFFICIAL_EVENT_PATTERNS = [
  /\bwta\b/i,
  /\bitf\b/i,
  /\bgrand slam\b/i,
  /\baustralian open\b/i,
  /\broland garros\b/i,
  /\bfrench open\b/i,
  /\bwimbledon\b/i,
  /\bus open\b/i,
  /\bbillie jean king cup\b/i,
  /\bfed cup\b/i,
  /\bolympic/i,
  /\bunited cup\b/i,
];

function haystack(match: MatchLike) {
  return [
    match.tournament_name,
    match.tournament_level,
    match.venue,
    match.canonical_key,
    match.source,
  ]
    .filter(Boolean)
    .join(" ");
}

export function isExhibitionOrUnofficialMatch(match: MatchLike) {
  const text = haystack(match);
  if (!text.trim()) return false;
  if (match.source === "bornan") return true;
  if (EXHIBITION_PATTERNS.some((pattern) => pattern.test(text))) return true;
  if (NON_OFFICIAL_EVENT_PATTERNS.some((pattern) => pattern.test(text))) return true;
  return false;
}

export function isOfficialMatch(match: MatchLike) {
  return !isExhibitionOrUnofficialMatch(match);
}

export function isExcludedMatchSlug(slug: string) {
  const text = slug.replace(/-/g, " ");
  return (
    EXHIBITION_PATTERNS.some((pattern) => pattern.test(text)) ||
    NON_OFFICIAL_EVENT_PATTERNS.some((pattern) => pattern.test(text)) ||
    /\bw singles\b/i.test(text)
  );
}

export function looksLikeOfficialEventName(name: string) {
  return OFFICIAL_EVENT_PATTERNS.some((pattern) => pattern.test(name));
}
