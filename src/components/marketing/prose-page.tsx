import { Container } from "./section";

export function ProsePage({ title, updated, notice, children }: { title: string; updated?: string; notice?: string; children: React.ReactNode }) {
  return (
    <section className="py-16">
      <Container className="max-w-3xl">
        <h1 className="text-[36px] font-semibold tracking-[-0.03em]">{title}</h1>
        {updated && <p className="mt-3 text-[13px] text-subtle">Last updated {updated}</p>}
        {notice && <p className="mt-6 rounded-xl border border-caution/25 bg-caution-soft p-4 text-[13.5px] leading-relaxed text-caution">{notice}</p>}
        <div className="mt-8 space-y-5 text-[15.5px] leading-[1.75] text-ink-2 [&_h2]:mt-10 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:text-ink [&_a]:text-[#8fb3ff] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
      </Container>
    </section>
  );
}
