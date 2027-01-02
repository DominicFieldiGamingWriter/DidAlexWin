const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://didalexwin.com";

function displayPersonName(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "Opponent";
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((part) => {
      const hasLetters = /[A-Za-z]/.test(part);
      if (!hasLetters || part !== part.toUpperCase()) return part;
      return part
        .toLowerCase()
        .replace(/(^|[-'’])([a-z])/g, (_match, prefix, letter) => prefix + letter.toUpperCase());
    })
    .join(" ");
}

function formatTournament(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "—";
  const text = value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  if (/^Asb Classic$/i.test(text) || /^Auckland$/i.test(text)) return "ASB Classic";
  return text;
}

function roundText(round: unknown) {
  const map: Record<string, string> = {
    R128: "Round of 128",
    R64: "Round of 64",
    R32: "Round of 32",
    R16: "Round of 16",
    Q: "Quarter-final",
    S: "Semi-final",
    F: "Final",
  };
  return map[String(round ?? "")] ?? String(round || "—");
}

function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.path, SITE_URL).toString(),
    })),
  };
}

export const ASB_CLASSIC_2027_PATH = "/tournaments/asb-classic-2027";
export const ASB_CLASSIC_2027_URL = "https://didalexwin.com/tournaments/asb-classic-2027";
export const ASB_CLASSIC_TOURNAMENT_ID = 1049;
export const ASB_CLASSIC_YEAR = 2027;
export const ASB_CLASSIC_PAGE_DATE = "2026-12-30";

export const ASB_CLASSIC_2027_DRAW_PUBLISHED_AT = "2027-01-02T00:00:00.000Z";
export const ASB_CLASSIC_2027_QUALIFIER_LABEL =
  "Qualifier – name to be added once qualifying ends";

export const ASB_CLASSIC_2027_FALLBACK = {
  opponentLabel: "TBA (draw on Saturday, 2 Jan 2027)",
  qualifierOpponentLabel: ASB_CLASSIC_2027_QUALIFIER_LABEL,
  openingMatchTimeIso: "2027-01-05T12:30:00+08:00",
  openingMatchTimeLabel:
    "Tuesday, 5 January 2027, 12:30 PM Philippine time (UTC+8); 5:30 PM in Auckland",
  openingMatchHomepageTime: "Tuesday, 5 January at 12:30 PM Philippine time",
  openingMatchScheduleTime:
    "Tuesday, 5 January 2027, 12:30 PM Philippine time (5:30 PM in Auckland)",
} as const;

/** Manual values win when non-null. Leave opponentOverride null until a name must be forced. */
export const asbClassic2027Override = {
  opponentOverride: null as string | null,
  openingMatchTimeIso: "2027-01-05T12:30:00+08:00",
  openingMatchTimeLabel:
    "Tuesday, 5 January 2027, 12:30 PM Philippine time (UTC+8); 5:30 PM in Auckland",
};

export const ASB_CLASSIC_2027_FAQS = [
  {
    question: "When is Alex Eala's first match in 2027?",
    answer:
      "The draw was published on 2 January 2027. Alex Eala, the No. 3 seed, opens in the first round against a qualifier on Tuesday, 5 January 2027. The opponent's name will be added once qualifying ends. The women's tournament runs from 4 to 10 January 2027.",
  },
  {
    question: "What time does Alex Eala play in Philippine time?",
    answer:
      "Alex Eala is scheduled to start her first ASB Classic match at 12:30 PM Philippine time (UTC+8) on Tuesday, 5 January 2027, which is 5:30 PM in Auckland. Check the daily order of play for any changes and for her later matches.",
  },
  {
    question: "Where can I watch Alex Eala in the Philippines?",
    answer:
      "The Philippine TV channel and live stream for Alex Eala's 2027 ASB Classic matches are to be confirmed. At the 2026 ASB Classic, fans in the Philippines could watch her on Premier Sports 2 via Cignal and Cignal Play, and Blast TV also promoted live coverage. Check the WTA's Where to Watch page for the latest regional broadcast information.",
  },
  {
    question: "What seed is Alex Eala at the 2027 ASB Classic?",
    answer:
      "Alex Eala is the No. 3 seed at the 2027 ASB Classic, behind defending champion Elina Svitolina and Iva Jovic.",
  },
  {
    question: "How did Alex Eala do at the 2026 ASB Classic?",
    answer:
      "Alex Eala reached the semi-finals at the 2026 ASB Classic. She beat Donna Vekic 4-6, 6-4, 6-4, Petra Marcinko 6-0, 6-2 and Magda Linette 6-3, 6-2, before losing to Xinyu Wang 7-5, 5-7, 4-6 in the semi-finals.",
  },
] as const;

