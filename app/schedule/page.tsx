import type { Metadata } from "next";
import Link from "next/link";
import CtaArrow from "../components/cta-arrow";
import JsonLd from "../components/json-ld";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import { getAsbClassic2027Guide } from "../../lib/asb-classic-2027-feed";
import { getUpcomingFixtures } from "../../lib/matches";
import {
  applyAsbClassicDrawToFixture,
  applyAsbClassicOpeningTimeToFixture,
} from "../../lib/next-match-time";
import { eventOrganizer, matchEventDescription, sportsEventJsonLd } from "../../lib/event-markup";
import { graphJsonLd, pageMetadata, personJsonLd } from "../../lib/seo";
import { absoluteUrl } from "../../lib/site";

export const revalidate = 43200;

export async function generateMetadata(): Promise<Metadata> {
  const upcoming = await getUpcomingFixtures();
  const next = upcoming[0];
  return pageMetadata({
    title: "Alex Eala Schedule (PH Time) | Did Alex Win?",
    description: next
      ? next.summary
      : "See Alexandra Eala's upcoming tennis schedule, tournament dates and next opponent when the draw is published.",
    path: "/schedule",
    absoluteTitle: true,
  });
}

export default async function SchedulePage() {
  const [upcoming, asbClassic] = await Promise.all([
    getUpcomingFixtures(),
    getAsbClassic2027Guide(),
  ]);
  const fixtures = upcoming.map((fixture) =>
    applyAsbClassicDrawToFixture(
      applyAsbClassicOpeningTimeToFixture(fixture, asbClassic.openingMatchTimeIso),
      asbClassic
    )
  );
  const next = fixtures[0] ?? null;
  const asbClassicListed = fixtures.some((fixture) => fixture.tournament === "ASB Classic");
  const nextEvent = next
    ? sportsEventJsonLd({
        name: `${next.tournament}${next.startDate?.match(/\b(20\d{2})\b/) ? ` ${next.startDate.match(/\b(20\d{2})\b/)?.[1]}` : ""}`,
        description: matchEventDescription({
          opponent: next.opponent,
          round: next.round,
          tournament: next.tournament,
          year: next.startDate?.match(/\b(20\d{2})\b/)?.[1]
            ? Number(next.startDate.match(/\b(20\d{2})\b/)?.[1])
            : null,
          locality: next.venue,
        }),
        startDate: next.matchStartIso ?? next.startDate,
        endDate: next.endDate,
        locationName: next.venue ?? "Auckland",
        locality: next.tournament === "ASB Classic" ? "Auckland" : next.venue,
        country: next.tournament === "ASB Classic" ? "NZ" : null,
        opponent: next.opponent,
        completed: false,
        url: absoluteUrl("/schedule"),
        organizerName: eventOrganizer(next.tournament).name,
        organizerUrl: eventOrganizer(next.tournament).url,
      })
    : null;

  return (
    <PageShell>
      {nextEvent && (
        <JsonLd
          data={graphJsonLd([
            personJsonLd(),
            nextEvent,
          ])}
        />
      )}
      <p className="eyebrow">UPCOMING SCHEDULE</p>
      <h1 className="inner-title">Who does Alex Eala play next?</h1>
      <p className="inner-lead">
        {next
          ? next.summary
          : "Alexandra Eala's next opponent has not been published yet. This page will update when the next tournament or draw is confirmed."}
      </p>

      {fixtures.map((fixture) => (
        <div key={`${fixture.tournament}-${fixture.dateLabel}`}>
          {fixture.tournament === "ASB Classic" && (
            <aside className="guide-callout" aria-label="Alex's Auckland opener">
              <p>
                <strong>Alex&apos;s Auckland opener:</strong> {asbClassic.openingMatchScheduleTime}.
              </p>
              <Link className="action-cta" href="/tournaments/asb-classic-2027">
                See the Alex Eala ASB Classic 2027 guide and where to watch in the Philippines
                <CtaArrow />
              </Link>
            </aside>
          )}
          <section className="upcoming-card">
            <div className="upcoming-main">
              <div className="upcoming-title">{fixture.opponent}</div>
              <div className="upcoming-event">{fixture.tournament}</div>
              <div className="upcoming-meta">
                <div><span>DATE</span><strong>{fixture.dateLabel}</strong></div>
                <div><span>ROUND</span><strong>{fixture.round}</strong></div>
                <div><span>SURFACE</span><strong>{fixture.surface ?? "—"}</strong></div>
                <div><span>VENUE</span><strong>{fixture.venue ?? "—"}</strong></div>
              </div>
            </div>
          </section>
        </div>
      ))}

      {!asbClassicListed && (
        <aside className="guide-callout" aria-label="Alex's Auckland opener">
          <p>
            <strong>Alex&apos;s Auckland opener:</strong> {asbClassic.openingMatchScheduleTime}.
          </p>
          <Link className="action-cta" href="/tournaments/asb-classic-2027">
            See the Alex Eala ASB Classic 2027 guide and where to watch in the Philippines
            <CtaArrow />
          </Link>
        </aside>
      )}

      {next?.tournament === "ASB Classic" && (
        <p className="inner-lead schedule-note">
          {asbClassic.opponentKnown && asbClassic.opponentName
            ? `The ASB Classic in Auckland runs from 4 to 10 January 2027. The draw was published on 2 January. Alex Eala plays ${asbClassic.opponentName} in the first round.`
            : asbClassic.opponentQualifier || asbClassic.drawPublished
              ? "The ASB Classic in Auckland runs from 4 to 10 January 2027. The draw was published on 2 January. Alex Eala plays a qualifier in the first round. The opponent's name will be added once qualifying ends."
              : "The ASB Classic in Auckland runs from 4 to 10 January 2027. Alex Eala's first-round opponent will be listed here after the draw is published."}
        </p>
      )}
      <SiteFooter />
    </PageShell>
  );
}
