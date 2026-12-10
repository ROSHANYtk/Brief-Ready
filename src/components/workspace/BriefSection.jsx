export default function BriefSection({ title, children }) {
  return (
    <section className="glass rounded-2xl p-4">
      <p className="mb-2.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
      {children}
    </section>
  );
}
