import Link from "next/link";
import { NAV_LINKS } from "../../lib/site";

export default function SiteNav({
  className = "page-nav",
}: {
  className?: string;
}) {
  return (
    <nav className={className} aria-label="Primary">
      {NAV_LINKS.map((link) => (
        <Link key={link.href} href={link.href}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
