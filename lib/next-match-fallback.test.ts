import assert from "node:assert/strict";
import test from "node:test";
import {
  ASB_CLASSIC_2027_OPENING_ISO,
  canonicalFixtureFromNextMatch,
  isCurrentNextMatchRow,
} from "./next-match-fallback.ts";

const asbPlaceholder = {
  tournament: "ASB Classic - Auckland, NZL",
  round_name: "TBA",
  opponent: "TBA",
  match_date: null,
  match_start: null,
  surface: "Hard",
  venue: null,
  tournament_start: "2027-01-04 00:00:00+00",
  tournament_end: "2027-01-10 00:00:00+00",
  updated_at: "2026-12-31T17:00:52.439Z",
};

test("builds a current ASB Classic 2027 opener from the retained next-match row", () => {
  const fixture = canonicalFixtureFromNextMatch(asbPlaceholder);

  assert.equal(isCurrentNextMatchRow(asbPlaceholder, Date.parse("2027-01-01T17:00:00Z")), true);
  assert.equal(fixture?.canonical_role, "next_fixture");
  assert.equal(fixture?.tournament_name, "ASB Classic - Auckland, NZL");
  assert.equal(fixture?.round_name, "TBA");
  assert.equal(fixture?.opponent_name, "TBA");
  assert.equal(fixture?.scheduled_at, ASB_CLASSIC_2027_OPENING_ISO);
  assert.equal(fixture?.match_date, "2027-01-05");
  assert.equal(fixture?.venue, "Auckland");
  assert.equal(fixture?.surface, "Hard");
  assert.equal(fixture?.tournament_level, "WTA 250");
  assert.equal(fixture?.state, "scheduled");
});

test("keeps a live next-match clock time instead of the ASB opener seed", () => {
  const fixture = canonicalFixtureFromNextMatch({
    ...asbPlaceholder,
    match_date: "2027-01-05",
    match_start: "2027-01-05T06:00:00.000Z",
    venue: "Auckland",
  });

  assert.equal(fixture?.scheduled_at, "2027-01-05T06:00:00.000Z");
});

test("ignores an expired retained next-match row", () => {
  const fixture = canonicalFixtureFromNextMatch({
    ...asbPlaceholder,
    tournament_start: "2026-11-01 00:00:00+00",
    tournament_end: "2026-11-08 00:00:00+00",
  });

  assert.equal(fixture, null);
});
