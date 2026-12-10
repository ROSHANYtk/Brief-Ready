import { createFileRoute } from "@tanstack/react-router";
import SiteHeader from "@/components/SiteHeader";
import RisingTileHero from "@/components/hero/RisingTileHero";
import HowItWorks from "@/components/HowItWorks";
import IntakeForm from "@/components/IntakeForm";
import RecentBriefs from "@/components/RecentBriefs";

export const Route = createFileRoute("/_authed/analyze")({
  head: () => ({
    meta: [
      { title: "Analyze a brief — BriefReady" },
      {
        name: "description",
        content:
          "Paste a client message and get verified requirements, a rules-based risk score, a scope brief and the exact questions to ask.",
      },
    ],
  }),
  component: AnalyzePage,
});

function AnalyzePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <RisingTileHero />
        <HowItWorks />
        <IntakeForm />
        <RecentBriefs />
      </main>
      <footer className="border-t border-white/[0.07]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/30">
            BriefReady — verified scope before the kickoff call
          </p>
          <p className="text-[12px] text-muted-foreground">Built for founders shipping their first product.</p>
        </div>
      </footer>
    </div>
  );
}