const ROUND_ORDER: Record<string, number> = {
  R128: 1,
  R64: 2,
  R32: 3,
  R16: 4,
  Q: 5,
  S: 6,
  F: 7,
};

export type AsbClassicMatchPage = {
  slug: string;
  sourceMatchId: string;
  tournament: string;
  opponent: string;
  seasonYear: number | null;
};

export type AsbClassicLiveMatch = {
  opponent: string | null;
  round: string;
  startIso: string | null;
  dateIso: string | null;
  completed: boolean;
  won: boolean | null;
  score: string | null;
  sourceMatchId: string | null;
};

export type AsbClassic2027Result = {
  round: string;
  opponent: string;
  resultLabel: "Win" | "Loss";
  score: string | null;
  slug: string | null;
  dateIso: string | null;
};

export type AsbClassic2027Guide = {
  opponentName: string | null;
  opponentLabel: string;
  opponentKnown: boolean;
  opponentQualifier: boolean;
  drawPublished: boolean;
  opponentSlug: string | null;
  openingMatchTimeIso: string;
  openingMatchTimeLabel: string;
  openingMatchHomepageTime: string;
  openingMatchScheduleTime: string;
  usedFallbackTime: boolean;
  feedHasOpenerWithoutTime: boolean;
  drawSentence: string;
  results: AsbClassic2027Result[];
  lastModified: string;
};

export function isQualifierOpponent(name: string | null | undefined) {
  const value = name?.trim() ?? "";
  return /^qualifiers?$/i.test(value);
}

export function isKnownOpponent(name: string | null | undefined) {
  const value = name?.trim() ?? "";
  if (!value) return false;
  const upper = value.toUpperCase();
  if (upper === "TBA" || upper === "OPPONENT" || upper === "BYE" || upper === "N/A") return false;
  if (isQualifierOpponent(value)) return false;
  if (/^winner of\b/i.test(value)) return false;
  if (/^tba\b/i.test(value)) return false;
  return true;
}

export function isPostDrawOpponent(name: string | null | undefined) {
  return isKnownOpponent(name) || isQualifierOpponent(name);
}

export function drawHasBeenPublished(now = Date.now()) {
  return now >= Date.parse(ASB_CLASSIC_2027_DRAW_PUBLISHED_AT);
}

export function opponentFromDrawSlot(name: string | null | undefined, playerId?: number | null) {
  const label = name?.trim() ?? "";
  if (isQualifierOpponent(label)) return "Qualifier";
  if ((playerId === null || playerId === undefined || playerId === 0) && !label) return "";
  if (isKnownOpponent(label)) return label;
  return "";
}

export function asbClassicOpenerRound(round: string | null | undefined, drawPublished: boolean) {
  const value = (round ?? "").trim();
  if (!drawPublished) return value || "TBA";
  if (!value || value.toUpperCase() === "TBA") return "R32";
  return value;
}

