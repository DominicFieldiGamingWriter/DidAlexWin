import { readFileSync } from "node:fs";
import { join } from "node:path";

export type EventPlace = {
  name: string;
  locality: string;
  country: string;
};

export type SportsEventInput = {
  name: string;
  description: string;
  startDate?: string | null;
  endDate?: string | null;
  locationName?: string | null;
  locality?: string | null;
  country?: string | null;
  opponent?: string | null;
  completed?: boolean;
  url: string;
  organizerName?: string | null;
  organizerUrl?: string | null;
};

type MatchFacts = {
  startDate: string | null;
  city: string | null;
  country: string | null;
  tournament: string | null;
  year: number | null;
  level: string | null;
};

const FACTS = JSON.parse(
  readFileSync(join(process.cwd(), "lib/match-event-facts.json"), "utf8")
) as Record<string, MatchFacts>;

function absoluteUrl(path: string) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://didalexwin.com";
  return new URL(path, site).toString();
}

const COUNTRY_CODES: Record<string, string> = {
  AUSTRALIA: "AU",
  AUSTRIA: "AT",
  BELGIUM: "BE",
  BRAZIL: "BR",
  CANADA: "CA",
  CHINA: "CN",
  CROATIA: "HR",
  "CZECH REPUBLIC": "CZ",
  FRANCE: "FR",
  GERMANY: "DE",
  "GREAT BRITAIN": "GB",
  "HONG KONG": "HK",
  HKG: "HK",
  INDIA: "IN",
  ITALY: "IT",
  JAPAN: "JP",
  LUXEMBOURG: "LU",
  MEXICO: "MX",
  "NEW ZEALAND": "NZ",
  PHILIPPINES: "PH",
  POLAND: "PL",
  PORTUGAL: "PT",
  QATAR: "QA",
  ROMANIA: "RO",
  SINGAPORE: "SG",
  SLOVAKIA: "SK",
  "SLOVAK REPUBLIC": "SK",
  SPAIN: "ES",
  SWITZERLAND: "CH",
  THAILAND: "TH",
  TUNISIA: "TN",
  "UNITED ARAB EMIRATES": "AE",
  "UNITED STATES": "US",
  USA: "US",
};

const PLACE_COUNTRIES: Record<string, string> = {
  AUCKLAND: "NZ",
  BELLINZONA: "CH",
  CARY: "US",
  DUBAI: "AE",
  "HONG KONG": "HK",
  INDORE: "IN",
  MADRID: "ES",
  NAGOYA: "JP",
  NINGBO: "CN",
  SINGAPORE: "SG",
  TOKYO: "JP",
  WUHAN: "CN",
};

function titleCasePlace(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bUs\b/g, "US")
    .replace(/\bDc\b/g, "DC");
}

export function isoEventDate(value: string | null | undefined) {
  const raw = value?.trim() ?? "";
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
  const withOffset = /[+-]\d{2}$/.test(normalized) ? `${normalized}:00` : normalized;
  const parsed = Date.parse(withOffset);
  if (Number.isNaN(parsed)) return null;
  const iso = new Date(parsed).toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
}

export function normalizeCountry(value: string | null | undefined) {
  const raw = value?.trim().toUpperCase() ?? "";
  if (!raw || raw === "EUROPE") return null;
  if (COUNTRY_CODES[raw]) return COUNTRY_CODES[raw];
  if (raw.includes("UNITED STATES") || raw.endsWith(", FL") || raw.startsWith("FL,") || raw.startsWith("NY,") || raw.startsWith("CA,") || raw.startsWith("OH,") || raw.startsWith("DC,")) {
    return "US";
  }
  if (PLACE_COUNTRIES[raw]) return PLACE_COUNTRIES[raw];
  if (/^[A-Z]{2}$/.test(raw)) return raw;
  if (raw === "CHN") return "CN";
  if (raw === "JPN") return "JP";
  if (raw === "SGP") return "SG";
  if (raw === "NZL") return "NZ";
  if (raw === "AUS") return "AU";
  return null;
}

function localityFrom(city: string | null | undefined, tournament: string | null | undefined) {
  const place = city?.trim() || "";
  if (place && !/^asian games\b/i.test(place)) return titleCasePlace(place);
  const name = (tournament ?? "").trim();
  if (/asian games/i.test(name)) return "Nagoya";
  const titled = name.split(/\s+-\s+/)[0]?.replace(/\s+\d+$/, "").replace(/\s+125$/, "").trim();
  return titled ? titleCasePlace(titled) : null;
}

function knownVenue(tournament: string | null | undefined) {
  const name = tournament ?? "";
  if (/\baustralian open\b/i.test(name)) return { name: "Melbourne Park", locality: "Melbourne" };
  if (/\broland garros\b/i.test(name)) return { name: "Stade Roland-Garros", locality: "Paris" };
  if (/\bwimbledon\b/i.test(name)) return { name: "All England Lawn Tennis Club", locality: "Wimbledon" };
  if (/\bus open\b/i.test(name)) {
    return { name: "USTA Billie Jean King National Tennis Center", locality: "New York" };
  }
  if (/\basb classic\b/i.test(name) || /^auckland$/i.test(name.trim())) {
    return { name: "Manuka Doctor Arena", locality: "Auckland" };
  }
  if (/\basian games\b/i.test(name)) {
    return { name: "Nagoya City Higashiyama Park Tennis Center", locality: "Nagoya" };
  }
  return null;
}

function isHongKongPlace(...values: Array<string | null | undefined>) {
  return values.some((value) => /\bhong kong\b/i.test(value ?? ""));
}

