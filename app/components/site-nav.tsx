import Link from "next/link";
import { HEADER_NAV_LINKS } from "../../lib/site";

export default function SiteNav({
  className = "page-nav",
}: {
  className?: string;
}) {
  return (
    <nav className={className} aria-label="Primary">
      {HEADER_NAV_LINKS.map((link) => (
        <Link key={link.href} href={link.href}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
