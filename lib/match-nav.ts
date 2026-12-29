export type MatchNavItem = {
  slug: string;
  sourceMatchId: string;
  tournament: string;
  seasonYear: number | null;
};

export function matchPageBySourceId<T extends MatchNavItem>(matches: T[], sourceMatchId: unknown) {
  if (typeof sourceMatchId !== "string" && typeof sourceMatchId !== "number") return null;
  const id = String(sourceMatchId).trim();
  if (!id) return null;
  return matches.find((match) => match.sourceMatchId === id) ?? null;
}

export function adjacentMatches<T extends MatchNavItem>(matches: T[], slug: string) {
  const index = matches.findIndex((match) => match.slug === slug);
  if (index < 0) return { previous: null, next: null };
  return {
    // Matches are newest-first, so the older result is the previous match.
    previous: matches[index + 1] ?? null,
    next: matches[index - 1] ?? null,
  };
}

export function relatedMatches<T extends MatchNavItem>(matches: T[], current: T, limit = 3) {
  const others = matches.filter((match) => match.slug !== current.slug);
  const sameEvent = others.filter(
    (match) => match.tournament === current.tournament && match.seasonYear === current.seasonYear
  );
  if (sameEvent.length >= 2) return sameEvent.slice(0, limit);

  const sameSeason = others.filter(
    (match) =>
      match.seasonYear === current.seasonYear &&
      !sameEvent.some((eventMatch) => eventMatch.slug === match.slug)
  );
  return [...sameEvent, ...sameSeason].slice(0, limit);
}
