import type { Metadata } from "next";
import "./globals.css";
import Script from "next/script";
import SiteHeader from "./components/site-header";
import { SHARE_IMAGE, SITE_NAME, SITE_URL } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Did Alex Win? Alex Eala Result Today | Alexandra Eala Scores",
    template: "%s | Did Alex Win?",
  },
  description:
    "Did Alex Eala win? See Alexandra Eala's latest match result, score and next opponent. Follow the Filipino tennis star's schedule, including the ASB Classic.",
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  keywords: [
    "did Alex win",
    "Alex Eala result today",
    "Alexandra Eala",
    "Alex Eala score",
    "Alex Eala next match",
    "ASB Classic",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_PH",
    url: "/",
    siteName: SITE_NAME,
    title: "Did Alex Win? Alex Eala Result Today",
    description:
      "Did Alexandra Eala win her latest match? Check her latest result, next match, ranking and season record.",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Did Alex Win? Alex Eala Result Today",
    description:
      "Did Alexandra Eala win her latest match? Check her latest result, next match, ranking and season record.",
    images: [SHARE_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-PH">
      <body>
        <SiteHeader />
        {children}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-H8V2X3F2SX"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){window.dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-H8V2X3F2SX');
          `}
        </Script>
      </body>
    </html>
  );
}
