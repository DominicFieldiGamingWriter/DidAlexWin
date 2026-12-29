import assert from "node:assert/strict";
import test from "node:test";
import { hubLastModified, latestIso, PRIVACY_LAST_MODIFIED } from "./sitemap.ts";

test("picks the latest real timestamp and ignores invalid values", () => {
  assert.equal(
    latestIso(["2026-11-08T07:48:47.867+00:00", "not-a-date", "2026-12-29T16:15:00.000Z", null]),
    "2026-12-29T16:15:00.000Z"
  );
});

test("uses match and data timestamps for hub pages instead of the current clock", () => {
  const input = {
    lastUpdated: "2026-12-29T16:15:00.000Z",
    latestMatchDate: "2026-11-08T07:48:47.867+00:00",
    latestMatchUpdated: "2026-11-08T08:00:00.000Z",
  };

  assert.equal(hubLastModified({ path: "/", ...input }), "2026-12-29T16:15:00.000Z");
  assert.equal(hubLastModified({ path: "/matches", ...input }), "2026-12-29T16:15:00.000Z");
  assert.equal(hubLastModified({ path: "/privacy", ...input }), PRIVACY_LAST_MODIFIED);
});
