import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, CheckCircle2, AlertTriangle, Clock, TrendingUp } from "lucide-react";

function relativeTime(iso) {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "recently";
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

function getActivityIcon(type) {
  switch (type) {
    case "created":
      return FileText;
    case "approved":
      return CheckCircle2;
    case "risk_detected":
      return AlertTriangle;
    case "in_review":
      return Clock;
    default:
      return TrendingUp;
  }
}

function getActivityColor(type) {
  switch (type) {
    case "created":
      return "text-blue-500";
    case "approved":
      return "text-green-500";
    case "risk_detected":
      return "text-orange-500";
    case "in_review":
      return "text-yellow-500";
    default:
      return "text-muted-foreground";
  }
}

export function ActivityFeed({ briefs, limit = 10 }) {
  const activities = useMemo(() => {
    if (!briefs || briefs.length === 0) return [];

    // Generate activity items from briefs
    const items = [];

    briefs.forEach((brief) => {
      const createdAt = brief.created_date || brief.createdAt || new Date().toISOString();
      const updatedAt = brief.updated_date || brief.updatedAt || createdAt;
      const briefTitle = brief.summary || brief.title || "Untitled Brief";
      const projectType = brief.project_type || brief.projectType;

      // Created activity
      items.push({
        id: `${brief.id}-created`,
        type: "created",
        briefId: brief.id,
        briefTitle,
        projectType,
        timestamp: createdAt,
        message: "Brief created",
      });

      // Status change activities
      if (brief.status === "approved") {
        items.push({
          id: `${brief.id}-approved`,
          type: "approved",
          briefId: brief.id,
          briefTitle,
          projectType,
          timestamp: updatedAt,
          message: "Brief approved",
        });
      } else if (brief.status === "review") {
        items.push({
          id: `${brief.id}-review`,
          type: "in_review",
          briefId: brief.id,
          briefTitle,
          projectType,
          timestamp: updatedAt,
          message: "Moved to review",
        });
      }

      // Risk detection
      const riskScore = brief.risk?.score ?? 0;
      const riskFactors = brief.risk?.factors ?? brief.risks ?? [];
      if (riskScore >= 60 || riskFactors.length > 0) {
        items.push({
          id: `${brief.id}-risk`,
          type: "risk_detected",
          briefId: brief.id,
          briefTitle,
          projectType,
          timestamp: updatedAt,
          message: `${riskFactors.length} ${riskFactors.length === 1 ? "risk" : "risks"} detected (score ${riskScore})`,
        });
      }
    });

    // Sort by timestamp (most recent first) and limit
    return items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, limit);
  }, [briefs, limit]);

  if (activities.length === 0) {
    return null;
  }

  return (
    <Card className="glass-card min-w-0 max-w-full overflow-hidden">
      <CardHeader>
        <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
        <CardDescription>Latest updates across all briefs</CardDescription>
      </CardHeader>
      <CardContent className="min-w-0">
        <div className="min-w-0 space-y-3">
          {activities.map((activity) => {
            const Icon = getActivityIcon(activity.type);
            const iconColor = getActivityColor(activity.type);
            const timeAgo = relativeTime(activity.timestamp);

            return (
              <Link
                key={activity.id}
                to="/briefs/$briefId/brief"
                params={{ briefId: activity.briefId }}
                className="group flex min-w-0 max-w-full items-start gap-3 overflow-hidden rounded-lg border border-white/5 bg-white/[0.02] p-3 transition-colors hover:border-white/10 hover:bg-white/[0.04]"
              >
                <div className={`mt-0.5 shrink-0 rounded-lg bg-white/5 p-2 ${iconColor}`}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                    {activity.briefTitle}
                  </p>
                  <p className="break-words text-xs text-muted-foreground">{activity.message}</p>
                  {activity.projectType && (
                    <Badge variant="secondary" className="mt-1 text-[10px]">
                      {activity.projectType}
                    </Badge>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-muted-foreground">{timeAgo}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
