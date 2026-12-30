import assert from "node:assert/strict";
import test from "node:test";
import { footerNavLinks, HEADER_NAV_LINKS, NAV_LINKS } from "./site.ts";

test("keeps Season and About labels in the shared nav list", () => {
  assert.deepEqual(
    NAV_LINKS.map((link) => link.label),
    ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
});

test("omits Home from the top nav list", () => {
  assert.deepEqual(
    HEADER_NAV_LINKS.map((link) => link.label),
    ["Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
});

test("always includes Home in the footer and omits the current subpage", () => {
  const expected = {
    "/": ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"],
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

test("includes Home and Matches on match detail pages", () => {
  assert.deepEqual(
    footerNavLinks("/matches/claire-liu").map((link) => link.label),
    ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
  assert.equal(footerNavLinks("/matches/claire-liu")[0]?.href, "/");
});

test("treats a trailing slash as the same footer page", () => {
  assert.deepEqual(
    footerNavLinks("/matches/").map((link) => link.label),
    ["Home", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
  assert.deepEqual(
    footerNavLinks("/matches/claire-liu/").map((link) => link.label),
    ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
  );
});

test("keeps the full footer list on pages without a matching nav item", () => {
  for (const pathname of ["/tournaments/asb-classic-2027", "/this-page-does-not-exist"]) {
    assert.deepEqual(
      footerNavLinks(pathname).map((link) => link.label),
      ["Home", "Matches", "Season", "Schedule", "FAQ", "About", "Privacy"]
    );
  }
});
