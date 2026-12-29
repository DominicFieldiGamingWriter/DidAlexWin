import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "./components/page-shell";
import SiteFooter from "./components/site-footer";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <PageShell>
      <p className="eyebrow">PAGE NOT FOUND</p>
      <h1 className="inner-title">This page is not available</h1>
      <p className="inner-lead">
        The match or page you asked for is not in the current results list.
      </p>
      <p className="inner-nav-links">
        <Link href="/">Latest result</Link>
        <Link href="/matches">Match results</Link>
      </p>
      <SiteFooter />
    </PageShell>
  );
}
