import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { getBrief, saveBrief } from "@/lib/briefStore";
import { projectTypeLabel, getProjectAccent } from "@/lib/projectTypes";
import { computeRisk } from "@/lib/risk";
import RiskBadge from "@/components/workspace/RiskBadge";
import { BriefContext } from "@/lib/briefContext";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/briefs/$briefId")({
  ssr: false,
  component: BriefLayout,
});

function BriefLayout() {
  const { briefId } = Route.useParams();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [brief, setBrief] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const briefRef = useRef(null);
  const timer = useRef(null);
  const dirty = useRef(false);

  useEffect(() => {
    clearTimeout(timer.current);
    if (dirty.current && briefRef.current && briefRef.current.id !== briefId) {
      saveBrief(briefRef.current).catch(() => {});
      dirty.current = false;
    }
    let alive = true;
    setLoading(true);
    getBrief(briefId)
      .then((found) => {
        if (!alive) return;
        briefRef.current = found;
        setBrief(found);
      })
      .catch(() => alive && setBrief(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [briefId]);

  const updateBrief = useCallback((patch) => {
    if (!briefRef.current) return;
    const next = { ...briefRef.current, ...patch };
    briefRef.current = next;
    dirty.current = true;
    setBrief(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSaving(true);
      saveBrief(next)
        .then((saved) => {
          briefRef.current = saved;
          setBrief(saved);
          dirty.current = false;
        })
        .catch(() => toast.error("Could not save the change"))
        .finally(() => setSaving(false));
    }, 700);
  }, []);

  const saveBriefNow = useCallback(async (patch) => {
    if (!briefRef.current) return null;
    clearTimeout(timer.current);
    const next = { ...briefRef.current, ...patch };
    briefRef.current = next;
    setBrief(next);
    setSaving(true);
    try {
      const saved = await saveBrief(next);
      briefRef.current = saved;
      setBrief(saved);
      dirty.current = false;
      return saved;
    } finally {
      setSaving(false);
    }
  }, []);

  // Flush anything still pending when the brief is closed.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (dirty.current && briefRef.current) saveBrief(briefRef.current).catch(() => {});
    },
    [],
  );

  const tabBase =
    "relative -mb-px border-b-2 border-transparent px-3 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors";
  const findingsPath = `/briefs/${briefId}`;

  return (
    <div className="min-h-screen">
      <header className="glass-nav sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-5">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/dashboard"
                className="rounded-full border border-white/10 p-2 text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
                aria-label="Back to dashboard"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
              <div className="min-w-0">
                <p className="truncate font-heading text-[15px] font-semibold tracking-[-0.01em]">
                  {brief ? `${projectTypeLabel(brief.project_type)} brief` : "Brief"}
                </p>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/30">
                  {brief
                    ? `${(brief.requirements ?? []).length} requirements · ${brief.status}${saving ? " · Saving…" : ""}`
                    : "Loading"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {brief && (
                <RiskBadge
                  risk={computeRisk(brief.client_message, brief.requirements)}
                  className="hidden sm:inline-flex"
                  accentColor={getProjectAccent(brief.project_type)}
                />
              )}
              <Link
                to="/analyze"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Plus className="h-3 w-3" /> New
              </Link>
            </div>
          </div>

          <nav className="flex gap-1">
            <Link
              to="/briefs/$briefId"
              params={{ briefId }}
              className={cn(
                tabBase,
                pathname.replace(/\/$/, "") === findingsPath
                  ? "border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Findings
            </Link>
            <Link
              to="/briefs/$briefId/brief"
              params={{ briefId }}
              className={cn(
                tabBase,
                pathname.replace(/\/$/, "") === `${findingsPath}/brief`
                  ? "border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Brief
            </Link>
            <Link
              to="/briefs/$briefId/history"
              params={{ briefId }}
              className={cn(
                tabBase,
                pathname.replace(/\/$/, "") === `${findingsPath}/history`
                  ? "border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              History
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-32 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : !brief ? (
          <div className="glass mx-auto max-w-md rounded-3xl p-8 text-center">
            <h1 className="font-heading text-xl font-semibold">This brief isn’t here</h1>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              It may have been deleted, or it belongs to another account. Start a new one to pick up where you left off.
            </p>
            <Link
              to="/analyze"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-shadow hover:shadow-[0_0_40px_-10px_hsl(var(--primary))]"
            >
              <Plus className="h-3.5 w-3.5" /> Analyze a brief
            </Link>
          </div>
        ) : (
          <BriefContext.Provider value={{ brief, updateBrief, saveBriefNow }}>
            <Outlet />
          </BriefContext.Provider>
        )}
      </main>
    </div>
  );
}