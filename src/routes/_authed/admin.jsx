import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LayoutTemplate, ShieldAlert, SlidersHorizontal, Users } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import StatTile from "@/components/dashboard/StatTile";
import AdminLinkCard from "@/components/admin/AdminLinkCard";
import { listBriefs } from "@/lib/briefStore";
import { listClients } from "@/lib/clients";
import { listTemplates } from "@/lib/templates";
import { riskLevelMeta } from "@/lib/risk";
import { riskTone } from "@/components/workspace/RiskBadge";
import { requireAdmin } from "@/lib/roles";

export const Route = createFileRoute("/_authed/admin")({
  beforeLoad: requireAdmin,
  head: () => ({
    meta: [
      { title: "Admin — BriefReady" },
      {
        name: "description",
        content: "Workspace management: risk across every brief, intake templates, client profiles and preferences.",
      },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [rows, setRows] = useState({ briefs: [], clients: [], templates: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([listBriefs(), listClients(), listTemplates()])
      .then(([briefs, clients, templates]) => alive && setRows({ briefs, clients, templates }))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const urgent = rows.briefs.filter((brief) =>
    ["high", "critical"].includes(riskLevelMeta(brief.risk?.score ?? 0).level),
  );
  const avg = rows.briefs.length
    ? Math.round(rows.briefs.reduce((total, brief) => total + (brief.risk?.score ?? 0), 0) / rows.briefs.length)
    : 0;

  const cards = [
    {
      to: "/risk-reports",
      icon: ShieldAlert,
      title: "Risk reports",
      copy: "Aggregated scores and the warning signs that keep repeating across your pipeline.",
      meta: `${rows.briefs.length} brief${rows.briefs.length === 1 ? "" : "s"} scored`,
    },
    {
      to: "/templates",
      icon: LayoutTemplate,
      title: "Client templates",
      copy: "Reusable intake structures per project type, ready to send before the kickoff call.",
      meta: `${rows.templates.length} template${rows.templates.length === 1 ? "" : "s"}`,
    },
    {
      to: "/clients",
      icon: Users,
      title: "Client profiles",
      copy: "The founders you work with, their contact details and how they like to be briefed.",
      meta: `${rows.clients.length} client${rows.clients.length === 1 ? "" : "s"}`,
    },
    {
      to: "/settings",
      icon: SlidersHorizontal,
      title: "Preferences",
      copy: "The accent that carries the workspace and the format briefs copy out in.",
      meta: "This device",
    },
  ];

  return (
    <AppShell
      eyebrow="Control room"
      title="Admin"
      description="Only administrators reach this page. Everything here is workspace management rather than a single brief."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Briefs" value={loading ? "—" : rows.briefs.length} hint="Across the workspace" />
        <StatTile
          label="High risk"
          value={loading ? "—" : urgent.length}
          hint={rows.briefs.length ? `Average score ${avg}` : "No briefs yet"}
          color={rows.briefs.length ? riskTone(avg) : undefined}
        />
        <StatTile label="Clients" value={loading ? "—" : rows.clients.length} hint="Saved profiles" />
        <StatTile label="Templates" value={loading ? "—" : rows.templates.length} hint="Reusable intakes" />
      </div>

      <div className="mt-8 flex items-end justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">Management</p>
          <h2 className="mt-1.5 font-heading text-lg font-medium">Everything you run</h2>
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/25">
          {loading ? "loading" : "live"}
        </p>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {cards.map((card) => (
          <AdminLinkCard key={card.to} {...card} />
        ))}
      </div>
    </AppShell>
  );
}