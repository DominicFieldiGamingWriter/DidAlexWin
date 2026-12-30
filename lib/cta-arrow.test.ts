import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CTA_ARROW, hasTrailingCtaArrow } from "./cta-arrow.ts";

test("detects a trailing CTA arrow so buttons are not doubled up", () => {
  assert.equal(CTA_ARROW, "→");
  assert.equal(hasTrailingCtaArrow("Bet on Alex →"), true);
  assert.equal(hasTrailingCtaArrow("Click here to bet. →"), true);
  assert.equal(hasTrailingCtaArrow("FACEBOOK"), false);
  assert.equal(hasTrailingCtaArrow("Click here to bet."), false);
  assert.equal(hasTrailingCtaArrow("1.85"), false);
});

test("reuses the shared CTA arrow on share and bet/odds buttons only", () => {
  const share = readFileSync(new URL("../app/share-widget.tsx", import.meta.url), "utf8");
  const odds = readFileSync(new URL("../app/odds-widget.tsx", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../app/components/site-nav.tsx", import.meta.url), "utf8");
  const footer = readFileSync(new URL("../app/components/site-footer.tsx", import.meta.url), "utf8");
  const schedule = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
  const asb = readFileSync(new URL("../app/tournaments/asb-classic-2027/page.tsx", import.meta.url), "utf8");

  assert.match(share, /CtaArrow/);
  assert.match(share, /cta-with-arrow/);
  assert.match(odds, /CtaArrow/);
  assert.match(odds, /cta-with-arrow/);
  assert.equal(share.includes("FACEBOOK →"), false);
  assert.equal(odds.includes("Click here to bet. →"), false);
  assert.equal(nav.includes("CtaArrow"), false);
  assert.equal(footer.includes("CtaArrow"), false);
  assert.equal(schedule.includes("CtaArrow"), false);
  assert.equal(asb.includes("CtaArrow"), false);
});
