import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import JsonLd from "../../components/json-ld";
import PageShell from "../../components/page-shell";
import SiteFooter from "../../components/site-footer";
import {
  getIndexableMatches,
  shouldRedirectExcludedMatchSlug,
  type MatchPage as MatchPageData,
} from "../../../lib/matches";
import { adjacentMatches, relatedMatches } from "../../../lib/match-nav";
import {
  eventOrganizer,
  matchEventDescription,
  sportsEventJsonLd,
} from "../../../lib/event-markup";
import { breadcrumbJsonLd, graphJsonLd, pageMetadata, personJsonLd } from "../../../lib/seo";
import { absoluteUrl } from "../../../lib/site";

export const revalidate = 43200;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const matches = await getIndexableMatches();
  return matches.map((match) => ({ slug: match.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (await shouldRedirectExcludedMatchSlug(slug)) {
    permanentRedirect("/matches");
  }
  const matches = await getIndexableMatches();
  const match = matches.find((item) => item.slug === slug) ?? null;
  if (!match) {
    return { title: "Match not found", robots: { index: false, follow: false } };
  }
  const title = match.won
    ? `Alex Eala beat ${match.opponent} at the ${match.tournament}`
    : `Alex Eala lost to ${match.opponent} at the ${match.tournament}`;
  return pageMetadata({
    title,
    description: match.summary,
    path: `/matches/${match.slug}`,
    type: "article",
  });
}

function matchLinkLabel(match: MatchPageData) {
  return `${match.won ? "Beat" : "Lost to"} ${match.opponent}${match.scoreLabel ? ` ${match.scoreLabel}` : ""}`;
}

export default async function MatchPage({ params }: Props) {
  const { slug } = await params;
  if (await shouldRedirectExcludedMatchSlug(slug)) {
    permanentRedirect("/matches");
  }
  const matches = await getIndexableMatches();
  const match = matches.find((item) => item.slug === slug) ?? null;
  if (!match) notFound();

  const { previous, next } = adjacentMatches(matches, match.slug);
  const related = relatedMatches(matches, match);
  const relatedFromTournament = related.some(
    (item) => item.tournament === match.tournament && item.seasonYear === match.seasonYear
  );

  const organizer = eventOrganizer(match.tournament, match.tournamentLevel);
  const eventJsonLd = sportsEventJsonLd({
    name: `Alexandra Eala vs ${match.opponent}, ${match.tournament} ${match.round}`,
    description: matchEventDescription({
      opponent: match.opponent,
      round: match.round,
      tournament: match.tournament,
      year: match.seasonYear,
      locality: match.eventLocality,
    }),
    startDate: match.eventStartDate,
    locationName: match.eventLocationName,
    locality: match.eventLocality,
    country: match.eventCountry,
    opponent: match.opponent,
    completed: true,
    url: absoluteUrl(`/matches/${match.slug}`),
    organizerName: organizer.name,
    organizerUrl: organizer.url,
  });
  const jsonLd = graphJsonLd([
    personJsonLd(),
    ...(eventJsonLd ? [eventJsonLd] : []),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Matches", path: "/matches" },
      { name: `Alex Eala vs ${match.opponent}`, path: `/matches/${match.slug}` },
    ]),
  ]);

  return (
    <PageShell>
      <JsonLd data={jsonLd} />
      <p className="eyebrow">SINGLES RESULT</p>
      <h1 className="inner-title">
        {match.won ? "Alex Eala beat" : "Alex Eala lost to"} {match.opponent}
      </h1>
      <p className="inner-lead">{match.summary}</p>

      <section className="result-card">
        <div className="match-main">
          <div className="match-context">
            <div className="section-label">TOURNAMENT</div>
            <div className="match-title">{match.tournament}</div>
            <div className="match-summary">
              <span className={`match-outcome ${match.won ? "win" : "loss"}`}>
                {match.won ? "WIN" : "LOSS"}
              </span>
              <span className="match-played-date">{match.dateLabel}</span>
            </div>
          </div>
          <div className="match-details match-details-top">
            <div><span>ROUND</span><strong>{match.round}</strong></div>
            <div><span>SURFACE</span><strong>{match.surface ?? "—"}</strong></div>
            <div><span>VENUE</span><strong>{match.venue ?? "—"}</strong></div>
          </div>
        </div>
        <div className="scoreboard">
          <div className="scoreboard-head"><span></span><span>SET 1</span><span>SET 2</span><span>SET 3</span></div>
          {[
            { name: "Alexandra Eala", winner: match.won, scores: match.score?.split(" ") ?? [] },
            { name: match.opponent, winner: !match.won, scores: match.score?.split(" ").map((set) => {
              const [first = "", second = ""] = set.split("-");
              return `${second}-${first}`;
            }) ?? [] },
          ].map((row) => (
            <div className={`score-row ${row.winner ? "score-row-winner" : ""}`} key={row.name}>
              <div className="score-player">
                <strong>{row.name}</strong>
                {row.winner && <span className="winner-tag">WINNER</span>}
              </div>
              {[0, 1, 2].map((index) => {
                const set = row.scores[index];
                const games = set ? set.split("-")[0] : "—";
                return <strong className="set-score" key={index}>{games || "—"}</strong>;
              })}
            </div>
          ))}
        </div>
      </section>

      {(previous || next) && (
        <nav
          className={`match-pager${previous && next ? "" : " match-pager-single"}`}
          aria-label="Previous and next matches"
        >
          {previous ? (
            <Link href={`/matches/${previous.slug}`} className="match-pager-link">
              <span>Previous match</span>
              <strong>{matchLinkLabel(previous)}</strong>
              <small>{previous.tournament} · {previous.round} · {previous.dateLabel}</small>
            </Link>
          ) : null}
          {next ? (
            <Link href={`/matches/${next.slug}`} className="match-pager-link match-pager-link-next">
              <span>Next match</span>
              <strong>{matchLinkLabel(next)}</strong>
              <small>{next.tournament} · {next.round} · {next.dateLabel}</small>
            </Link>
          ) : null}
        </nav>
      )}

      {related.length > 0 && (
        <section className="section-card related-matches">
          <h2 className="section-title">
            {relatedFromTournament
              ? `More from ${match.tournament}`
              : match.seasonYear
                ? `More from the ${match.seasonYear} season`
                : "Related matches"}
          </h2>
          <ol className="match-list">
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/matches/${item.slug}`} className="match-list-link">
                  <span className={`match-outcome ${item.won ? "win" : "loss"}`}>
                    {item.won ? "WIN" : "LOSS"}
                  </span>
                  <span className="match-list-copy">
                    <strong>{matchLinkLabel(item)}</strong>
                    <span>
                      {item.tournament} · {item.round} · {item.dateLabel}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <SiteFooter />
    </PageShell>
  );
}
