import type { Metadata } from "next";
import JsonLd from "../components/json-ld";
import PageShell from "../components/page-shell";
import SiteFooter from "../components/site-footer";
import { getFaqItems } from "../../lib/faq";
import { faqJsonLd, graphJsonLd, pageMetadata, personJsonLd } from "../../lib/seo";

export const revalidate = 43200;

export const metadata: Metadata = pageMetadata({
  title: "Alex Eala FAQ: Matches & Schedule | Did Alex Win?",
  description:
    "Answers to common questions about Alexandra Eala: did Alex win, her latest result, next match, ranking, season record and the ASB Classic.",
  path: "/faq",
  absoluteTitle: true,
});

export default async function FaqPage() {
  const faqs = await getFaqItems();

  return (
    <PageShell>
      <JsonLd data={graphJsonLd([personJsonLd(), faqJsonLd(faqs)])} />
      <p className="eyebrow">FAQ</p>
      <h1 className="inner-title">Did Alex Eala win? Common questions</h1>
      <p className="inner-lead">
        Quick answers for fans checking Alex Eala&apos;s latest result, next match and season record.
      </p>
      <section className="section-card faq-list">
        {faqs.map((item) => (
          <article className="faq-item" key={item.question}>
            <h2>{item.question}</h2>
            <p>{item.answer}</p>
          </article>
        ))}
      </section>
      <SiteFooter />
    </PageShell>
  );
}