export function asbClassicOpenerOpponent(
  opponent: string | null | undefined,
  drawPublished: boolean
) {
  const value = opponent?.trim() ?? "";
  if (isKnownOpponent(value) || isQualifierOpponent(value)) {
    return isQualifierOpponent(value) ? "Qualifier" : value;
  }
  return drawPublished ? "Qualifier" : value || "TBA";
}

export function isAsbClassic2027Match(match: {
  tournament_id?: number | null;
  tournament_name?: string | null;
  season_year?: number | null;
  tournament_start?: string | null;
  scheduled_at?: string | null;
  played_at?: string | null;
  match_date?: string | null;
}) {
  const year =
    match.season_year ??
    yearFrom(match.tournament_start) ??
    yearFrom(match.scheduled_at) ??
    yearFrom(match.played_at) ??
    yearFrom(match.match_date);
  if (year !== ASB_CLASSIC_YEAR) return false;
  if (match.tournament_id === ASB_CLASSIC_TOURNAMENT_ID) return true;
  const name = `${match.tournament_name ?? ""}`.toLowerCase();
  return /\basb classic\b/.test(name) || /\bauckland\b/.test(name);
}

function yearFrom(value: string | null | undefined) {
  if (!value) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    const year = Number(value.slice(0, 4));
    return Number.isFinite(year) ? year : null;
  }
  return new Date(parsed).getUTCFullYear();
}

export function hasClockTime(iso: string | null | undefined) {
  return Boolean(iso && /T\d{2}:\d{2}/.test(iso) && !Number.isNaN(Date.parse(iso)));
}

export function normalizeRound(round: string | null | undefined) {
  const value = (round ?? "").trim().toUpperCase();
  if (!value || value === "TBA") return "TBA";
  if (value === "1" || value === "R32") return "R32";
  if (value === "2" || value === "R16") return "R16";
  if (value === "3" || value === "Q" || value === "QF") return "Q";
  if (value === "4" || value === "S" || value === "SF") return "S";
  if (value === "5" || value === "F") return "F";
  return value;
}

function guideRoundLabel(round: string) {
  const code = normalizeRound(round);
  const labels: Record<string, string> = {
    R32: "Round of 32",
    R16: "Round of 16",
    Q: "Quarter-final",
    S: "Semi-final",
    F: "Final",
  };
  return labels[code] ?? roundText(code);
}

function roundRank(round: string) {
  return ROUND_ORDER[normalizeRound(round)] ?? 99;
}

function formatGuideTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return ASB_CLASSIC_2027_FALLBACK.openingMatchTimeLabel;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Asia/Manila" });
  const day = date.toLocaleDateString("en-GB", { day: "numeric", timeZone: "Asia/Manila" });
  const month = date.toLocaleDateString("en-GB", { month: "long", timeZone: "Asia/Manila" });
  const year = date.toLocaleDateString("en-GB", { year: "numeric", timeZone: "Asia/Manila" });
  const phTime = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Manila",
  });
  const aucklandTime = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Pacific/Auckland",
  });
  return `${weekday}, ${day} ${month} ${year}, ${phTime} Philippine time (UTC+8); ${aucklandTime} in Auckland`;
}

function formatHomepageTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return ASB_CLASSIC_2027_FALLBACK.openingMatchHomepageTime;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Asia/Manila" });
  const day = date.toLocaleDateString("en-GB", { day: "numeric", timeZone: "Asia/Manila" });
  const month = date.toLocaleDateString("en-GB", { month: "long", timeZone: "Asia/Manila" });
  const phTime = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Manila",
  });
  return `${weekday}, ${day} ${month} at ${phTime} Philippine time`;
}

function formatScheduleTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return ASB_CLASSIC_2027_FALLBACK.openingMatchScheduleTime;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Asia/Manila" });
  const day = date.toLocaleDateString("en-GB", { day: "numeric", timeZone: "Asia/Manila" });
  const month = date.toLocaleDateString("en-GB", { month: "long", timeZone: "Asia/Manila" });
  const year = date.toLocaleDateString("en-GB", { year: "numeric", timeZone: "Asia/Manila" });
  const phTime = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Manila",
  });
  const aucklandTime = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Pacific/Auckland",
  });
  return `${weekday}, ${day} ${month} ${year}, ${phTime} Philippine time (${aucklandTime} in Auckland)`;
}

