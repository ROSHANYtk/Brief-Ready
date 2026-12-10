import { createFileRoute } from "@tanstack/react-router";
import FindingsView from "@/components/workspace/FindingsView";
import { useBrief } from "@/lib/briefContext";

export const Route = createFileRoute("/_authed/briefs/$briefId/")({
  ssr: false,
  component: FindingsPage,
});

function FindingsPage() {
  const { brief, updateBrief, saveBriefNow } = useBrief();
  const { briefId } = Route.useParams();

  return <FindingsView brief={brief} updateBrief={updateBrief} saveBriefNow={saveBriefNow} briefId={briefId} />;
}