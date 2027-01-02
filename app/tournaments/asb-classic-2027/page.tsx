import type { Metadata } from "next";
import Link from "next/link";
import CtaArrow from "../../components/cta-arrow";
import JsonLd from "../../components/json-ld";
import PageShell from "../../components/page-shell";
import SiteFooter from "../../components/site-footer";
import {
  asbClassic2027Faqs,
  asbClassic2027JsonLd,
  asbClassic2027Metadata,
} from "../../../lib/asb-classic-2027";
import { getAsbClassic2027Guide } from "../../../lib/asb-classic-2027-feed";
import { pageMetadata } from "../../../lib/seo";
import { ASB_CLASSIC_2027_SHARE_IMAGE } from "../../../lib/site";

export const revalidate = 43200;

const meta = asbClassic2027Metadata();

export const metadata: Metadata = pageMetadata({
  title: meta.title,
  description: meta.description,
  path: meta.path,
  absoluteTitle: true,
  shareImage: ASB_CLASSIC_2027_SHARE_IMAGE,
});

const RECAP_2026 = [
  {
    round: "Round of 32",
    href: "/matches/2026-01-06-asb-classic-round-of-32-donna-vekic-2954314806",
    label: "Alex Eala vs Donna Vekic",
    result: "Win",
    score: "4-6, 6-4, 6-4",
  },
  {
    round: "Round of 16",
    href: "/matches/2026-01-07-asb-classic-round-of-16-petra-marcinko-4214032664",
    label: "Alex Eala vs Petra Marcinko",
    result: "Win",
    score: "6-0, 6-2",
  },
  {
    round: "Quarter-final",
    href: "/matches/2026-01-09-asb-classic-quarterfinal-magda-linette-904323745",
    label: "Alex Eala vs Magda Linette",
    result: "Win",
    score: "6-3, 6-2",
  },
  {
    round: "Semi-final",
    href: "/matches/2026-01-10-asb-classic-semifinal-xinyu-wang-3241699163",
    label: "Alex Eala vs Xinyu Wang",
    result: "Loss",
    score: "7-5, 5-7, 4-6",
  },
] as const;

const AUSTRALIAN_OPEN_RESULTS = [
  {
    href: "/matches/2026-01-19-australian-open-round-of-128-alycia-parks-4153635151",
    label: "2026 Australian Open: Alex Eala vs Alycia Parks",
    detail: "lost 6-0, 3-6, 2-6",
  },
  {
    href: "/matches/2025-australian-open-round-of-128-jana-fett-3782136413",
    label: "2025 Australian Open: Alex Eala vs Jana Fett",
    detail: "lost 5-7, 2-6",
  },
  {
    href: "/matches/2024-australian-open-round-of-128-rebecca-peterson-1582173527",
    label: "2024 Australian Open: Alex Eala vs Rebecca Peterson",
    detail: "lost 2-6, 5-7",
  },
  {
    href: "/matches/2023-australian-open-round-of-128-misaki-doi-167635995",
    label: "2023 Australian Open: Alex Eala vs Misaki Doi",
    detail: "lost 6-4, 6-7, 3-6",
  },
] as const;