function pickOpeningMatch(matches: AsbClassicLiveMatch[]) {
  return [...matches].sort((a, b) => {
    const rank = roundRank(a.round) - roundRank(b.round);
    if (rank !== 0) return rank;
    if (Boolean(a.opponent) !== Boolean(b.opponent)) return a.opponent ? -1 : 1;
    return 0;
  })[0] ?? null;
}

export function mergeAsbClassicMatches(primary: AsbClassicLiveMatch[], secondary: AsbClassicLiveMatch[]) {
  const merged = [...primary];
  for (const match of secondary) {
    const existing = merged.find(
      (item) =>
        (item.sourceMatchId && match.sourceMatchId && item.sourceMatchId === match.sourceMatchId) ||
        (item.round !== "TBA" && item.round === match.round && item.opponent && item.opponent === match.opponent)
    );
    if (!existing) {
      merged.push(match);
      continue;
    }
    existing.opponent = existing.opponent ?? match.opponent;
    existing.startIso = existing.startIso ?? match.startIso;
    existing.dateIso = existing.dateIso ?? match.dateIso;
    existing.completed = existing.completed || match.completed;
    existing.won = existing.won ?? match.won;
    existing.score = existing.score ?? match.score;
    existing.sourceMatchId = existing.sourceMatchId ?? match.sourceMatchId;
    if (existing.round === "TBA") existing.round = match.round;
  }
  return merged;
}

function findMatchSlug(pages: AsbClassicMatchPage[], match: AsbClassicLiveMatch) {
  if (match.sourceMatchId) {
    const byId = pages.find((page) => page.sourceMatchId === match.sourceMatchId);
    if (byId) return byId.slug;
  }
  if (!match.opponent) return null;
  const byOpponent = pages.find(
    (page) =>
      page.seasonYear === ASB_CLASSIC_YEAR &&
      formatTournament(page.tournament) === "ASB Classic" &&
      page.opponent.toLowerCase() === match.opponent!.toLowerCase()
  );
  return byOpponent?.slug ?? null;
}

