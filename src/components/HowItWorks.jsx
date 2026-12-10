import { ClipboardPaste, ScanSearch, FileCheck2 } from "lucide-react";

const STEPS = [
  {
    n: "01",
    icon: ClipboardPaste,
    title: "Paste the ask",
    body: "Drop in the message a founder sent you. No formatting, no cleanup — typos welcome.",
  },
  {
    n: "02",
    icon: ScanSearch,
    title: "Every claim gets verified",
    body: "Requirements are pulled out and checked against the text. Anything without a verbatim quote is downgraded.",
  },
  {
    n: "03",
    icon: FileCheck2,
    title: "Ship a brief you can defend",
    body: "Approve what is true, then take a scope document, a deliverables list and the questions to send back.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-24 pb-4 sm:pt-32">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">How it works</p>
          <h2 className="mt-3 max-w-xl font-heading text-[clamp(1.9rem,3.4vw,2.75rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-balance">
            Three passes between a vague message and a signed scope.
          </h2>
        </div>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Built for founders launching their first product, and the freelancers who have to quote them.
        </p>
      </div>

      <div className="mt-12 grid gap-3 md:grid-cols-3">
        {STEPS.map(({ n, icon: Icon, title, body }) => (
          <div
            key={n}
            className="glass glass-hover group relative overflow-hidden rounded-2xl p-6"
          >
            <div className="flex items-center justify-between">
              <Icon className="h-5 w-5 text-muted-foreground transition-colors duration-300 group-hover:text-primary" strokeWidth={1.6} />
              <span className="font-mono text-[11px] tracking-[0.18em] text-white/25">{n}</span>
            </div>
            <h3 className="mt-6 font-heading text-lg font-medium tracking-[-0.01em]">{title}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{body}</p>
            <span className="absolute inset-x-6 bottom-0 h-px origin-left scale-x-0 bg-gradient-to-r from-primary to-transparent transition-transform duration-500 group-hover:scale-x-100" />
          </div>
        ))}
      </div>
    </section>
  );
}