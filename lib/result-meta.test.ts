import assert from "node:assert/strict";
import test from "node:test";
import {
  homepageResultDescription,
  latestMatchTimestamp,
  wasPlayedToday,
} from "./result-meta.ts";

test("treats a match as today only on the same Asia/Manila calendar day", () => {
  const playedAt = "2026-11-08T07:48:47.867+00:00";
  assert.equal(wasPlayedToday(playedAt, new Date("2026-11-08T12:00:00+08:00")), true);
  assert.equal(wasPlayedToday(playedAt, new Date("2026-12-29T19:00:00Z")), false);
});

test("homepage description uses today only for a same-day result", () => {
  const older = homepageResultDescription({
    answer: "NO",
    opponent: "Claire Liu",
    score: "3-6, 0-6",
    tournament: "Prudential Hong Kong Tennis Open",
    round: "Final",
    playedAt: "2026-11-08T07:48:47.867+00:00",
    now: new Date("2026-12-29T19:00:00Z"),
  });
  assert.match(older, /latest match result on 8 Nov 2026/);
  assert.doesNotMatch(older, /result today/);

  const today = homepageResultDescription({
    answer: "YES",
    opponent: "Claire Liu",
    score: "6-3, 6-0",
    tournament: "Prudential Hong Kong Tennis Open",
    round: "Final",
    playedAt: "2026-11-08T07:48:47.867+00:00",
    now: new Date("2026-11-08T20:00:00+08:00"),
  });
  assert.match(today, /Alex Eala result today/);
});

test("reads the latest match timestamp from dashboard fields", () => {
  assert.equal(
    latestMatchTimestamp({
      MatchTimeStamp: "2026-11-08T07:48:47.867+00:00",
      matchDate: "2026-11-08",
    }),
    "2026-11-08T07:48:47.867+00:00"
  );
});
