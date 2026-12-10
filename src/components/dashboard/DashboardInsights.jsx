import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, Clock } from "lucide-react";

export function DashboardInsights({ briefs }) {
  const insights = useMemo(() => {
    if (!briefs || briefs.length === 0) {
      return {
        totalBriefs: 0,
        completionRate: 0,
        avgTimeToComplete: 0,
        highRiskCount: 0,
        recentTrend: "neutral",
        recommendations: [],
      };
    }

    // Calculate metrics
    const total = briefs.length;
    const completed = briefs.filter((b) => b.status === "approved").length;
    const inReview = briefs.filter((b) => b.status === "review").length;
    const draft = briefs.filter((b) => b.status === "draft").length;
    const highRisk = briefs.filter((b) => {
      const score = b.risk?.score ?? 0;
      return score >= 60;
    }).length;

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Real average elapsed days from created_date to approved_at for approved briefs
    const approvedDurations = briefs
      .filter((b) => b.status === "approved" && b.created_date && b.approved_at)
      .map((b) => Math.max(0, (new Date(b.approved_at).getTime() - new Date(b.created_date).getTime()) / 86400000))
      .filter((d) => Number.isFinite(d));
    const avgTimeToComplete =
      approvedDurations.length > 0
        ? Number((approvedDurations.reduce((s, d) => s + d, 0) / approvedDurations.length).toFixed(1))
        : 0;

    // Determine trend
    const recentBriefs = briefs.slice(0, Math.min(5, total));
    const completedRecent = recentBriefs.filter((b) => b.status === "approved").length;
    const recentCompletionRate = recentBriefs.length > 0 ? completedRecent / recentBriefs.length : 0;
    const recentTrend = recentCompletionRate > 0.6 ? "up" : recentCompletionRate < 0.4 ? "down" : "neutral";

    // Generate recommendations
    const recommendations = [];
    if (draft > 3) {
      recommendations.push({
        type: "action",
        icon: Clock,
        message: `You have ${draft} drafts waiting. Consider reviewing them soon.`,
      });
    }
    if (highRisk > 0) {
      recommendations.push({
        type: "warning",
        icon: AlertTriangle,
        message: `${highRisk} ${highRisk === 1 ? "brief has" : "briefs have"} high risk indicators. Review carefully.`,
      });
    }
    if (inReview > 2) {
      recommendations.push({
        type: "info",
        icon: CheckCircle2,
        message: `${inReview} briefs in review. Great momentum!`,
      });
    }
    if (completionRate > 80) {
      recommendations.push({
        type: "success",
        icon: TrendingUp,
        message: `${completionRate}% completion rate - excellent work!`,
      });
    }

    return {
      totalBriefs: total,
      completionRate,
      avgTimeToComplete,
      highRiskCount: highRisk,
      recentTrend,
      recommendations,
      breakdown: { completed, inReview, draft },
    };
  }, [briefs]);

  if (insights.totalBriefs === 0) {
    return null;
  }

  const TrendIcon = insights.recentTrend === "up" ? TrendingUp : insights.recentTrend === "down" ? TrendingDown : Clock;
  const trendColor =
    insights.recentTrend === "up"
      ? "text-green-500"
      : insights.recentTrend === "down"
        ? "text-orange-500"
        : "text-muted-foreground";

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* Completion Rate */}
      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
          <TrendIcon className={`h-4 w-4 ${trendColor}`} />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{insights.completionRate}%</div>
          <p className="text-xs text-muted-foreground">
            {insights.breakdown.completed} of {insights.totalBriefs} approved
          </p>
        </CardContent>
      </Card>

      {/* Avg Time */}
      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Avg. Time</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{insights.avgTimeToComplete}d</div>
          <p className="text-xs text-muted-foreground">To complete briefs</p>
        </CardContent>
      </Card>

      {/* In Review */}
      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">In Review</CardTitle>
          <CheckCircle2 className="h-4 w-4 text-blue-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{insights.breakdown.inReview}</div>
          <p className="text-xs text-muted-foreground">Awaiting approval</p>
        </CardContent>
      </Card>

      {/* High Risk */}
      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">High Risk</CardTitle>
          <AlertTriangle className="h-4 w-4 text-orange-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{insights.highRiskCount}</div>
          <p className="text-xs text-muted-foreground">Requires attention</p>
        </CardContent>
      </Card>

      {/* Recommendations - Full Width */}
      {insights.recommendations.length > 0 && (
        <Card className="glass-card md:col-span-2 lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Insights & Recommendations</CardTitle>
            <CardDescription>Based on your recent brief activity</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {insights.recommendations.map((rec, i) => {
                const Icon = rec.icon;
                const badgeVariant =
                  rec.type === "warning" ? "destructive" : rec.type === "success" ? "default" : "secondary";
                return (
                  <div key={i} className="flex items-start gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="text-sm text-foreground/90">{rec.message}</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
