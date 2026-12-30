export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://didalexwin.com";

export const SITE_NAME = "Did Alex Win?";

export const BETWINNER_AFFILIATE_URL =
  "https://bw-prm.com/generic-sport/?p=%2Fregistration%2F&id=3trp";

export const PLAYER = {
  id: 330332,
  fullName: "Alexandra Eala",
  shortName: "Alex Eala",
  legalName: "Alexandra Maniego Eala",
  givenName: "Alexandra",
  familyName: "Eala",
  nationality: "Philippines",
  birthDate: "2005-05-23",
  birthPlace: "Quezon City, Philippines",
  wtaUrl: "https://www.wtatennis.com/players/330332/name/alexandra-eala",
} as const;

export const SHARE_IMAGE = {
  url: "/og-share.jpg",
  width: 1200,
  height: 630,
  alt: "Did Alex Win? — Alexandra Eala tennis scores and schedule",
} as const;

export const ASB_CLASSIC_2027_SHARE_IMAGE = {
  url: "/og-asb-classic-2027.jpg",
  width: 1200,
  height: 630,
  alt: "Alex Eala at the 2027 ASB Classic in Auckland — No. 3 seed, opening match 5 January",
} as const;

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/stats", label: "Season" },
  { href: "/schedule", label: "Schedule" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
] as const;

export const HEADER_NAV_LINKS = NAV_LINKS.filter((link) => link.href !== "/");

function normalizeFooterPath(path: string) {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

export function isCurrentFooterPage(pathname: string, href: string) {
  return normalizeFooterPath(pathname) === normalizeFooterPath(href);
}

export function footerNavLinks(pathname: string | null) {
  if (!pathname) return NAV_LINKS;
  return NAV_LINKS.filter((link) => {
    if (link.href === "/") return true;
    return !isCurrentFooterPage(pathname, link.href);
  });
}

export function absoluteUrl(path = "/") {
  return new URL(path, SITE_URL).toString();
}