export default async function AsbClassic2027Page() {
  const guide = await getAsbClassic2027Guide();

  return (
    <PageShell>
      <JsonLd data={asbClassic2027JsonLd(guide)} />
      <p className="eyebrow">TOURNAMENT GUIDE</p>
      <h1 className="inner-title">Alex Eala at the 2027 ASB Classic in Auckland</h1>
      <div className="guide-copy">
        <p className="inner-lead">
          Alex Eala opens her 2027 WTA season as the <strong>No. 3 seed</strong> at the ASB Classic in
          Auckland, New Zealand. Her first match is on{" "}
          <strong>Tuesday, 5 January 2027 at 12:30 PM Philippine time (UTC+8)</strong>. Last year, she
          reached the semi-finals here.
        </p>

        <section className="section-card">
          <h2 className="section-title">Alex Eala&apos;s opening match and draw</h2>
          <div className="guide-table-wrap">
            <table className="guide-table">
              <thead>
                <tr>
                  <th>Detail</th>
                  <th>Information</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Tournament</th>
                  <td>2027 ASB Classic (WTA 250)</td>
                </tr>
                <tr>
                  <th scope="row">Tournament dates</th>
                  <td>4–10 January 2027 (women&apos;s event)</td>
                </tr>
                <tr>
                  <th scope="row">Venue and surface</th>
                  <td>Manuka Doctor Arena, Auckland, New Zealand — outdoor hard</td>
                </tr>
                <tr>
                  <th scope="row">Alex&apos;s seed</th>
                  <td>No. 3</td>
                </tr>
                <tr>
                  <th scope="row">First match</th>
                  <td>{guide.openingMatchTimeLabel}</td>
                </tr>
                <tr>
                  <th scope="row">First-round opponent</th>
                  <td>
                    {guide.opponentSlug ? (
                      <Link href={`/matches/${guide.opponentSlug}`}>{guide.opponentLabel}</Link>
                    ) : (
                      guide.opponentLabel
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Philippine TV and live stream</th>
                  <td>Not yet confirmed</td>
                </tr>
              </tbody>
            </table>
          </div>

          {guide.results.length > 0 && (
            <div className="guide-results">
              <h3>2027 ASB Classic results</h3>
              <div className="guide-table-wrap">
                <table className="guide-table">
                  <thead>
                    <tr>
                      <th>Round</th>
                      <th>Match</th>
                      <th>Result</th>
                      <th>Score (Alex first)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guide.results.map((result) => (
                      <tr key={`${result.round}-${result.opponent}`}>
                        <td>{result.round}</td>
                        <td>
                          {result.slug ? (
                            <Link href={`/matches/${result.slug}`}>
                              Alex Eala vs {result.opponent}
                            </Link>
                          ) : (
                            <>Alex Eala vs {result.opponent}</>
                          )}
                        </td>
                        <td>{result.resultLabel}</td>
                        <td>{result.score ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <p>
            Alex is seeded behind defending champion Elina Svitolina (No. 1) and Iva Jovic (No. 2). ASB
            Classic organisers set her opening time in advance so that her fans could plan ahead.{" "}
            {guide.drawPublished ? (
              <strong>The draw was published on Saturday, 2 January 2027.</strong>
            ) : (
              <>
                The draw is on <strong>Saturday, 2 January 2027</strong>.
              </>
            )}{" "}
            {guide.opponentKnown && guide.opponentName
              ? `Alex opens in the first round against ${guide.opponentName}. `
              : guide.opponentQualifier
                ? "Alex, the No. 3 seed, opens in the first round against a qualifier. The opponent's name will be added once qualifying ends. "
                : ""}
            Follow her opponent and subsequent matches on the Alex Eala schedule page.
          </p>
          <Link className="action-cta" href="/schedule">
            Alex Eala schedule page
            <CtaArrow />
          </Link>
        </section>

        <section className="section-card">
          <h2 className="section-title">Where to watch Alex Eala in the Philippines</h2>
          <p>
            <strong>
              Philippine TV and streaming for the 2027 ASB Classic are not yet confirmed.
            </strong>
          </p>
          <p>
            In 2026, the Philippines&apos; WTA Tour broadcaster was TAP Digital Media Ventures (TAP DMV).
            These channels and platforms carried her matches in 2026:
          </p>
          <ul>
            <li>
              <strong>Premier Sports 2:</strong> One Sports listed Alex&apos;s 2026 ASB Classic matches live
              on Premier Sports 2, <strong>Cignal Channel 273 (HD)</strong>.
            </li>
            <li>
              <strong>Cignal Play:</strong> Carried Alex&apos;s ASB Classic semi-final in January 2026 and
              her November 2026 Hong Kong Open matches through Premier Sports 2.
            </li>
            <li>
              <strong>Blast TV:</strong> Announced live coverage of Alex&apos;s opening match at the 2026
              ASB Classic and carried WTA tournaments later in 2026.
            </li>
            <li>
              <strong>Australian Open:</strong> beIN SPORTS and beIN SPORTS CONNECT carried the 2026
              Australian Open in the Philippines. The Australian Open has separate broadcast arrangements
              from the WTA Tour.
            </li>
          </ul>
          <p>
            These are 2026 details only. Before subscribing to a service, check that its schedule lists
            the 2027 ASB Classic, and see the{" "}
            <a href="https://www.wtatennis.com/where-to-watch-tennis" target="_blank" rel="noopener noreferrer">
              WTA&apos;s Where to Watch page
            </a>{" "}
            for current broadcast options in your country. For highlights after the match, check the{" "}
            <a href="https://www.youtube.com/@WTA" target="_blank" rel="noopener noreferrer">
              official WTA YouTube channel
            </a>
            .
          </p>

          <h3>Saan mapapanood si Alex Eala sa Pilipinas?</h3>
          <p>
            Wala pang kumpirmadong TV channel o live stream sa Pilipinas para sa 2027 ASB Classic sa
            Auckland. Ang unang laban niya ay sa{" "}
            <strong>Martes, 5 January 2027, ng 12:30 PM sa oras ng Pilipinas</strong>.
          </p>
          <p>
            Noong 2026 ASB Classic, napanood si Alex sa{" "}
            <strong>Premier Sports 2 (Cignal Channel 273 HD)</strong> at <strong>Cignal Play</strong>, at
            nag-anunsyo rin ng live coverage ang <strong>Blast TV</strong>. Abangan ang opisyal na anunsyo
            bago mag-subscribe. Laban, Alex!
          </p>
          <Link className="action-cta" href="/schedule">
            i-check dito ang latest schedule ni Alex Eala
            <CtaArrow />
          </Link>
        </section>

        <section className="section-card">
          <h2 className="section-title">Alex Eala&apos;s 2026 ASB Classic recap</h2>
          <p>
            Alex won three matches on her way to the 2026 ASB Classic semi-finals. She came back from a
            set down against Donna Vekic, then won the next two matches in straight sets. Her run ended
            in a close three-set semi-final against Xinyu Wang, who went on to reach the final.
          </p>
          <div className="guide-table-wrap">
            <table className="guide-table">
              <thead>
                <tr>
                  <th>Round</th>
                  <th>Match</th>
                  <th>Result</th>
                  <th>Score (Alex first)</th>
                </tr>
              </thead>
              <tbody>
                {RECAP_2026.map((row) => (
                  <tr key={row.href}>
                    <td>{row.round}</td>
                    <td>
                      <Link href={row.href}>{row.label}</Link>
                    </td>
                    <td>{row.result}</td>
                    <td>{row.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            See more results in our <Link href="/matches">Alex Eala match archive</Link>.
          </p>
        </section>

        <section className="section-card">
          <h2 className="section-title">Alex Eala&apos;s early 2027 schedule</h2>
          <div className="guide-table-wrap">
            <table className="guide-table">
              <thead>
                <tr>
                  <th>Dates</th>
                  <th>Tournament</th>
                  <th>Alex&apos;s plans</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>4–10 January 2027</td>
                  <td>ASB Classic, Auckland (WTA 250)</td>
                  <td>Confirmed in singles as the No. 3 seed; first match on 5 January</td>
                </tr>
                <tr>
                  <td>11–16 January 2027</td>
                  <td>Adelaide International, Adelaide (WTA 500)</td>
                  <td>
                    Earlier reports said Alex would play, but she does not appear in the current WTA
                    player list for Adelaide
                  </td>
                </tr>
                <tr>
                  <td>17–31 January 2027</td>
                  <td>Australian Open, Melbourne</td>
                  <td>Confirmed in singles and in doubles with Zeynep Sönmez</td>
                </tr>
                <tr>
                  <td>31 January–6 February 2027</td>
                  <td>Mubadala Abu Dhabi Open, Abu Dhabi (WTA 500)</td>
                  <td>
                    Confirmed to return for her third appearance; she reached the quarter-finals in 2026
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Between Auckland and the Australian Open, Alex is set to play two exhibition events in
            Melbourne: a charity match against Elena Rybakina on <strong>13 January 2027</strong>, and the
            Future Stars Showdown, also featuring Rafael Jodar, on <strong>15 January 2027</strong>. The
            Australian Open women&apos;s singles main draw begins on 17 January, and the doubles starts on
            19 January.
          </p>

          <h3>Alex Eala&apos;s previous Australian Open matches</h3>
          <p>Alex lost in the first round of the women&apos;s singles at each Australian Open from 2023 to 2026:</p>
          <ul>
            {AUSTRALIAN_OPEN_RESULTS.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link> — {item.detail}
              </li>
            ))}
          </ul>
        </section>

        <section className="section-card faq-list">
          <h2 className="section-title">Alex Eala ASB Classic 2027 FAQ</h2>
          {asbClassic2027Faqs(guide).map((item) => (
            <article className="faq-item" key={item.question}>
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </article>
          ))}
        </section>
      </div>
      <SiteFooter />
    </PageShell>
  );
}
