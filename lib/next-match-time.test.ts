import assert from "node:assert/strict";
import test from "node:test";
import { ASB_CLASSIC_2027_FALLBACK } from "./asb-classic-2027.ts";
import {
  applyAsbClassicDrawToFixture,
  applyAsbClassicDrawToNextMatch,
  applyAsbClassicOpeningTimeToFixture,
  applyAsbClassicOpeningTimeToNextMatch,
  formatNextMatchDate,
  formatNextMatchPhilippinesTime,
  formatNextMatchUtcTime,
} from "./next-match-time.ts";

const OPENING_ISO = ASB_CLASSIC_2027_FALLBACK.openingMatchTimeIso;

const tbaNextMatch = {
  tournament: "ASB Classic - Auckland, NZL",
  round: "TBA",
  opponent: "TBA",
  date: "4 Jan – 10 Jan 2027",
  timeKnown: false,
  matchStartIso: null,
  matchTime: null,
  matchTimePhilippines: null,
};

test("formats the confirmed ASB Classic opener in the homepage card style", () => {
  assert.equal(formatNextMatchDate(OPENING_ISO), "Tue 5 Jan 2027");
  assert.equal(formatNextMatchPhilippinesTime(OPENING_ISO), "12:30pm PHT");
  assert.equal(formatNextMatchUtcTime(OPENING_ISO), "04:30 UTC");
});

test("fills homepage date and times from the ASB override until live data has a clock time", () => {
  const nextMatch = applyAsbClassicOpeningTimeToNextMatch(tbaNextMatch, OPENING_ISO);

  assert.equal(nextMatch?.date, "Tue 5 Jan 2027");
  assert.equal(nextMatch?.round, "TBA");
  assert.equal(nextMatch?.opponent, "TBA");
  assert.equal(nextMatch?.matchTimePhilippines, "12:30pm PHT");
  assert.equal(nextMatch?.matchTime, "04:30 UTC");
  assert.equal(nextMatch?.matchStartIso, OPENING_ISO);
  assert.equal(nextMatch?.timeKnown, true);
});

test("lets a live ASB Classic clock time replace the manual override", () => {
  const liveIso = "2027-01-05T06:00:00.000Z";
  const nextMatch = applyAsbClassicOpeningTimeToNextMatch(
    {
      ...tbaNextMatch,
      date: "Tue 5 Jan 2027",
      timeKnown: true,
      matchStartIso: liveIso,
      matchTime: "06:00 UTC",
      matchTimePhilippines: "2pm PHT",
    },
    OPENING_ISO
  );

  assert.equal(nextMatch?.matchStartIso, liveIso);
  assert.equal(nextMatch?.matchTime, "06:00 UTC");
  assert.equal(nextMatch?.matchTimePhilippines, "2pm PHT");
});

test("leaves a non-ASB next match unchanged", () => {
  const nextMatch = applyAsbClassicOpeningTimeToNextMatch(
    {
      ...tbaNextMatch,
      tournament: "Australian Open",
    },
    OPENING_ISO
  );

  assert.equal(nextMatch?.date, "4 Jan – 10 Jan 2027");
  assert.equal(nextMatch?.matchTime, null);
  assert.equal(nextMatch?.matchTimePhilippines, null);
});

test("fills the schedule card date from the ASB override until live data has a clock time", () => {
  const fixture = applyAsbClassicOpeningTimeToFixture(
    {
      tournament: "ASB Classic",
      round: "TBA",
      dateLabel: "4 Jan – 10 Jan 2027",
      matchStartIso: null,
    },
    OPENING_ISO
  );

  assert.equal(fixture.dateLabel, "Tue 5 Jan 2027");
  assert.equal(fixture.round, "TBA");
  assert.equal(fixture.matchStartIso, OPENING_ISO);
});

test("does not apply the opener time to a later ASB round", () => {
  const nextMatch = applyAsbClassicOpeningTimeToNextMatch(
    {
      ...tbaNextMatch,
      round: "R16",
      date: "4 Jan – 10 Jan 2027",
    },
    OPENING_ISO
  );

  assert.equal(nextMatch?.matchStartIso, null);
  assert.equal(nextMatch?.matchTime, null);
  assert.equal(nextMatch?.date, "4 Jan – 10 Jan 2027");
});

test("shows Qualifier and the first round after the ASB draw is published", () => {
  const nextMatch = applyAsbClassicDrawToNextMatch(tbaNextMatch, {
    opponentName: null,
    opponentQualifier: true,
    drawPublished: true,
  });
  const fixture = applyAsbClassicDrawToFixture(
    {
      tournament: "ASB Classic",
      round: "TBA",
      opponent: "TBA",
      dateLabel: "Tue 5 Jan 2027",
      matchStartIso: OPENING_ISO,
      summary: "",
    },
    {
      opponentName: null,
      opponentQualifier: true,
      drawPublished: true,
    }
  );

  assert.equal(nextMatch?.opponent, "Qualifier");
  assert.equal(nextMatch?.round, "R32");
  assert.equal(fixture.opponent, "Qualifier");
  assert.equal(fixture.round, "Round of 32");
  assert.match(fixture.summary ?? "", /against a qualifier/);
  assert.match(fixture.summary ?? "", /once qualifying ends/);
});

test("replaces the Qualifier card with a named opponent", () => {
  const nextMatch = applyAsbClassicDrawToNextMatch(
    { ...tbaNextMatch, opponent: "Qualifier", round: "R32" },
    {
      opponentName: "Donna Vekic",
      opponentQualifier: false,
      drawPublished: true,
    }
  );

  assert.equal(nextMatch?.opponent, "Donna Vekic");
  assert.equal(nextMatch?.round, "R32");
});

test("lets a live schedule clock time replace the manual override", () => {
  const liveIso = "2027-01-05T06:00:00.000Z";
  const fixture = applyAsbClassicOpeningTimeToFixture(
    {
      tournament: "ASB Classic",
      round: "R32",
      dateLabel: "Tue 5 Jan 2027",
      matchStartIso: liveIso,
    },
    OPENING_ISO
  );

  assert.equal(fixture.matchStartIso, liveIso);
  assert.equal(fixture.dateLabel, "Tue 5 Jan 2027");
  assert.equal(fixture.round, "R32");
});
