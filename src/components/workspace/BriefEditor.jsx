import BriefSection from "./BriefSection";
import EditableList from "./EditableList";
import EditableText from "./EditableText";

export default function BriefEditor({ doc, onChange }) {
  const set = (key, value) => onChange({ ...doc, [key]: value });

  return (
    <div className="space-y-3">
      <BriefSection title="Overview">
        <EditableText value={doc.overview} onChange={(v) => set("overview", v)} rows={4} placeholder="What this engagement is…" />
      </BriefSection>

      <BriefSection title="Goals">
        <EditableList items={doc.goals} onChange={(v) => set("goals", v)} placeholder="Add a goal" />
      </BriefSection>

      <div className="grid gap-3 sm:grid-cols-2">
        <BriefSection title="In scope">
          <EditableList items={doc.scope_in} onChange={(v) => set("scope_in", v)} placeholder="Add included work" />
        </BriefSection>
        <BriefSection title="Out of scope">
          <EditableList items={doc.scope_out} onChange={(v) => set("scope_out", v)} placeholder="Add an exclusion" tone="danger" />
        </BriefSection>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <BriefSection title="Timeline">
          <EditableText value={doc.timeline} onChange={(v) => set("timeline", v)} rows={3} />
        </BriefSection>
        <BriefSection title="Budget">
          <EditableText value={doc.budget} onChange={(v) => set("budget", v)} rows={3} />
        </BriefSection>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <BriefSection title="Assumptions">
          <EditableList items={doc.assumptions} onChange={(v) => set("assumptions", v)} placeholder="Add an assumption" />
        </BriefSection>
        <BriefSection title="Success metrics">
          <EditableList items={doc.success_metrics} onChange={(v) => set("success_metrics", v)} placeholder="Add a metric" />
        </BriefSection>
      </div>
    </div>
  );
}