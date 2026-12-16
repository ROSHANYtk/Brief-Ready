import { useEffect, useState } from "react";
import { GitCompare, History, MinusCircle, PlusCircle, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { detectScopeDrift } from "@/lib/dsa/scopeDrift";
import { compareBriefVersions } from "@/lib/dsa/versionIntelligence";
import { listBriefVersions, saveBriefVersion } from "@/lib/briefStore";

export default function ScopeDriftPanel({
  baselineRequirements = [],
  briefId = null,
  approvedEdgeKeys = [],
  onBriefUpdated,
}) {
  const [followUp, setFollowUp] = useState("");
  const [report, setReport] = useState(null);
  const [versions, setVersions] = useState([]);
  const [savingVersion, setSavingVersion] = useState(false);
  const [baseVersionId, setBaseVersionId] = useState("");
  const [targetVersionId, setTargetVersionId] = useState("");

  useEffect(() => {
    if (!briefId) return;
    let alive = true;
    listBriefVersions(briefId)
      .then((rows) => {
        if (alive && Array.isArray(rows)) {
          setVersions(rows);
          if (rows.length >= 2) {
            setBaseVersionId((prev) => prev || rows[rows.length - 1].id);
            setTargetVersionId((prev) => prev || rows[0].id);
          }
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [briefId]);

  function runComparison() {
    const trimmed = followUp.trim();
    if (trimmed.length < 12) return;
    setReport(detectScopeDrift(baselineRequirements, trimmed));
  }

  async function handleSaveVersion() {
    const trimmed = followUp.trim();
    if (!briefId || trimmed.length < 12 || savingVersion) return;
    setSavingVersion(true);
    try {
      const res = await saveBriefVersion({
        briefId,
        clientMessage: trimmed,
        sourceMode: "deterministic",
      });
      setReport(res.diff);
      const nextVersions = await listBriefVersions(briefId);
      setVersions(nextVersions);
      if (nextVersions.length >= 2) {
        setBaseVersionId(nextVersions[nextVersions.length - 1].id);
        setTargetVersionId(nextVersions[0].id);
      }
      onBriefUpdated?.(res.brief);
      toast.success(`Saved client request v${res.version.version_number} (v1 preserved)`);
    } catch (err) {
      toast.error(err?.message || "Could not save client request version");
    } finally {
      setSavingVersion(false);
    }
  }

  function compareTwoVersions(baseVer, targetVer) {
    if (!baseVer || !targetVer) return;
    setReport(compareBriefVersions(baseVer, targetVer, { approvedEdgeKeys }));
  }

  return (
    <section className="glass-soft mt-6 rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="h-3.5 w-3.5 text-primary" />
          <h2 className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
            Scope drift detection
          </h2>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/30">
          Deterministic · 0 AI calls
        </span>
      </div>

      <p className="mt-1.5 text-[12px] text-muted-foreground">
        Paste a follow-up client message to compare against the {baselineRequirements.length} baseline requirements.
      </p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <textarea
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          rows={2}
          placeholder="Actually we also need SSO login, and the budget is now $12k instead of $18k. Launch moved to 5 weeks."
          className="min-w-0 flex-1 resize-y rounded-xl border border-white/10 bg-black/30 px-3 py-2 font-mono text-[12px] text-foreground/90 placeholder:text-white/25 focus:border-primary/50 focus:outline-none"
        />
        <div className="flex shrink-0 flex-wrap items-start gap-2">
          <button
            type="button"
            onClick={runComparison}
            disabled={followUp.trim().length < 12}
            className="rounded-full border border-primary/40 bg-primary/15 px-4 py-2 text-[12px] font-medium text-primary transition-colors hover:bg-primary/25 disabled:opacity-40"
          >
            Detect scope drift
          </button>
          {briefId && (
            <button
              type="button"
              onClick={handleSaveVersion}
              disabled={savingVersion || followUp.trim().length < 12}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-[12px] text-foreground/85 transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              {savingVersion ? "Saving…" : "Save as new version"}
            </button>
          )}
        </div>
      </div>

      {versions.length > 0 && (
        <div className="mt-4 border-t border-white/[0.06] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
              <History className="h-3 w-3 text-primary" /> Request versions ({versions.length})
            </div>
            {versions.length >= 2 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <select
                  aria-label="Base version"
                  value={baseVersionId}
                  onChange={(e) => setBaseVersionId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 font-mono text-[10px] text-foreground/85"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version_number}
                    </option>
                  ))}
                </select>
                <span className="font-mono text-[10px] text-white/40">→</span>
                <select
                  aria-label="Target version"
                  value={targetVersionId}
                  onChange={(e) => setTargetVersionId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 font-mono text-[10px] text-foreground/85"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version_number}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!baseVersionId || !targetVersionId || baseVersionId === targetVersionId}
                  onClick={() => {
                    const b = versions.find((v) => v.id === baseVersionId);
                    const t = versions.find((v) => v.id === targetVersionId);
                    compareTwoVersions(b, t);
                  }}
                  className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-primary hover:bg-primary/20 disabled:opacity-40"
                >
                  Compare versions
                </button>
              </div>
            )}
          </div>
          <div className="mt-2 space-y-1.5">
            {versions.map((ver) => {
              const v1 = versions[versions.length - 1];
              return (
                <div
                  key={ver.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/20 px-3 py-2 text-[11.5px]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-[10px] uppercase text-primary">v{ver.version_number}</span>
                    <span className="ml-2 text-white/35">{ver.source_mode}</span>
                    <p className="mt-0.5 truncate text-muted-foreground">{ver.client_message}</p>
                  </div>
                  {v1 && ver.id !== v1.id && (
                    <button
                      type="button"
                      onClick={() => compareTwoVersions(v1, ver)}
                      className="shrink-0 rounded-full border border-white/15 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-white/60 hover:border-primary/40 hover:text-primary"
                    >
                      Compare vs v1
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {report && (
        <div className="mt-4 space-y-3 border-t border-white/[0.06] pt-4">
          <div className="flex flex-wrap gap-3 font-mono text-[10.5px] uppercase tracking-[0.12em]">
            <span className="text-success">+{report.summary.addedCount} Added</span>
            <span className="text-warn">~{report.summary.modifiedCount} Modified</span>
            <span className="text-danger">-{report.summary.removedCount} Removed</span>
            <span className="text-white/40">{report.summary.unchangedCount} Unchanged</span>
            {report.verifiedChangesCount != null && (
              <span className="text-primary">{report.verifiedChangesCount} Verified</span>
            )}
            {report.uncertainMatchesCount > 0 && (
              <span className="text-warn">{report.uncertainMatchesCount} Uncertain</span>
            )}
          </div>

          {report.modified.length > 0 && (
            <div className="space-y-2">
              {report.modified.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-warn/25 bg-warn/[0.05] p-3 text-[12px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-warn">
                      <RefreshCw className="h-3 w-3" /> Modified ({Math.round(item.similarity * 100)}% match)
                      {item.uncertainMatch && (
                        <span className="rounded-full border border-warn/40 bg-warn/15 px-1.5 py-0.5 font-mono text-[8.5px] uppercase">
                          Uncertain match
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[9.5px] text-white/40">
                      Changed: {item.changedFields.join(", ")}
                    </span>
                  </div>
                  {item.uncertainMatch && item.uncertainReason && (
                    <p className="mt-1 text-[10.5px] text-warn/85">
                      Why uncertain: {item.uncertainReason}
                    </p>
                  )}
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-black/25 p-2">
                      <p className="font-mono text-[9px] uppercase text-white/35">Original</p>
                      <p className="mt-0.5 font-medium text-foreground/80">{item.before.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{item.before.detail}</p>
                      {item.originalEvidence?.length > 0 && (
                        <p className="mt-1 font-mono text-[10px] text-white/45">
                          “{item.originalEvidence.join(" · ")}”
                        </p>
                      )}
                    </div>
                    <div className="rounded-lg bg-black/25 p-2">
                      <p className="font-mono text-[9px] uppercase text-primary">Updated request</p>
                      <p className="mt-0.5 font-medium text-foreground">{item.after.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{item.after.detail}</p>
                      {item.updatedEvidence?.length > 0 && (
                        <p className="mt-1 font-mono text-[10px] text-primary/75">
                          “{item.updatedEvidence.join(" · ")}”
                        </p>
                      )}
                    </div>
                  </div>
                  {item.downstreamImpacts?.length > 0 && (
                    <p className="mt-2 text-[11px] text-warn/90">
                      Downstream impact: {item.downstreamImpacts.map((d) => `${d.title} (${d.severity})`).join(", ")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {report.added.length > 0 && (
            <div className="space-y-1.5">
              {report.added.map((item) => (
                <div key={item.id} className="flex items-start gap-2 rounded-xl border border-success/25 bg-success/[0.05] p-2.5 text-[12px]">
                  <PlusCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                  <div>
                    <p className="font-medium text-success">Added: {item.title}</p>
                    <p className="text-[11px] text-muted-foreground">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {report.removed.length > 0 && (
            <div className="space-y-1.5">
              {report.removed.map((item) => (
                <div key={item.id} className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger/[0.05] p-2.5 text-[12px]">
                  <MinusCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                  <div>
                    <p className="font-medium text-danger">Not mentioned in follow-up: {item.title}</p>
                    <p className="text-[11px] text-muted-foreground">{item.detail}</p>
                    {item.downstreamImpacts?.length > 0 && (
                      <p className="mt-1 text-[10.5px] text-warn/90">
                        Downstream impact: {item.downstreamImpacts.map((d) => `${d.title} (${d.severity})`).join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
