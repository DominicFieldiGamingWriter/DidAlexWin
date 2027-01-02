import assert from "node:assert/strict";
import test from "node:test";
import {
  ASB_CLASSIC_2027_FAQS,
  ASB_CLASSIC_2027_FALLBACK,
  asbClassic2027JsonLd,
  asbClassic2027Override,
  isAsbClassic2027Match,
  isKnownOpponent,
  isQualifierOpponent,
  opponentFromDrawSlot,
  resolveAsbClassic2027Guide,
} from "./asb-classic-2027.ts";

const PRE_DRAW_NOW = Date.parse("2027-01-01T12:00:00.000Z");
const POST_DRAW_NOW = Date.parse("2027-01-02T04:40:00.000Z");

test("treats TBA and unknown draw placeholders as unknown opponents", () => {
  assert.equal(isKnownOpponent("TBA"), false);
  assert.equal(isKnownOpponent("TBA (draw on Saturday, 2 Jan 2027)"), false);
  assert.equal(isKnownOpponent("Winner of A / B"), false);
  assert.equal(isKnownOpponent("Qualifier"), false);
  assert.equal(isQualifierOpponent("Qualifier"), true);
  assert.equal(isKnownOpponent("Donna Vekic"), true);
});

test("treats a Qualifier slot with no player id as a post-draw opponent", () => {
  assert.equal(opponentFromDrawSlot("Qualifier", null), "Qualifier");
  assert.equal(opponentFromDrawSlot("Qualifier", 0), "Qualifier");
  assert.equal(opponentFromDrawSlot("", null), "");
  assert.equal(opponentFromDrawSlot("Donna Vekic", 123), "Donna Vekic");
});

test("identifies 2027 Auckland archive rows even when tournament_id is missing", () => {
  assert.equal(
    isAsbClassic2027Match({
      tournament_id: null,
      tournament_name: "ASB Classic - Auckland, NZL",
      season_year: 2027,
    }),
    true
  );
  assert.equal(
    isAsbClassic2027Match({
      tournament_id: 1049,
      tournament_name: "AUCKLAND",
      season_year: 2026,
    }),
    false
  );
});

test("uses organiser fallbacks until the draw or a manual override is available", () => {
  const guide = resolveAsbClassic2027Guide({
    now: PRE_DRAW_NOW,
    liveMatches: [
      {
        opponent: null,
        round: "TBA",
        startIso: null,
        dateIso: null,
        completed: false,
        won: null,
        score: null,
        sourceMatchId: null,
      },
    ],
  });

  assert.equal(guide.opponentLabel, ASB_CLASSIC_2027_FALLBACK.opponentLabel);
  assert.equal(guide.openingMatchTimeLabel, ASB_CLASSIC_2027_FALLBACK.openingMatchTimeLabel);
  assert.equal(guide.drawSentence, "The draw is on Saturday, 2 January 2027.");
  assert.equal(guide.feedHasOpenerWithoutTime, true);
  assert.equal(guide.results.length, 0);
  assert.equal(guide.lastModified, "2026-12-30");
});

test("lets a manual opponent override beat the live feed", () => {
  const guide = resolveAsbClassic2027Guide({
    override: { ...asbClassic2027Override, opponentOverride: "Iva Jovic" },
    liveMatches: [
      {
        opponent: "Elina Svitolina",
        round: "R32",
        startIso: "2027-01-05T12:30:00+08:00",
        dateIso: "2027-01-05T12:30:00+08:00",
        completed: false,
        won: null,
        score: null,
        sourceMatchId: "LS001",
      },
    ],
  });

  assert.equal(guide.opponentName, "Iva Jovic");
  assert.equal(guide.drawSentence, "The draw was published on Saturday, 2 January 2027.");
});

test("treats Qualifier as a published draw and keeps the opening time", () => {
  const guide = resolveAsbClassic2027Guide({
    now: POST_DRAW_NOW,
    liveMatches: [
      {
        opponent: "Qualifier",
        round: "R32",
        startIso: "2027-01-05T04:30:00.000Z",
        dateIso: "2027-01-05T04:30:00.000Z",
        completed: false,
        won: null,
        score: null,
        sourceMatchId: "LS027",
      },
    ],
  });

  assert.equal(guide.opponentKnown, false);
  assert.equal(guide.opponentQualifier, true);
  assert.equal(guide.drawPublished, true);
  assert.equal(guide.opponentLabel, ASB_CLASSIC_2027_FALLBACK.qualifierOpponentLabel);
  assert.equal(guide.drawSentence, "The draw was published on Saturday, 2 January 2027.");
  assert.equal(guide.openingMatchTimeIso, "2027-01-05T04:30:00.000Z");
});

