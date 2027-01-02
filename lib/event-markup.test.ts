import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidSportsEvent,
  matchEventDescription,
  matchEventFacts,
  resolveEventPlace,
  resolveMatchEventStart,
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
  assert.equal(place?.locality, "Melbourne");
  assert.equal(place?.country, "AU");
  assert.equal(isValidSportsEvent(event), true);
  assert.equal(event?.description, "Alexandra Eala v Jana Fett, Round of 128, Australian Open 2025 in Melbourne.");
});

test("builds valid Event markup for a recent dated match", () => {
  const startDate = resolveMatchEventStart({
    dateIso: "2026-11-08T07:48:47.867+00:00",
    sourceMatchId: "3697205628",
  });
  const place = resolveEventPlace({
    venue: "Hong Kong",
    city: "HONG KONG",
    country: null,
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
