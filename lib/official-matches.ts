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
  /\bgame\.\s*set\.\s*celebrate\b/i,
  /\bphilippine arena\b/i,
  /\bthe six\b/i,
];

const OFFICIAL_NATIONAL_TEAM_PATTERNS = [
  /\basian games\b/i,
  /\bsea games\b/i,
  /\bsoutheast asian games\b/i,
  /\bolympic/i,
  /\bunited cup\b/i,
  /\bbillie jean king cup\b/i,
  /\bfed cup\b/i,
];

function haystack(match: MatchLike) {
  return [
    match.tournament_name,
    match.tournament_level,
    match.venue,
    match.canonical_key,
  ]
    .filter(Boolean)
    .join(" ");
}

export function isOfficialNationalTeamMatch(match: MatchLike) {
  const text = haystack(match);
  return OFFICIAL_NATIONAL_TEAM_PATTERNS.some((pattern) => pattern.test(text));
}

export function isExhibitionMatch(match: MatchLike) {
  if (isOfficialNationalTeamMatch(match)) return false;
  const text = haystack(match);
  if (!text.trim()) return false;
  return EXHIBITION_PATTERNS.some((pattern) => pattern.test(text));
}

export function isOfficialMatch(match: MatchLike) {
  return !isExhibitionMatch(match);
}

export function isExcludedMatchSlug(slug: string) {
  const text = slug.replace(/-/g, " ");
  if (OFFICIAL_NATIONAL_TEAM_PATTERNS.some((pattern) => pattern.test(text))) {
    return false;
  }
  return EXHIBITION_PATTERNS.some((pattern) => pattern.test(text));
}
