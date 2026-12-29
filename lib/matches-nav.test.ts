import assert from "node:assert/strict";
import test from "node:test";
import { adjacentMatches, matchPageBySourceId, relatedMatches, type MatchNavItem } from "./match-nav.ts";

function match(partial: Partial<MatchNavItem> & Pick<MatchNavItem, "slug" | "sourceMatchId">): MatchNavItem {
  return {
    tournament: "Hong Kong Open",
    seasonYear: 2026,
    ...partial,
  };
}

const matches: MatchNavItem[] = [
  match({ slug: "final-liu", sourceMatchId: "1" }),
  match({ slug: "sf-sakkari", sourceMatchId: "2" }),
  match({ slug: "qf-ruzic", sourceMatchId: "3" }),
  match({
    slug: "tokyo-shnaider",
    sourceMatchId: "4",
    tournament: "Pan Pacific Open",
  }),
];

test("finds a match page by source id", () => {
  assert.equal(matchPageBySourceId(matches, "2")?.slug, "sf-sakkari");
  assert.equal(matchPageBySourceId(matches, 2)?.slug, "sf-sakkari");
  assert.equal(matchPageBySourceId(matches, "missing"), null);
});

test("returns older previous and newer next matches", () => {
  const middle = adjacentMatches(matches, "sf-sakkari");
  assert.equal(middle.previous?.slug, "qf-ruzic");
  assert.equal(middle.next?.slug, "final-liu");

  const latest = adjacentMatches(matches, "final-liu");
  assert.equal(latest.previous?.slug, "sf-sakkari");
  assert.equal(latest.next, null);
});

test("prefers related matches from the same tournament and season", () => {
  const related = relatedMatches(matches, matches[0]);
  assert.deepEqual(
    related.map((item) => item.slug),
    ["sf-sakkari", "qf-ruzic"]
  );
});

test("fills related matches from the same season when a tournament has fewer than two others", () => {
  const related = relatedMatches(matches, matches[3]);
  assert.equal(related.length, 3);
  assert.equal(related[0]?.slug, "final-liu");
});
