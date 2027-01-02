import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  eventOrganizer,
  isValidSportsEvent,
  matchEventDescription,
  matchEventFacts,
  resolveEventPlace,
  resolveMatchEventStart,
  resolveMatchTournamentLevel,
  sportsEventJsonLd,
} from "./event-markup.ts";

test("builds valid Event markup for an old match that only had a season year on the page", () => {
  const facts = matchEventFacts("3782136413");
  const startDate = resolveMatchEventStart({
    dateIso: null,
    tournamentStart: null,
    sourceMatchId: "3782136413",
  });
  const place = resolveEventPlace({
    venue: "Melbourne",
    city: facts?.city,
    country: facts?.country,
    tournament: "AUSTRALIAN OPEN",
  });
  const event = sportsEventJsonLd({
    name: "Alexandra Eala vs Jana Fett, Australian Open Round of 128",
    description: matchEventDescription({
      opponent: "Jana Fett",
      round: "Round of 128",
      tournament: "Australian Open",
      year: 2025,
      locality: place?.locality,
    }),
    startDate,
    locationName: place?.name,
    locality: place?.locality,
    country: place?.country,
    opponent: "Jana Fett",
    completed: true,
    url: "https://didalexwin.com/matches/2025-australian-open-round-of-128-jana-fett-3782136413",
  });

  assert.equal(startDate, "2025-01-12");
  assert.equal(place?.name, "Melbourne Park");
  assert.equal(place?.locality, "Melbourne");
  assert.equal(place?.country, "AU");
  assert.equal(isValidSportsEvent(event), true);
  assert.equal(event?.description, "Alexandra Eala v Jana Fett, Round of 128, Australian Open 2025 in Melbourne.");
  assert.equal(eventOrganizer("Australian Open", facts?.level).name, "Tennis Australia");
});

test("builds valid Event markup for a recent dated match", () => {
  const startDate = resolveMatchEventStart({
    dateIso: "2026-11-08T07:48:47.867+00:00",
    sourceMatchId: "3697205628",
  });
  const place = resolveEventPlace({
    venue: "Hong Kong",
    city: "HONG KONG",
    country: "CHINA",
    tournament: "Prudential Hong Kong Tennis Open - Hong Kong, China",
  });
  const event = sportsEventJsonLd({
    name: "Alexandra Eala vs Claire Liu, Hong Kong Open Final",
    description: matchEventDescription({
      opponent: "Claire Liu",
      round: "Final",
      tournament: "Hong Kong Open",
      year: 2026,
      locality: place?.locality,
    }),
    startDate,
    locationName: place?.name,
    locality: place?.locality,
    country: place?.country,
    opponent: "Claire Liu",
    completed: true,
    url: "https://didalexwin.com/matches/hong-kong",
  });

  assert.match(startDate ?? "", /^2026-11-08T07:48:47/);
  assert.equal(place?.country, "HK");
  assert.equal(isValidSportsEvent(event), true);
});

test("maps ITF, Grand Slam and Billie Jean King Cup organisers from stored levels", () => {
  assert.deepEqual(eventOrganizer("Monastir 9", resolveMatchTournamentLevel("1613072593", null)), {
    name: "ITF",
    url: "https://www.itftennis.com/",
  });
  assert.deepEqual(eventOrganizer("Manacor 2", resolveMatchTournamentLevel("3896940858", null)), {
    name: "ITF",
    url: "https://www.itftennis.com/",
  });
  assert.deepEqual(eventOrganizer("Hamburg", resolveMatchTournamentLevel("3967004805", null)), {
    name: "ITF",
    url: "https://www.itftennis.com/",
  });
  assert.equal(eventOrganizer("Roland Garros", "Grand Slam").name, "FFT");
  assert.equal(eventOrganizer("Wimbledon", "Grand Slam").name, "AELTC");
  assert.equal(eventOrganizer("US Open", "Grand Slam").name, "USTA");
  assert.deepEqual(eventOrganizer("Billie Jean King Cup", null), {
    name: "ITF",
    url: "https://www.itftennis.com/",
  });
  assert.equal(eventOrganizer("Eastbourne", "IS").name, "WTA");
  assert.equal(eventOrganizer("Hong Kong Open", "WTA 250").name, "WTA");
});

test("keeps Hong Kong on HK even when the stored country is China", () => {
  const facts = matchEventFacts("2369272966");
  const place = resolveEventPlace({
    venue: "Hong Kong",
    city: facts?.city,
    country: facts?.country,
    tournament: facts?.tournament,
  });
  assert.equal(facts?.country, "CHINA");
  assert.equal(place?.locality, "Hong Kong");
  assert.equal(place?.country, "HK");
});

test("counts organisers from stored match levels", () => {
  const facts = JSON.parse(readFileSync(join(process.cwd(), "lib/match-event-facts.json"), "utf8")) as Record<
    string,
    { tournament: string | null; level: string | null }
  >;
  const counts = new Map<string, number>();
  for (const row of Object.values(facts)) {
    const organizer = eventOrganizer(row.tournament, row.level).name;
    counts.set(organizer, (counts.get(organizer) ?? 0) + 1);
  }
  assert.equal(Object.keys(facts).length, 387);
  assert.equal(counts.get("ITF"), 196);
  assert.equal(counts.get("Tennis Australia"), 4);
  assert.equal(counts.get("FFT"), 5);
  assert.equal(counts.get("AELTC"), 8);
  assert.equal(counts.get("USTA"), 8);
  assert.equal(counts.get("Olympic Council of Asia"), 3);
  assert.equal(counts.get("WTA"), 163);
});

test("omits Event markup when startDate or location is still unknown", () => {
  assert.equal(
    sportsEventJsonLd({
      name: "Alexandra Eala vs Opponent",
      description: "Alexandra Eala v Opponent, Round of 32, Unknown Open.",
      startDate: null,
      locationName: "Melbourne",
      locality: "Melbourne",
      country: "AU",
      url: "https://didalexwin.com/matches/missing",
    }),
    null
  );
  assert.equal(
    sportsEventJsonLd({
      name: "Alexandra Eala vs Opponent",
      description: "Alexandra Eala v Opponent, Round of 32, Unknown Open.",
      startDate: "2025-01-12",
      locationName: null,
      locality: null,
      country: null,
      url: "https://didalexwin.com/matches/missing",
    }),
    null
  );
});
