import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import JsonLd from "../../components/json-ld";
import PageShell from "../../components/page-shell";
import SiteFooter from "../../components/site-footer";
import { getIndexableMatches, getMatchBySlug, shouldRedirectExcludedMatchSlug } from "../../../lib/matches";
import { graphJsonLd, pageMetadata, personJsonLd, sportsEventJsonLd } from "../../../lib/seo";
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
  const match = await getMatchBySlug(slug);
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

export default async function MatchPage({ params }: Props) {
  const { slug } = await params;
  if (await shouldRedirectExcludedMatchSlug(slug)) {
    permanentRedirect("/matches");
  }
  const match = await getMatchBySlug(slug);
  if (!match) notFound();

  const jsonLd = graphJsonLd([
    personJsonLd(),
    sportsEventJsonLd({
      name: `Alexandra Eala vs ${match.opponent}, ${match.tournament} ${match.round}`,
      description: match.summary,
      startDate: match.dateIso,
      location: match.venue,
      opponent: match.opponent,
      completed: true,
      url: absoluteUrl(`/matches/${match.slug}`),
    }),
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

      <p className="inner-nav-links">
        <Link href="/matches">All match results</Link>
        <Link href="/">Latest result</Link>
        <Link href="/schedule">Upcoming schedule</Link>
      </p>
      <SiteFooter />
    </PageShell>
  );
}
