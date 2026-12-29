const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://didalexwin.com";

function absoluteUrl(path = "/") {
  return new URL(path, SITE_URL).toString();
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
