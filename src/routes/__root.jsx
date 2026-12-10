import { createRootRouteWithContext, HeadContent, Outlet, Scripts, ScrollRestoration } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import PageTransition from "@/components/PageTransition";
import TargetCursor from "@/components/ui/TargetCursor";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

export const Route = createRootRouteWithContext()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Brief Ready — AI-Powered Project Brief Analysis & Risk Assessment" },
      { name: "description", content: "Transform vague client messages into verified project scopes with AI-powered analysis. Get instant risk scores, requirements extraction, and actionable questions. Built for founders, agencies, and consultants who need clarity before the kickoff call." },
      { name: "keywords", content: "project brief analysis, client requirements, scope verification, risk assessment, AI brief analyzer, project scoping tool, requirements extraction, stakeholder questions, project planning, brief validation, scope clarity, client communication" },
      { name: "author", content: "Brief Ready" },
      { name: "theme-color", content: "#ff6b35" },
      // Open Graph
      { property: "og:title", content: "Brief Ready — AI-Powered Project Brief Analysis" },
      { property: "og:description", content: "Turn vague client messages into verified project scopes. AI-powered analysis, risk scoring, and actionable questions." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-image.png" },
      { property: "og:site_name", content: "Brief Ready" },
      // Twitter Card
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Brief Ready — AI-Powered Project Brief Analysis" },
      { name: "twitter:description", content: "Transform vague client messages into verified project scopes with AI-powered analysis and risk assessment." },
      { name: "twitter:image", content: "/og-image.png" },
      { name: "twitter:creator", content: "@briefready" },
      // Additional SEO
      { name: "robots", content: "index, follow" },
      { name: "language", content: "English" },
      { name: "revisit-after", content: "7 days" },
      // Canonical URL
      { property: "og:url", content: "https://briefready.base44.app" },
    ],
    links: [
      { rel: "canonical", href: "https://briefready.base44.app" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter+Tight:ital,wght@0,100..900;1,100..900&family=JetBrains+Mono:ital,wght@0,100..800;1,100..800&family=Playfair+Display:ital,wght@0,400..900;1,400..900&display=swap",
      },
    ],
  }),
  errorComponent: (props) => (
    <RootDocument><DefaultCatchBoundary {...props} /></RootDocument>
  ),
  notFoundComponent: () => <NotFound />,
  component: RootComponent,
});

function RootComponent() {
  useKeyboardShortcuts();

  return (
    <RootDocument>
      <AuthProvider>
        <Outlet />
        <PageTransition />
      </AuthProvider>
      {/* Custom cursor — orange brackets, white dot, works on all pages */}
      <TargetCursor
        spinDuration={2}
        hideDefaultCursor
        parallaxOn
        cursorColor="#ff6b35"
        dotSize={4}
        size={36}
        cornerSize={12}
        thickness={2.5}
        blendMode="normal"
      />
    </RootDocument>
  );
}

function RootDocument({ children }) {
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": "Brief Ready",
    "url": "https://briefready.base44.app",
    "description": "Transform vague client messages into verified project scopes with AI-powered analysis. Get instant risk scores, requirements extraction, and actionable questions.",
    "applicationCategory": "BusinessApplication",
    "operatingSystem": "Web",
    "offers": { "@type": "Offer", "price": "0" },
    "featureList": [
      "AI-powered brief analysis",
      "Risk assessment and scoring",
      "Requirements extraction",
      "Clarifying questions generation",
      "Project scope verification"
    ],
    "keywords": "project brief analysis, scope verification, risk assessment, AI brief analyzer"
  });

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      </head>
      <body data-react-root>
        {children}
        <Toaster theme="dark" richColors position="bottom-right" />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