export function resolveAsbClassic2027Guide(input: {
  override?: typeof asbClassic2027Override;
  liveMatches: AsbClassicLiveMatch[];
  pages?: AsbClassicMatchPage[];
  now?: number;
}): AsbClassic2027Guide {
  const override = input.override ?? asbClassic2027Override;
  const pages = input.pages ?? [];
  const now = input.now ?? Date.now();
  const opening = pickOpeningMatch(input.liveMatches);
  const liveOpponent = opening?.opponent && isKnownOpponent(opening.opponent) ? opening.opponent : null;
  const liveQualifier = Boolean(opening?.opponent && isQualifierOpponent(opening.opponent));
  const overrideOpponent =
    override.opponentOverride && isKnownOpponent(override.opponentOverride)
      ? displayPersonName(override.opponentOverride)
      : null;
  const opponentName = overrideOpponent ?? liveOpponent;
  const opponentKnown = Boolean(opponentName);
  const drawPublished =
    opponentKnown ||
    liveQualifier ||
    Boolean(opening && normalizeRound(opening.round) !== "TBA") ||
    drawHasBeenPublished(now);
  const opponentQualifier = !opponentKnown && (liveQualifier || drawPublished);

  const liveTimeIso = opening?.startIso && hasClockTime(opening.startIso) ? opening.startIso : null;
  const overrideTimeIso = override.openingMatchTimeIso?.trim() || null;
  const overrideTimeLabel = override.openingMatchTimeLabel?.trim() || null;
  const overrideTimeForced =
    Boolean(overrideTimeIso) &&
    Date.parse(overrideTimeIso as string) !== Date.parse(ASB_CLASSIC_2027_FALLBACK.openingMatchTimeIso);
  const openingMatchTimeIso = overrideTimeForced
    ? (overrideTimeIso as string)
    : liveTimeIso ?? overrideTimeIso ?? ASB_CLASSIC_2027_FALLBACK.openingMatchTimeIso;
  const resolvedTimeIso = openingMatchTimeIso;
  const openingMatchTimeLabel = overrideTimeForced
    ? overrideTimeLabel ?? formatGuideTime(resolvedTimeIso)
    : liveTimeIso
      ? Date.parse(liveTimeIso) === Date.parse(ASB_CLASSIC_2027_FALLBACK.openingMatchTimeIso)
        ? ASB_CLASSIC_2027_FALLBACK.openingMatchTimeLabel
        : formatGuideTime(liveTimeIso)
      : overrideTimeLabel ?? ASB_CLASSIC_2027_FALLBACK.openingMatchTimeLabel;
  const openingMatchHomepageTime =
    Date.parse(resolvedTimeIso) === Date.parse(ASB_CLASSIC_2027_FALLBACK.openingMatchTimeIso)
      ? ASB_CLASSIC_2027_FALLBACK.openingMatchHomepageTime
      : formatHomepageTime(resolvedTimeIso);
  const openingMatchScheduleTime =
    Date.parse(resolvedTimeIso) === Date.parse(ASB_CLASSIC_2027_FALLBACK.openingMatchTimeIso)
      ? ASB_CLASSIC_2027_FALLBACK.openingMatchScheduleTime
      : formatScheduleTime(resolvedTimeIso);

  const openingPageMatch = opening
    ? { ...opening, opponent: opponentName }
    : opponentName
      ? {
          opponent: opponentName,
          round: "R32",
          startIso: openingMatchTimeIso,
          dateIso: openingMatchTimeIso,
          completed: false,
          won: null,
          score: null,
          sourceMatchId: null,
        }
      : null;

  const results = input.liveMatches
    .filter((match) => match.completed && match.won !== null && isKnownOpponent(match.opponent))
    .sort((a, b) => roundRank(a.round) - roundRank(b.round))
    .map((match) => ({
      round: guideRoundLabel(match.round),
      opponent: match.opponent as string,
      resultLabel: match.won ? ("Win" as const) : ("Loss" as const),
      score: match.score,
      slug: findMatchSlug(pages, match),
      dateIso: match.dateIso,
    }));

  const latestMatchDate = input.liveMatches
    .map((match) => match.dateIso)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];

  return {
    opponentName,
    opponentLabel: opponentName
      ?? (opponentQualifier ? ASB_CLASSIC_2027_FALLBACK.qualifierOpponentLabel : ASB_CLASSIC_2027_FALLBACK.opponentLabel),
    opponentKnown,
    opponentQualifier,
    drawPublished,
    opponentSlug: openingPageMatch ? findMatchSlug(pages, openingPageMatch) : null,
    openingMatchTimeIso,
    openingMatchTimeLabel,
    openingMatchHomepageTime,
    openingMatchScheduleTime,
    usedFallbackTime: !liveTimeIso && !overrideTimeForced,
    feedHasOpenerWithoutTime: Boolean(opening && !opening.startIso),
    drawSentence: drawPublished
      ? "The draw was published on Saturday, 2 January 2027."
      : "The draw is on Saturday, 2 January 2027.",
    results,
    lastModified: latestMatchDate ?? ASB_CLASSIC_PAGE_DATE,
  };
}

export function asbClassic2027LastModified(guide: AsbClassic2027Guide) {
  return guide.lastModified || ASB_CLASSIC_PAGE_DATE;
}

function venueJsonLd() {
  return {
    "@type": "Place",
    name: "Manuka Doctor Arena",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Auckland",
      addressCountry: "NZ",
    },
  };
}

