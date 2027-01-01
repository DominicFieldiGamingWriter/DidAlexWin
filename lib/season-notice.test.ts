import assert from "node:assert/strict";
import test from "node:test";
import {
  ASB_CLASSIC_2027_OPENER_FALLBACK_ISO,
  openerHasStarted,
  seasonNoticeParagraphs,
} from "./season-notice.ts";

const kickoff = Date.parse(ASB_CLASSIC_2027_OPENER_FALLBACK_ISO);

test("keeps the upcoming opener notice before kick-off", () => {
  assert.deepEqual(
    seasonNoticeParagraphs({
      now: kickoff - 1,
      scheduledAt: ASB_CLASSIC_2027_OPENER_FALLBACK_ISO,
    }),
    [
      "Alex Eala opens the 2027 season at the ASB Classic in Auckland.",
      "Her first match is on Tue 5 Jan.",
    ]
  );
});

test("switches to the opened-season notice at kick-off", () => {
  assert.equal(openerHasStarted({ now: kickoff, scheduledAt: ASB_CLASSIC_2027_OPENER_FALLBACK_ISO }), true);
  assert.deepEqual(
    seasonNoticeParagraphs({
      now: kickoff,
      scheduledAt: ASB_CLASSIC_2027_OPENER_FALLBACK_ISO,
    }),
    ["Alex Eala opened her 2027 season at the ASB Classic in Auckland on Tue 5 Jan."]
  );
});

test("switches from archive status even if the clock is still before kick-off", () => {
  assert.deepEqual(
    seasonNoticeParagraphs({
      now: kickoff - 60_000,
      scheduledAt: ASB_CLASSIC_2027_OPENER_FALLBACK_ISO,
      openerArchived: true,
    }),
    ["Alex Eala opened her 2027 season at the ASB Classic in Auckland on Tue 5 Jan."]
  );
});

test("hands over to the latest-result notice after the ASB Classic window", () => {
  assert.deepEqual(
    seasonNoticeParagraphs({
      now: Date.parse("2027-01-11T00:00:00.000Z"),
      scheduledAt: ASB_CLASSIC_2027_OPENER_FALLBACK_ISO,
      openerArchived: true,
    }),
    [
      "Alex Eala's latest result is shown below.",
      "The next match appears below when it is scheduled.",
    ]
  );
});
