import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import { pageMetadata } from "../../lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "How DidAlexWin uses analytics, hosting and tennis data when you visit didalexwin.com.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <PageShell>
      <p className="eyebrow">PRIVACY</p>
      <h1 className="inner-title">Privacy policy</h1>
      <p className="inner-lead">
        This page explains what information DidAlexWin uses when you visit the site. It is written for readers in the Philippines and elsewhere.
      </p>

      <section className="section-card privacy-copy">
        <h2>What this site does</h2>
        <p>
          DidAlexWin publishes Alexandra Eala match results, rankings and schedule information. You do not need an account to use the site.
        </p>
        <h2>Analytics</h2>
        <p>
          The site uses Google Analytics to understand visits, such as which pages are opened and whether a result is shared. Google may set cookies or collect device and usage information according to its own policies.
        </p>
        <h2>Hosting and data sources</h2>
        <p>
          The website is hosted on Vercel. Match results, rankings and fixtures are loaded from the site&apos;s tennis data service, which stores WTA match information. The site does not ask you to submit personal details.
        </p>
        <h2>External links</h2>
        <p>
          Pages may link to Facebook, X and the official WTA player profile. Those services have their own privacy policies.
        </p>
        <h2>Contact</h2>
        <p>
          For questions about this site, use the Facebook page linked in the footer.
        </p>
      </section>

      <p className="inner-nav-links">
        <Link href="/">Back to the latest result</Link>
        <Link href="/about">About Alexandra Eala</Link>
      </p>
      <SiteFooter />
    </PageShell>
  );
}
