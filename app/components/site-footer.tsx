import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-content">
        <a
          className="site-footer-facebook"
          href="https://www.facebook.com/profile.php?id=61596355031505"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg className="site-footer-facebook-icon" width="24" height="24" viewBox="0 0 448 512" aria-hidden="true" focusable="false">
            <path fill="#1877F2" d="M400 32H48C21.5 32 0 53.5 0 80v352c0 26.5 21.5 48 48 48h137.3V327.7h-63V256h63v-54.6c0-62.1 37-96.5 93.7-96.5 27.1 0 55.5 4.8 55.5 4.8v61h-31.3c-30.8 0-40.4 19.1-40.4 38.7V256h68.8l-11 71.7h-57.8V480H400c26.5 0 48-21.5 48-48V80c0-26.5-21.5-48-48-48z"/>
          </svg>
          <strong>Follow on Facebook</strong>
        </a>
        <nav className="site-footer-links" aria-label="Footer">
          <Link href="/matches">Match results</Link>
          <Link href="/stats">Season record</Link>
          <Link href="/schedule">Upcoming schedule</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/about">About Alex Eala</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <p className="site-footer-responsible">
          Do not attempt to bet unless gambling is legal in your jurisdiction and you are of legal age. Gamble responsibly.
        </p>
        <p className="site-footer-copyright">
          Copyright © 2026 Did Alex Win. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