export function resolveEventPlace(input: {
  venue?: string | null;
  city?: string | null;
  country?: string | null;
  tournament?: string | null;
}): EventPlace | null {
  const venue = knownVenue(input.tournament);
  const locality =
    venue?.locality ||
    localityFrom(input.city || input.venue, input.tournament);
  if (!locality) return null;
  const country = isHongKongPlace(locality, input.city, input.venue, input.tournament, input.country)
    ? "HK"
    : normalizeCountry(input.country) ||
      normalizeCountry(locality) ||
      PLACE_COUNTRIES[locality.toUpperCase()] ||
      null;
  if (!country) return null;
  const specificVenue =
    input.venue?.trim() &&
    !/^asian games\b/i.test(input.venue) &&
    titleCasePlace(input.venue) !== locality
      ? titleCasePlace(input.venue)
      : null;
  const name = venue?.name || specificVenue || locality;
  return { name, locality, country };
}

export function matchEventFacts(sourceMatchId: string | null | undefined) {
  if (!sourceMatchId) return null;
  return FACTS[sourceMatchId] ?? null;
}

export function resolveMatchEventStart(input: {
  dateIso?: string | null;
  tournamentStart?: string | null;
  sourceMatchId?: string | null;
}) {
  return (
    isoEventDate(input.dateIso) ||
    isoEventDate(input.tournamentStart) ||
    isoEventDate(matchEventFacts(input.sourceMatchId)?.startDate)
  );
}

export function matchEventDescription(input: {
  opponent: string;
  round: string;
  tournament: string;
  year?: number | null;
  locality?: string | null;
}) {
  const year = input.year ? ` ${input.year}` : "";
  const where = input.locality ? ` in ${input.locality}` : "";
  return `Alexandra Eala v ${input.opponent}, ${input.round}, ${input.tournament}${year}${where}.`;
}

export function resolveMatchTournamentLevel(
  sourceMatchId?: string | null,
  tournamentLevel?: string | null
) {
  return tournamentLevel?.trim() || matchEventFacts(sourceMatchId)?.level || null;
}

export function eventOrganizer(tournament?: string | null, level?: string | null) {
  const name = tournament ?? "";
  const text = `${name} ${level ?? ""}`.toLowerCase();
  if (/\basian games\b/.test(text)) {
    return { name: "Olympic Council of Asia", url: "https://ocasia.org/" };
  }
  if (/\bbillie jean king cup\b/.test(text) || /\bfed cup\b/.test(text)) {
    return { name: "ITF", url: "https://www.itftennis.com/" };
  }
  if (/\baustralian open\b/.test(text)) {
    return { name: "Tennis Australia", url: "https://www.tennis.com.au/" };
  }
  if (/\broland garros\b/.test(text) || /\bfrench open\b/.test(text)) {
    return { name: "FFT", url: "https://www.fft.fr/" };
  }
  if (/\bwimbledon\b/.test(text)) {
    return { name: "AELTC", url: "https://www.wimbledon.com/" };
  }
  if (/\bus open\b/.test(text)) {
    return { name: "USTA", url: "https://www.usta.com/" };
  }
  if (
    /^itf$/i.test(level?.trim() ?? "") ||
    /\bitf\b/.test(text) ||
    /\b(w15|w25|w35|w50|w75|w100)\b/.test(text)
  ) {
    return { name: "ITF", url: "https://www.itftennis.com/" };
  }
  return { name: "WTA", url: "https://www.wtatennis.com/" };
}

export function isValidEventStartDate(value: string | null | undefined) {
  return Boolean(value && (/^\d{4}-\d{2}-\d{2}$/.test(value) || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)));
}

export function sportsEventJsonLd(input: SportsEventInput) {
  const startDate = isoEventDate(input.startDate);
  const place = resolveEventPlace({
    venue: input.locationName,
    city: input.locality,
    country: input.country,
    tournament: input.name,
  });
  if (!isValidEventStartDate(startDate) || !place || !input.description.trim()) return null;

  const organizer = {
    "@type": "Organization",
    name: input.organizerName?.trim() || "WTA",
    ...(input.organizerUrl ? { url: input.organizerUrl } : { url: "https://www.wtatennis.com/" }),
  };

  return {
    "@type": "SportsEvent",
    name: input.name,
    description: input.description,
    sport: "Tennis",
    url: input.url,
    startDate,
    ...(isoEventDate(input.endDate) ? { endDate: isoEventDate(input.endDate) } : {}),
    eventStatus: input.completed
      ? "https://schema.org/EventCompleted"
      : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: place.name,
      address: {
        "@type": "PostalAddress",
        addressLocality: place.locality,
        addressCountry: place.country,
      },
    },
    competitor: [
      { "@id": absoluteUrl("/about#alexandra-eala") },
      ...(input.opponent && input.opponent !== "TBA" && !/^qualifiers?$/i.test(input.opponent)
        ? [{ "@type": "Person", name: input.opponent }]
        : []),
    ],
    organizer,
  };
}

export function isValidSportsEvent(node: Record<string, unknown> | null | undefined) {
  if (!node || node["@type"] !== "SportsEvent") return false;
  const location = node.location as { address?: { addressLocality?: string; addressCountry?: string }; name?: string } | undefined;
  const organizer = node.organizer as { "@type"?: string; name?: string } | undefined;
  return Boolean(
    isValidEventStartDate(typeof node.startDate === "string" ? node.startDate : null) &&
      location?.name &&
      location.address?.addressLocality &&
      location.address?.addressCountry &&
      organizer?.["@type"] === "Organization" &&
      organizer.name &&
      typeof node.description === "string" &&
      node.description.trim() &&
      node.eventStatus &&
      node.eventAttendanceMode
  );
}
