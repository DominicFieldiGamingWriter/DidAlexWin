import assert from "node:assert/strict";
import test from "node:test";
import { footerNavLinks, NAV_LINKS } from "./site.ts";

test("keeps Season and About labels in the shared nav list", () => {
  assert.deepEqual(
    NAV_LINKS.map((link) => link.label),
    ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
});

test("omits the current page from the footer on every hub page", () => {
  const expected = {
    "/": ["Matches", "Season", "Schedule", "FAQ", "About", "Privacy"],
    "/matches": ["Home", "Season", "Schedule", "FAQ", "About", "Privacy"],
    "/stats": ["Home", "Matches", "Schedule", "FAQ", "About", "Privacy"],
    "/schedule": ["Home", "Matches", "Season", "FAQ", "About", "Privacy"],
    "/faq": ["Home", "Matches", "Season", "Schedule", "About", "Privacy"],
    "/about": ["Home", "Matches", "Season", "Schedule", "FAQ", "Privacy"],
    "/privacy": ["Home", "Matches", "Season", "Schedule", "FAQ", "About"],
  } as const;

  for (const [pathname, labels] of Object.entries(expected)) {
    assert.deepEqual(
      footerNavLinks(pathname).map((link) => link.label),
      [...labels]
    );
  }
});

test("includes Home on subpages and omits Matches on match detail pages", () => {
  assert.deepEqual(
    footerNavLinks("/matches/claire-liu").map((link) => link.label),
    ["Home", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
  assert.equal(footerNavLinks("/matches/claire-liu")[0]?.href, "/");
});

test("keeps the full footer list on pages without a matching nav item", () => {
  for (const pathname of ["/tournaments/asb-classic-2027", "/this-page-does-not-exist"]) {
    assert.deepEqual(
      footerNavLinks(pathname).map((link) => link.label),
      ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
    );
  }
});
