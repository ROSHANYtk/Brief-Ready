const STEPS = [
  {
    n: "01",
    title: "Paste the client message",
    body: "Drop the raw email, Slack message or voice-note transcript into the intake box. The more literal the better — do not clean it up first.",
  },
  {
    n: "02",
    title: "Verify every requirement",
    body: "BriefReady extracts what the client said, what they implied, and what they left out. Each requirement links back to the exact words in the message. Read each one and confirm the quote is real.",
  },
  {
    n: "03",
    title: "Approve the findings",
    body: "Change any status that is wrong. Mark missing requirements as confirmed once you have asked and received an answer. The risk score updates as you go.",
  },
  {
    n: "04",
    title: "Send the questions",
    body: "Generate the brief. The open questions become your pre-kickoff email. Send them before you send the estimate.",
  },
];

export default function GuideSteps() {
  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">The workflow</p>
      <h2 className="mt-2 font-heading text-lg font-medium">Four steps, end to end</h2>

      <ol className="mt-4 space-y-5">
        {STEPS.map((step) => (
          <li key={step.n} className="flex gap-4">
            <span className="mt-0.5 shrink-0 font-mono text-[13px] font-semibold text-primary/60">{step.n}</span>
            <div>
              <p className="text-[13.5px] font-medium">{step.title}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
