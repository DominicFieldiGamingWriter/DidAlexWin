import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import { groupMatchesByYear, getIndexableMatches } from "../../lib/matches";
import { pageMetadata } from "../../lib/seo";

export const revalidate = 43200;

export const metadata: Metadata = pageMetadata({
  title: "Alex Eala Match Results & Archive | Did Alex Win?",
  description:
    "Browse Alexandra Eala match results, scores, opponents and tournaments. See whether Alex Eala won each completed singles match.",
  path: "/matches",
  absoluteTitle: true,
});

export default async function MatchesPage() {
  const matches = await getIndexableMatches();
  const groups = groupMatchesByYear(matches);

  return (
    <PageShell>
      <p className="eyebrow">MATCH RESULTS</p>
      <h1 className="inner-title">Alex Eala match results</h1>
      <p className="inner-lead">
        Every completed singles match currently available for Alexandra Eala, with the tournament, round, opponent, score and whether Alex won.
      </p>

      {groups.map(([year, yearMatches]) => (
        <section className="section-card match-year-card" key={year}>
          <h2 className="section-title">{year} season</h2>
          <ol className="match-list">
            {yearMatches.map((match) => (
              <li key={match.slug}>
                <Link href={`/matches/${match.slug}`} className="match-list-link">
                  <span className={`match-outcome ${match.won ? "win" : "loss"}`}>
                    {match.won ? "WIN" : "LOSS"}
                  </span>
                  <span className="match-list-copy">
                    <strong>
                      {match.won ? "Beat" : "Lost to"} {match.opponent}
                      {match.scoreLabel ? ` ${match.scoreLabel}` : ""}
                    </strong>
                    <span>
                      {match.tournament} · {match.round} · {match.dateLabel}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <SiteFooter />
    </PageShell>
  );
}