test("replaces Qualifier with a named player once the WTA feed has the opponent", () => {
  const guide = resolveAsbClassic2027Guide({
    now: POST_DRAW_NOW,
    liveMatches: [
      {
        opponent: "Donna Vekic",
        round: "R32",
        startIso: "2027-01-05T04:30:00.000Z",
        dateIso: "2027-01-05T04:30:00.000Z",
        completed: false,
        won: null,
        score: null,
        sourceMatchId: "LS027",
      },
    ],
  });

  assert.equal(guide.opponentKnown, true);
  assert.equal(guide.opponentQualifier, false);
  assert.equal(guide.opponentName, "Donna Vekic");
  assert.equal(guide.opponentLabel, "Donna Vekic");
  assert.equal(guide.drawSentence, "The draw was published on Saturday, 2 January 2027.");
});

test("updates opponent, draw tense, JSON-LD and results from the live feed", () => {
  const guide = resolveAsbClassic2027Guide({
    liveMatches: [
      {
        opponent: "Donna Vekic",
        round: "R32",
        startIso: "2027-01-05T04:30:00.000Z",
        dateIso: "2027-01-05T04:30:00.000Z",
        completed: true,
        won: true,
        score: "6-4, 6-3",
        sourceMatchId: "LS027",
      },
    ],
    pages: [
      {
        slug: "2027-01-05-asb-classic-round-of-32-donna-vekic-ls027",
        sourceMatchId: "LS027",
        tournament: "ASB Classic",
        opponent: "Donna Vekic",
        seasonYear: 2027,
      },
    ],
  });

  assert.equal(guide.opponentName, "Donna Vekic");
  assert.equal(guide.opponentSlug, "2027-01-05-asb-classic-round-of-32-donna-vekic-ls027");
  assert.equal(guide.drawSentence, "The draw was published on Saturday, 2 January 2027.");
  assert.equal(guide.results.length, 1);
  assert.equal(guide.results[0]?.round, "Round of 32");
  assert.equal(guide.lastModified, "2027-01-05T04:30:00.000Z");

  const jsonLd = asbClassic2027JsonLd(guide);
  const opening = jsonLd["@graph"].find(
    (node) => "name" in node && node.name === "Alexandra Eala vs Donna Vekic – 2027 ASB Classic"
  ) as { name: string; competitor: Array<{ name?: string }> };
  assert.equal(opening.name, "Alexandra Eala vs Donna Vekic – 2027 ASB Classic");
  assert.equal(opening.competitor.some((person) => person.name === "Donna Vekic"), true);
});

test("never puts a TBA opponent into opening-match JSON-LD", () => {
  const guide = resolveAsbClassic2027Guide({ liveMatches: [], now: PRE_DRAW_NOW });
  const jsonLd = asbClassic2027JsonLd(guide);
  const opening = jsonLd["@graph"].find(
    (node) => "name" in node && node.name === "Alexandra Eala – 2027 ASB Classic opening singles match"
  ) as {
    name: string;
    description: string;
    competitor: Array<{ name?: string }>;
    startDate: string;
    location: { address: { addressLocality: string } };
    organizer: { name: string };
  };
  assert.equal(opening.name, "Alexandra Eala – 2027 ASB Classic opening singles match");
  assert.equal(opening.startDate, "2027-01-05T12:30:00+08:00");
  assert.equal(opening.description, "Alexandra Eala v Qualifier, Round of 32, ASB Classic 2027 in Auckland.");
  assert.equal(opening.location.address.addressLocality, "Auckland");
  assert.equal(opening.organizer.name, "WTA");
  assert.equal(opening.competitor.length, 1);
  assert.equal(
    JSON.stringify(jsonLd).includes("TBA"),
    false
  );
});

test("keeps FAQ copy identical for the page and FAQPage schema", () => {
  const guide = resolveAsbClassic2027Guide({ liveMatches: [], now: POST_DRAW_NOW });
  const jsonLd = asbClassic2027JsonLd(guide);
  const faq = jsonLd["@graph"].find((node) => node["@type"] === "FAQPage") as {
    mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
  };
  assert.equal(faq.mainEntity.length, ASB_CLASSIC_2027_FAQS.length);
  for (const [index, item] of ASB_CLASSIC_2027_FAQS.entries()) {
    assert.equal(faq.mainEntity[index]?.name, item.question);
    assert.equal(faq.mainEntity[index]?.acceptedAnswer.text, item.answer);
  }
});