function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function asbClassic2027Faqs(guide: AsbClassic2027Guide) {
  return ASB_CLASSIC_2027_FAQS.map((item) => {
    if (item.question !== "When is Alex Eala's first match in 2027?") return item;
    if (guide.opponentKnown && guide.opponentName) {
      return {
        ...item,
        answer: `The draw was published on 2 January 2027. Alex Eala, the No. 3 seed, opens in the first round against ${guide.opponentName} on Tuesday, 5 January 2027. The women's tournament runs from 4 to 10 January 2027.`,
      };
    }
    if (guide.opponentQualifier || guide.drawPublished) {
      return item;
    }
    return {
      ...item,
      answer:
        "Alex Eala's first match of 2027 is her opening singles match at the ASB Classic in Auckland on Tuesday, 5 January 2027. The women's tournament runs from 4 to 10 January 2027.",
    };
  });
}

export function asbClassic2027JsonLd(guide: AsbClassic2027Guide) {
  const tournamentId = `${ASB_CLASSIC_2027_URL}#tournament`;
  const openingMatchName = guide.opponentKnown
    ? `Alexandra Eala vs ${guide.opponentName} – 2027 ASB Classic`
    : "Alexandra Eala – 2027 ASB Classic opening singles match";

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SportsEvent",
        "@id": tournamentId,
        name: "2027 ASB Classic Women's Singles – Alex Eala",
        description:
          "Alex Eala competes as the No. 3 seed at the 2027 ASB Classic, a WTA 250 outdoor hard-court tournament in Auckland.",
        sport: "Tennis",
        startDate: "2027-01-04",
        endDate: "2027-01-10",
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: venueJsonLd(),
        url: ASB_CLASSIC_2027_URL,
        competitor: [
          {
            "@type": "Person",
            name: "Alexandra Eala",
            alternateName: "Alex Eala",
          },
        ],
        organizer: {
          "@type": "Organization",
          name: "WTA",
          url: "https://www.wtatennis.com/",
        },
        sameAs: "https://www.wtatennis.com/tournaments/1049/auckland/2027",
      },
      {
        "@type": "SportsEvent",
        "@id": `${ASB_CLASSIC_2027_URL}#opening-match`,
        name: openingMatchName,
        description: guide.opponentKnown && guide.opponentName
          ? `Alexandra Eala v ${guide.opponentName}, Round of 32, ASB Classic 2027 in Auckland.`
          : "Alexandra Eala v Qualifier, Round of 32, ASB Classic 2027 in Auckland.",
        sport: "Tennis",
        startDate: guide.openingMatchTimeIso,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: venueJsonLd(),
        url: ASB_CLASSIC_2027_URL,
        competitor: [
          { "@type": "Person", name: "Alexandra Eala" },
          ...(guide.opponentKnown && guide.opponentName
            ? [{ "@type": "Person", name: guide.opponentName }]
            : []),
        ],
        organizer: {
          "@type": "Organization",
          name: "WTA",
          url: "https://www.wtatennis.com/",
        },
        superEvent: { "@id": tournamentId },
      },
      {
        ...faqJsonLd([...asbClassic2027Faqs(guide)]),
        "@id": `${ASB_CLASSIC_2027_URL}#faq`,
      },
      breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Schedule", path: "/schedule" },
        { name: "2027 ASB Classic", path: ASB_CLASSIC_2027_PATH },
      ]),
    ],
  };
}

export function asbClassic2027Metadata() {
  return {
    title: "Alex Eala ASB Classic 2027 Schedule | Did Alex Win?",
    description:
      "Alex Eala is the No. 3 seed at the 2027 ASB Classic. The draw was published on 2 January. She opens against a qualifier on 5 January at 12:30 PM Philippine time.",
    path: ASB_CLASSIC_2027_PATH,
  };
}
