import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import SiteHeader from "@/components/SiteHeader";
import RisingTileHero from "@/components/hero/RisingTileHero";
import HowItWorks from "@/components/HowItWorks";
import IntakeForm from "@/components/IntakeForm";
import RecentBriefs from "@/components/RecentBriefs";

export const Route = createFileRoute("/_authed/")({
  head: () => ({
    meta: [
      { title: "BriefReady — vague briefs, verified scope" },
      {
        name: "description",
        content:
          "Paste a client message and get verified requirements, a rules-based risk score, a scope brief and the exact questions to ask.",
      },
      // Open Graph
      { property: "og:title", content: "BriefReady — vague briefs, verified scope" },
      { property: "og:description", content: "Turn vague client messages into verified project requirements with AI-powered analysis and risk scoring." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-image.png" },
      // Twitter Card
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "BriefReady — vague briefs, verified scope" },
      { name: "twitter:description", content: "Turn vague client messages into verified project requirements with AI-powered analysis and risk scoring." },
      { name: "twitter:image", content: "/og-image.png" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  // Scroll to intake form if the page was opened with #intake-form hash
  useEffect(() => {
    if (window.location.hash === "#intake-form") {
      // Small delay to let the page render fully before scrolling
      const timer = setTimeout(() => {
        const el = document.querySelector("#intake-form");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, []);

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