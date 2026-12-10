import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { requireAdmin } from "@/lib/roles";
import AppShell from "@/components/shell/AppShell";
import AccentPicker from "@/components/settings/AccentPicker";
import ExportFormatPicker from "@/components/settings/ExportFormatPicker";
import { DEFAULT_PREFS, applyAccent, readPrefs, writePrefs } from "@/lib/prefs";

export const Route = createFileRoute("/_authed/settings")({
  head: () => ({
    meta: [
      { title: "Settings — BriefReady" },
      { name: "description", content: "Choose your accent theme and the default format briefs copy out in." },
      // Open Graph
      { property: "og:title", content: "Settings — BriefReady" },
      { property: "og:description", content: "Customize your BriefReady workspace settings and preferences." },
      { property: "og:type", content: "website" },
      // Twitter Card
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Settings — BriefReady" },
      { name: "twitter:description", content: "Customize your workspace settings." },
    ],
  }),
  beforeLoad: requireAdmin,
  component: SettingsPage,
});

function SettingsPage() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);

  useEffect(() => {
    setPrefs(readPrefs());
  }, []);

  function update(patch) {
    const next = writePrefs(patch);
    setPrefs(next);
    if (patch.accent) applyAccent(next.accent);
  }

  return (
    <AppShell
      eyebrow="Preferences"
      title="Settings"
      description="Preferences for this device. They apply to every brief you open from here."
    >
      <div className="space-y-3">
        <section className="glass rounded-3xl p-5 sm:p-6">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Accent</p>
          <h2 className="mt-2 font-heading text-lg font-medium">UI theme</h2>
          <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
            The colour that carries buttons, highlights and the risk radar. The workspace stays dark.
          </p>
          <div className="mt-4">
            <AccentPicker value={prefs.accent} onChange={(accent) => update({ accent })} />
          </div>
        </section>

        <section className="glass rounded-3xl p-5 sm:p-6">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Export</p>
          <h2 className="mt-2 font-heading text-lg font-medium">Default export format</h2>
          <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
            What the copy button on a brief puts on your clipboard.
          </p>
          <div className="mt-4">
            <ExportFormatPicker value={prefs.exportFormat} onChange={(exportFormat) => update({ exportFormat })} />
          </div>
        </section>

        <section className="glass-soft flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
          <p className="text-[12px] text-muted-foreground">
            Reset the accent and export format. Briefs and templates are untouched.
          </p>
          <button
            type="button"
            onClick={() => update({ ...DEFAULT_PREFS })}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3.5 py-2 text-[12px] text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to defaults
          </button>
        </section>
      </div>
    </AppShell>
  );
}