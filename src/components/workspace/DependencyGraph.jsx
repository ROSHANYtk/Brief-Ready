import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Check, GitBranch } from "lucide-react";
import { buildRequirementDependencyGraph } from "@/lib/dsa/dependencyGraph";
import StatusPill from "./StatusPill";
import { cn } from "@/lib/utils";

export default function DependencyGraph({
  requirements = [],
  selectedId,
  onSelect,
  approvedEdgeKeys: controlledApprovedKeys,
  onToggleApproveEdge,
}) {
  const [localApprovedKeys, setLocalApprovedKeys] = useState([]);
  const approvedKeys = controlledApprovedKeys ?? localApprovedKeys;
  const graph = useMemo(
    () => buildRequirementDependencyGraph(requirements, [], approvedKeys),
    [requirements, approvedKeys],
  );

  const selectedNode = selectedId ? graph.nodes.find((n) => n.id === selectedId) : null;
  const downstreamSet = new Set(selectedNode?.downstreamIds ?? []);
  const upstreamSet = new Set(selectedNode?.upstreamIds ?? []);

  function toggleApproveEdge(key) {
    if (onToggleApproveEdge) {
      onToggleApproveEdge(key);
      return;
    }
    setLocalApprovedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  if (requirements.length === 0) return null;

  return (
    <section className="glass rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5 text-primary" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
            Requirement dependency graph
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/30">
          {graph.nodes.length} nodes · {graph.edges.length} edges
        </span>
      </div>

      {selectedNode && (
        <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/45">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" /> Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-warn" /> Downstream ({selectedNode.downstreamIds.length})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-success" /> Prerequisite ({selectedNode.upstreamIds.length})
          </span>
        </div>
      )}

      {graph.cycles.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/10 p-3 text-[12px] text-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Dependency cycle detected</p>
            <p className="mt-0.5 text-[11px] opacity-85">
              {graph.cycles.map((cycle) => cycle.join(" → ")).join(" | ")}
            </p>
          </div>
        </div>
      )}

      {(graph.integrity?.errors?.length > 0 || graph.integrity?.warnings?.length > 0) && (
        <div
          className={cn(
            "mt-3 rounded-xl border p-3 text-[11.5px]",
            graph.integrity.errors.length > 0
              ? "border-danger/30 bg-danger/[0.06] text-danger"
              : "border-warn/25 bg-warn/[0.04] text-warn",
          )}
        >
          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em]">
            Graph integrity · {graph.integrity.errors.length} error
            {graph.integrity.errors.length === 1 ? "" : "s"} · {graph.integrity.warnings.length} warning
            {graph.integrity.warnings.length === 1 ? "" : "s"}
          </p>
          <ul className="mt-1.5 space-y-1 text-[11px] text-muted-foreground">
            {[...graph.integrity.errors, ...graph.integrity.warnings].slice(0, 4).map((item, idx) => (
              <li key={idx}>
                <span className="font-mono text-[9.5px] uppercase text-foreground/75">[{item.code}]</span>{" "}
                {item.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {graph.blockers.length > 0 && (
        <div className="mt-3 rounded-2xl border border-danger/25 bg-danger/[0.05] p-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-danger">
            Confirmed unresolved blockers (BFS impact)
          </p>
          <ul className="mt-2 space-y-1.5">
            {graph.blockers.slice(0, 3).map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 text-[12px]">
                <button
                  type="button"
                  onClick={() => onSelect?.(selectedId === b.id ? null : b.id)}
                  className="truncate text-left text-foreground/90 hover:text-primary"
                >
                  {b.title}
                </button>
                <span className="shrink-0 font-mono text-[10px] text-danger">
                  blocks {b.blocksCount} req{b.blocksCount === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {graph.inferredBlockers.length > 0 && (
        <div className="mt-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-white/45">
            Inferred potential blockers (approve edges below to confirm)
          </p>
          <ul className="mt-1.5 space-y-1">
            {graph.inferredBlockers.slice(0, 3).map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
                <span className="truncate">{b.title}</span>
                <span className="shrink-0 font-mono text-[10px] text-white/35">
                  may affect {b.blocksCount} req{b.blocksCount === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {graph.nodes.map((node) => {
          const isSelected = node.id === selectedId;
          const isDownstream = downstreamSet.has(node.id);
          const isUpstream = upstreamSet.has(node.id);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelect?.(isSelected ? null : node.id)}
              className={cn(
                "rounded-xl border p-2.5 text-left transition-all",
                isSelected
                  ? "border-primary/50 bg-primary/10"
                  : isDownstream
                    ? "border-warn/40 bg-warn/[0.07]"
                    : isUpstream
                      ? "border-success/35 bg-success/[0.06]"
                      : "border-white/[0.08] bg-white/[0.02] hover:border-white/20",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <StatusPill status={node.status} />
                <span className="font-mono text-[9.5px] text-white/30">{node.id}</span>
              </div>
              <p className="mt-1.5 truncate text-[12.5px] font-medium text-foreground/90">{node.title}</p>
              <p className="mt-1 font-mono text-[9.5px] text-white/35">
                {node.upstreamIds.length} prereq · {node.downstreamIds.length} confirmed downstream
                {isDownstream ? " · blocked by selected" : isUpstream ? " · prerequisite" : ""}
              </p>
            </button>
          );
        })}
      </div>

      {graph.edges.length > 0 && (
        <div className="mt-3 space-y-1 border-t border-white/[0.06] pt-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-white/35">Directed edges</p>
          <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {graph.edges.map((edge) => {
              const fromNode = graph.nodes.find((n) => n.id === edge.from);
              const toNode = graph.nodes.find((n) => n.id === edge.to);
              const highlighted = selectedId && (edge.from === selectedId || edge.to === selectedId);
              return (
                <li
                  key={edge.key}
                  title={edge.reason}
                  className={cn(
                    "space-y-0.5 text-[11px]",
                    highlighted ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="min-w-0 max-w-full truncate sm:max-w-[34%]">{fromNode?.title ?? edge.from}</span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-primary/70" />
                    <span className="min-w-0 max-w-full truncate sm:max-w-[34%]">{toNode?.title ?? edge.to}</span>
                    <span
                      className={cn(
                        "ml-auto shrink-0 rounded-full border px-1.5 py-[1px] font-mono text-[8.5px] uppercase",
                        edge.basis === "explicit"
                          ? "border-success/30 bg-success/10 text-success"
                          : edge.approved
                            ? "border-primary/35 bg-primary/10 text-primary"
                            : "border-white/15 bg-white/[0.04] text-white/45",
                      )}
                    >
                      {edge.basis === "explicit" ? "explicit" : edge.approved ? "inferred · approved" : "inferred"}
                    </span>
                    {edge.basis === "inferred" && (
                      <button
                        type="button"
                        onClick={() => toggleApproveEdge(edge.key)}
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-white/15 px-1.5 py-[1px] font-mono text-[8.5px] uppercase text-white/60 hover:border-primary/40 hover:text-primary"
                      >
                        <Check className="h-2.5 w-2.5" />
                        {edge.approved ? "Approved" : "Approve"}
                      </button>
                    )}
                  </div>
                  {edge.reason && (
                    <p className="text-[10px] text-white/45">{edge.reason}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
