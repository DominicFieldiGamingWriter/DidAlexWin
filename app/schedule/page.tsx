import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "../components/json-ld";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import { getUpcomingFixtures } from "../../lib/matches";
import { graphJsonLd, pageMetadata, personJsonLd, sportsEventJsonLd } from "../../lib/seo";
import { absoluteUrl } from "../../lib/site";

export const revalidate = 43200;

export async function generateMetadata(): Promise<Metadata> {
  const upcoming = await getUpcomingFixtures();
  const next = upcoming[0];
  return pageMetadata({
    title: next
      ? `Alex Eala Schedule: ${next.tournament}`
      : "Alex Eala Upcoming Schedule",
    description: next
      ? next.summary
      : "See Alexandra Eala's upcoming tennis schedule, tournament dates and next opponent when the draw is published.",
    path: "/schedule",
  });
}

export default async function SchedulePage() {
  const upcoming = await getUpcomingFixtures();
  const next = upcoming[0] ?? null;

  return (
    <PageShell>
      {next && (
        <JsonLd
          data={graphJsonLd([
            personJsonLd(),
            sportsEventJsonLd({
              name: `${next.tournament}${next.startDate ? ` ${next.startDate.slice(0, 4)}` : ""}`,
              description: next.summary,
              startDate: next.startDate,
              endDate: next.endDate,
              location: next.venue ?? "Auckland, New Zealand",
              opponent: next.opponent,
              completed: false,
              url: absoluteUrl("/schedule"),
            }),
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

      {upcoming.map((fixture) => (
        <section className="upcoming-card" key={`${fixture.tournament}-${fixture.dateLabel}`}>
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
      ))}

      {next?.tournament === "ASB Classic" && (
        <p className="inner-lead schedule-note">
          The ASB Classic in Auckland runs from 4 to 10 January 2027. Alex Eala&apos;s first-round opponent will be listed here after the draw is published.
        </p>
      )}
      <p className="inner-nav-links">
        <Link href="/">Latest result</Link>
        <Link href="/matches">Match results</Link>
      </p>
      <SiteFooter />
    </PageShell>
  );
}
