import { Plus } from "lucide-react";
import { FAQS } from "@/lib/content/faqs";

export function Faq({ items = FAQS }: { items?: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {items.map((item) => (
        <details key={item.q} className="group px-5 py-1 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-medium text-ink">
            {item.q}
            <Plus className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-45" />
          </summary>
          <p className="pb-5 pr-8 text-[14px] leading-relaxed text-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

export function faqJsonLd(items = FAQS) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
}
