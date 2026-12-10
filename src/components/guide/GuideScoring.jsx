const RULES = [
  { label: "Missing essential detail", points: "+8 each", note: "max 36" },
  { label: "Requirement left vague", points: "+5 each", note: "max 25" },
  { label: "No deadline or timeline", points: "+14", note: "" },
  { label: "Budget never comes up", points: "+12", note: "" },
  { label: "Request under 60 words", points: "+12", note: "" },
  { label: "Nothing fully confirmed", points: "+8", note: "" },
  { label: "Target audience unclear", points: "+6", note: "" },
  { label: "Claim without a verbatim quote", points: "+3 each", note: "max 9" },
];

export default function GuideScoring() {
  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">Risk radar</p>
      <h2 className="mt-2 font-heading text-lg font-medium">The score is rules, not a mood</h2>
      <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
        Every brief starts at 10. These are the only things that move it, so you can explain the number to a client
        instead of defending a black box.
      </p>

      <ul className="mt-4 divide-y divide-white/[0.05]">
        {RULES.map((rule) => (
          <li key={rule.label} className="flex items-baseline justify-between gap-3 py-2">
            <span className="text-[12.5px] text-foreground/80">{rule.label}</span>
            <span className="shrink-0 font-mono text-[10.5px] text-white/35">
              {rule.points}
              {rule.note && <span className="ml-1.5 text-white/20">{rule.note}</span>}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-white/25">
        Clamped between 4 and 100
      </p>
    </section>
  );
}