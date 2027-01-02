import type { Metadata } from "next";
import { PLAYER, SHARE_IMAGE, SITE_NAME, SITE_URL, absoluteUrl } from "./site";

type ShareImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  /** Skip the layout title template so the rendered document title is exact. */
  absoluteTitle?: boolean;
  /** Page-specific Open Graph / Twitter share card. Defaults to the site-wide image. */
  shareImage?: ShareImage;
};

export function pageMetadata({
  title,
  description,
  path,
  type = "website",
  absoluteTitle = false,
  shareImage = SHARE_IMAGE,
}: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      url,
      siteName: SITE_NAME,
      locale: "en_PH",
      title,
      description,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [shareImage.url],
    },
    robots: { index: true, follow: true },
  };
}

export function personJsonLd() {
  return {
    "@type": "Person",
    "@id": absoluteUrl("/about#alexandra-eala"),
    name: PLAYER.fullName,
    alternateName: [PLAYER.shortName, PLAYER.legalName, "Alex"],
    givenName: PLAYER.givenName,
    familyName: PLAYER.familyName,
    nationality: { "@type": "Country", name: PLAYER.nationality },
    birthDate: PLAYER.birthDate,
    birthPlace: PLAYER.birthPlace,
    jobTitle: "Professional tennis player",
    url: absoluteUrl("/about"),
    image: absoluteUrl("/alex-bio.webp"),
    sameAs: [PLAYER.wtaUrl],
  };
}

export function websiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "en-PH",
    description:
      "Did Alex Eala win? Latest Alexandra Eala match results, scores, schedule and season record.",
    publisher: { "@id": absoluteUrl("/about#alexandra-eala") },
    about: { "@id": absoluteUrl("/about#alexandra-eala") },
  };
}

export function sportsEventJsonLd(input: {
  name: string;
  description: string;
  startDate?: string | null;
  endDate?: string | null;
  location?: string | null;
  opponent?: string | null;
  completed?: boolean;
  url: string;
}) {
  return {
    "@type": "SportsEvent",
    name: input.name,
    description: input.description,
    sport: "Tennis",
    url: input.url,
    startDate: input.startDate ?? undefined,
    endDate: input.endDate ?? undefined,
    eventStatus: input.completed
      ? "https://schema.org/EventCompleted"
      : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: input.location
      ? { "@type": "Place", name: input.location }
      : undefined,
    competitor: [
      { "@id": absoluteUrl("/about#alexandra-eala") },
      ...(input.opponent && input.opponent !== "TBA" && !/^qualifiers?$/i.test(input.opponent)
        ? [{ "@type": "Person", name: input.opponent }]
        : []),
    ],
    organizer: { "@type": "Organization", name: "WTA" },
  };
}

export { breadcrumbJsonLd } from "./breadcrumb";

export function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function graphJsonLd(nodes: Array<Record<string, unknown>>) {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}
