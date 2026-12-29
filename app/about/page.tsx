import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import JsonLd from "../components/json-ld";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import { graphJsonLd, pageMetadata, personJsonLd } from "../../lib/seo";
import { PLAYER } from "../../lib/site";
import { getEalaDashboardFromSupabase } from "../../lib/supabase";

export const revalidate = 43200;

export const metadata: Metadata = pageMetadata({
  title: "About Alexandra Eala",
  description:
    "Alexandra Maniego Eala is a professional tennis player from the Philippines. Read her background, ranking and career highlights.",
  path: "/about",
  type: "profile",
});

export default async function AboutPage() {
  const data = await getEalaDashboardFromSupabase();

  return (
    <PageShell>
      <JsonLd data={graphJsonLd([personJsonLd()])} />
      <p className="eyebrow">PLAYER PROFILE</p>
      <h1 className="inner-title" id="alexandra-eala">About Alexandra Eala</h1>
      <p className="inner-lead">
        Alexandra Maniego Eala, known to fans as Alex Eala, is a professional tennis player from the Philippines.
        {data.singlesRank ? ` She is currently ranked No. ${data.singlesRank} in WTA singles.` : ""}
      </p>

      <section className="section-card section-card--red">
        <div className="bio-layout">
          <div className="bio-image-wrap">
            <Image
              className="bio-image"
              src="/alex-bio.webp"
              alt="Alexandra Eala"
              width={360}
              height={321}
            />
          </div>
          <div className="bio-copy">
            <p>
              Alexandra Maniego Eala is a professional tennis player from the
              Philippines, born in Quezon City, on 23 May 2005. She is left-handed
              and stands 1.75m tall.
            </p>
            <p>
              Her parents are Michael Eala and Rosemarie “Rizza” Maniego-Eala, a
              former SEA Games swimming medalist. They encouraged Alex to start
              playing tennis aged four, and she quickly showed promise.
            </p>
            <p>
              As a junior, Alex won girls’ doubles titles at the 2020 Australian
              Open and 2021 French Open. She also made her WTA Tour debut in Miami
              qualifying during 2021.
            </p>
            <p>
              In 2022, she became the first Filipino player to win a junior Grand
              Slam singles title, capturing the US Open girls&apos; championship.
            </p>
            <p>
              Her 2025 breakthrough included a semi-final run at the Miami Open,
              where she recorded wins over Madison Keys and Iga Swiatek. The same
              year, Alex made her first WTA final at Eastbourne, and her first WTA
              125 title in Guadalajara.
            </p>
            <p>
              In 2026, Alex Eala won the Washington DC WTA 500, reached the fourth
              round of Wimbledon, and the third round of the US Open.
            </p>
            <p>
              Official player profile:{" "}
              <a href={PLAYER.wtaUrl} target="_blank" rel="noopener noreferrer">
                Alexandra Eala on the WTA website
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      <p className="inner-nav-links">
        <Link href="/">Latest result</Link>
        <Link href="/stats">Season record</Link>
        <Link href="/faq">FAQ</Link>
      </p>
      <SiteFooter />
    </PageShell>
  );
}
