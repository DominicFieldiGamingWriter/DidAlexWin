import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CTA_ARROW, CTA_ARROW_SUFFIX, hasTrailingCtaArrow, withCtaArrow } from "./cta-arrow.ts";

test("appends a literal space and U+2192 without doubling an existing arrow", () => {
  assert.equal(CTA_ARROW, "→");
  assert.equal(CTA_ARROW_SUFFIX, " →");
  assert.equal(withCtaArrow("Click here to bet."), "Click here to bet. →");
  assert.equal(withCtaArrow("Bet on Alex"), "Bet on Alex →");
  assert.equal(withCtaArrow("Click here to bet. →"), "Click here to bet. →");
  assert.equal(withCtaArrow("See fixtures → →"), "See fixtures →");
  assert.equal(hasTrailingCtaArrow("FACEBOOK"), false);
  assert.equal(hasTrailingCtaArrow("1.85"), false);
});

test("keeps share buttons and odds chips free of CTA arrows", () => {
  const share = readFileSync(new URL("../app/share-widget.tsx", import.meta.url), "utf8");
  const odds = readFileSync(new URL("../app/odds-widget.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../app/components/site-nav.tsx", import.meta.url), "utf8");
  const footer = readFileSync(new URL("../app/components/site-footer.tsx", import.meta.url), "utf8");

  assert.equal(share.includes("CtaArrow"), false);
  assert.equal(share.includes("cta-with-arrow"), false);
  assert.equal(share.includes("FACEBOOK →"), false);
  assert.equal(share.includes("X (TWITTER) →"), false);
  assert.match(share, />\s*FACEBOOK\s*</);
  assert.match(share, />\s*X \(TWITTER\)\s*</);

  assert.equal(odds.includes("odds-price") && odds.includes("odds-price\">{odds.matchWinner.eala}<CtaArrow"), false);
  assert.equal(odds.includes("cta-with-arrow"), false);
  assert.match(odds, /<strong className="odds-price">\{odds\.matchWinner\.eala\}<\/strong>/);
  assert.match(odds, /<strong className="odds-price">\{odds\.matchWinner\.opponent\}<\/strong>/);
  assert.match(odds, /Click here to bet\.<CtaArrow \/>/);

  assert.equal(css.includes(".cta-arrow"), false);
  assert.equal(css.includes("translateX(2px)"), false);
  assert.equal(nav.includes("CtaArrow"), false);
  assert.equal(footer.includes("CtaArrow"), false);
});

test("renders the bet CTA arrow even when no odds are showing", () => {
  const odds = readFileSync(new URL("../app/odds-widget.tsx", import.meta.url), "utf8");
  const fixture = readFileSync(new URL("./fixtures/odds-card-no-odds.html", import.meta.url), "utf8");

  assert.match(odds, /export function OddsCard/);
  assert.match(odds, /return <OddsCard odds=\{odds\} \/>;/);
  assert.equal(odds.includes("if (!odds?.matchWinner && !odds?.spread) return null;"), false);
  assert.equal(odds.includes("if (!loaded) return null;"), false);
  assert.match(odds, /Click here to bet\.<CtaArrow \/>/);
  assert.match(odds, /Odds are not available yet/);

  assert.match(fixture, /Click here to bet\. →/);
  assert.equal(fixture.includes("odds-price"), false);
  assert.equal((fixture.match(/→/g) ?? []).length, 1);
});

test("adds the shared CTA arrow to fixtures and where-to-watch action buttons", () => {
  const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const schedule = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
  const asb = readFileSync(new URL("../app/tournaments/asb-classic-2027/page.tsx", import.meta.url), "utf8");
  const arrow = readFileSync(new URL("../app/components/cta-arrow.tsx", import.meta.url), "utf8");

  assert.match(arrow, /return <> →<\/>;/);
  assert.match(home, /Read the Alex Eala ASB Classic 2027 guide/);
  assert.match(home, /See Alex Eala&apos;s fixtures and where to watch/);
  assert.match(home, /<CtaArrow \/>/);
  assert.match(schedule, /where to watch in the Philippines/);
  assert.match(schedule, /<CtaArrow \/>/);
  assert.match(asb, /Alex Eala schedule page/);
  assert.match(asb, /<CtaArrow \/>/);
  assert.equal(home.includes("guide →"), false);
});
