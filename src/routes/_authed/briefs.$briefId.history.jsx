import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Clock, FileText, Loader2, Quote } from "lucide-react";
import { useBrief } from "@/lib/briefContext";
import { listAuditEvents, listBriefVersions, listClarificationResolutions } from "@/lib/briefStore";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/briefs/$briefId/history")({
  ssr: false,
  component: HistoryPage,
});

const EVENT_LABELS = {
  requirement_updated: "Requirement updated",
  edge_approved: "Dependency edge reviewed",
  version_saved: "Client request version saved",
  clarification_answered: "Clarification answered",
  impact_flagged: "Downstream impact flagged",
  brief_approved: "Brief approved",
  brief_reopened: "Brief reopened for review",
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "requirement_updated", label: "Requirements" },
  { id: "clarification_answered", label: "Clarifications" },
  { id: "version_saved", label: "Versions" },
  { id: "brief_approved", label: "Approvals" },
];

function HistoryPage() {
  const { brief } = useBrief();
  const [events, setEvents] = useState([]);
  const [versions, setVersions] = useState([]);
  const [resolutions, setResolutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    if (!brief?.id) return;
    let alive = true;
    setLoading(true);
    Promise.all([
      listAuditEvents(brief.id).catch(() => []),
      listBriefVersions(brief.id).catch(() => []),
      listClarificationResolutions(brief.id).catch(() => []),
    ])
      .then(([evts, vers, ress]) => {
        if (!alive) return;
        setEvents(Array.isArray(evts) ? evts : []);
        setVersions(Array.isArray(vers) ? vers : []);
        setResolutions(Array.isArray(ress) ? ress : []);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [brief?.id]);

  const visibleEvents =
    filter === "all"
      ? events
      : filter === "brief_approved"
        ? events.filter((e) => e.event_type === "brief_approved" || e.event_type === "brief_reopened")
        : events.filter((e) => e.event_type === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Decision audit trail</p>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-[-0.03em]">History & decisions</h1>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Chronological record of requirement changes, dependency approvals, client answers, request versions, and scope approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                "rounded-full px-3 py-1.5 transition-colors",
                filter === f.id
                  ? "bg-white/[0.12] text-foreground ring-1 ring-white/20"
                  : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <section className="glass rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <span className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" /> Audit events ({visibleEvents.length})
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : visibleEvents.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">
              No decision events recorded for this filter yet. Requirement edits, clarification answers, version saves, and approvals appear here automatically.
            </p>
          ) : (
            <ol className="mt-4 space-y-3">
              {visibleEvents.map((evt) => (
                <li key={evt.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
                      {EVENT_LABELS[evt.event_type] ?? evt.event_type}
                    </span>
                    <span className="font-mono text-[10px] text-white/35">
                      {new Date(evt.created_date).toLocaleString()} · {evt.actor_type}
                    </span>
                  </div>
                  {evt.reason && <p className="mt-1.5 text-[12.5px] text-foreground/90">{evt.reason}</p>}

                  {(evt.previous_value || evt.new_value) && (
                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      {evt.previous_value && (
                        <div className="rounded-xl bg-black/25 p-2 font-mono text-[10.5px] text-white/55">
                          <span className="block text-[9px] uppercase text-white/30">Previous</span>
                          <span className="break-words">{JSON.stringify(evt.previous_value)}</span>
                        </div>
                      )}
                      {evt.new_value && (
                        <div className="rounded-xl bg-black/25 p-2 font-mono text-[10.5px] text-foreground/80">
                          <span className="block text-[9px] uppercase text-primary/70">Updated</span>
                          <span className="break-words">{JSON.stringify(evt.new_value)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {evt.evidence_ref?.quote && (
                    <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[10.5px] text-white/45">
                      <Quote className="h-3 w-3 shrink-0 text-primary/70" /> “{evt.evidence_ref.quote}”
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="space-y-4">
          <section className="glass-soft rounded-3xl p-4 sm:p-5">
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              <FileText className="h-3.5 w-3.5 text-primary" /> Request versions ({versions.length})
            </div>
            <ul className="mt-3 space-y-2">
              {versions.map((ver) => (
                <li key={ver.id} className="rounded-xl border border-white/[0.07] bg-black/20 p-3 text-[12px]">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="uppercase text-primary">v{ver.version_number}</span>
                    <span className="text-white/35">{new Date(ver.created_date).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 line-clamp-3 font-mono text-[11px] text-muted-foreground">{ver.client_message}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="glass-soft rounded-3xl p-4 sm:p-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              Clarification answers ({resolutions.length})
            </p>
            {resolutions.length === 0 ? (
              <p className="mt-2 text-[12px] text-white/35">No client clarification answers recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {resolutions.map((res) => (
                  <li key={res.id} className="rounded-xl border border-white/[0.07] bg-black/20 p-3 text-[12px]">
                    <p className="font-medium text-foreground/90">{res.question_text}</p>
                    <p className="mt-1 font-mono text-[11px] text-success">Answer: “{res.client_answer}”</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
