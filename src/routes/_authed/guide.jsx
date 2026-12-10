import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, CircleDashed, HelpCircle } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import GuideSteps from "@/components/guide/GuideSteps";
import GuideScoring from "@/components/guide/GuideScoring";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";

export const Route = createFileRoute("/_authed/guide")({
  head: () => ({
    meta: [
      { title: "Quick start guide — BriefReady" },
      {
        name: "description",
        content: "How to turn a vague client message into a verified brief, a risk score and the right questions to ask.",
      },
    ],
  }),
  component: GuidePage,
});

const STATUSES = [
  {
    icon: CheckCircle2,
    label: "Confirmed",
    tone: "text-success",
    copy: "Stated outright in the message, with a verbatim quote attached.",
  },
  {
    icon: HelpCircle,
    label: "Unclear",
    tone: "text-warn",
    copy: "Mentioned, but too vague to start. Becomes a question for the client.",
  },
  {
    icon: CircleDashed,
    label: "Missing",
    tone: "text-danger",
    copy: "Essential for this project type, and never mentioned at all.",
  },
];

const RULES = [
  "Paste the raw message, never your summary of it.",
  "Check the quote behind a confirmed requirement before you approve.",
  "Change a status when you know more than the message does.",
  "Send the questions before you send the estimate.",
];

const TRAPS = [
  "Rewriting the client's words to sound clearer.",
  "Treating the score as a verdict instead of a conversation starter.",
  "Approving findings you have not read because the summary looked fine.",
];

export default function GuidePage() {
  const { user } = useAuth();

  return (
    <AppShell
      eyebrow="Quick start"
      title="From a messy message to a signed scope"
      description="BriefReady does one job: prove what a client actually asked for before you quote it. Here is how to get the most out of it."
      actions={
        <Link
          to="/analyze"
          className="group inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow duration-200 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
        >
          Paste a client message
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      }
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <div className="space-y-3">
          <GuideSteps />
          <GuideScoring />
        </div>

        <aside className="space-y-3">
          <section className="glass rounded-3xl p-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Statuses</p>
            <div className="mt-4 space-y-4">
              {STATUSES.map(({ icon: Icon, label, tone, copy }) => (
                <div key={label} className="flex gap-2.5">
                  <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${tone}`} strokeWidth={1.9} />
                  <div>
                    <p className="text-[12.5px] font-medium">{label}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{copy}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="glass rounded-3xl p-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Do</p>
            <ul className="mt-3 space-y-2">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-2 text-[12px] leading-relaxed text-foreground/75">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                  {rule}
                </li>
              ))}
            </ul>
            <p className="mt-5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Avoid</p>
            <ul className="mt-3 space-y-2">
              {TRAPS.map((trap) => (
                <li key={trap} className="flex gap-2 text-[12px] leading-relaxed text-muted-foreground">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-white/25" />
                  {trap}
                </li>
              ))}
            </ul>
          </section>

          <section className="glass-tint rounded-3xl p-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">Keep going</p>
            <div className="mt-3 space-y-1">
              {[
                { to: "/questions", label: "Clarification library", hint: "Questions by project type" },
                ...(isAdmin(user)
                  ? [
                      { to: "/templates", label: "Client templates", hint: "Reusable intake structures" },
                      { to: "/clients", label: "Client profiles", hint: "Founders you work with" },
                    ]
                  : []),
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex items-center justify-between gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.05]"
                >
                  <span>
                    <span className="block text-[12.5px] text-foreground/85">{item.label}</span>
                    <span className="block text-[11px] text-muted-foreground">{item.hint}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/20 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </section>

          <p className="px-1 text-[11.5px] leading-relaxed text-muted-foreground">
            Briefs, templates and clients are saved to your account. Only the client message is sent for analysis.
          </p>
        </aside>
      </div>
    </AppShell>
  );
}