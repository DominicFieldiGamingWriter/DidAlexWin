import assert from "node:assert/strict";
import test from "node:test";
import {
  isExcludedMatchSlug,
  isOfficialMatch,
} from "./official-matches.ts";

test("keeps official tour, Slam, and national-team matches", () => {
  const official = [
    { source: "wta", tournament_name: "Prudential Hong Kong Tennis Open - Hong Kong, China" },
    { source: "wta", tournament_name: "MIAMI" },
    { source: "wta", tournament_name: "CANBERRA 125" },
    { source: "wta", tournament_name: "VITORIA-GASTEIZ" },
    { source: "wta", tournament_name: "WIMBLEDON", tournament_level: "Grand Slam" },
    { source: "wta", tournament_name: "US OPEN" },
    { source: "wta", tournament_name: "Billie Jean King Cup" },
    { source: "wta", tournament_name: "Olympic Games" },
    { source: "wta", tournament_name: "United Cup" },
    { source: "wta", tournament_name: "ASB Classic - Auckland, NZL" },
    { source: "bornan", tournament_name: "Asian Games 2026" },
    { source: "wta", tournament_name: "SEA Games" },
    { source: "wta", tournament_name: "Southeast Asian Games" },
  ];

  for (const match of official) {
    assert.equal(isOfficialMatch(match), true, match.tournament_name);
  }
});

test("excludes true exhibitions only", () => {
  const excluded = [
    { source: "wta", tournament_name: "World Tennis League" },
    { source: "wta", tournament_name: "Six Kings Slam" },
    { source: "wta", tournament_name: "Ultimate Tennis Showdown" },
    { source: "wta", tournament_name: "UTS" },
    { source: "wta", tournament_name: "Hopman Cup" },
    { source: "wta", tournament_name: "Kooyong Classic" },
    { source: "wta", tournament_name: "Charity Exhibition" },
    { source: "wta", tournament_name: "Alex Eala Live: Game. Set. Celebrate" },
  ];

  for (const match of excluded) {
    assert.equal(isOfficialMatch(match), false, match.tournament_name);
  }
});

test("redirects exhibition URLs but keeps Asian Games match pages", () => {
  assert.equal(
    isExcludedMatchSlug("2026-10-01-asian-games-2026-semifinal-xiyu-wang-w-singles-sfnl-000100"),
    false
  );
  assert.equal(isExcludedMatchSlug("2026-12-08-exhibition-janice-tjen"), true);
  assert.equal(isExcludedMatchSlug("2027-world-tennis-league-alex-eala"), true);
  assert.equal(
    isExcludedMatchSlug("2026-11-08-prudential-hong-kong-tennis-open-final-claire-liu-3697205628"),
    false
  );
});
