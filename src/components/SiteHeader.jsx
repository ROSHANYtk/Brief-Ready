import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/questions", label: "Questions" },
  { to: "/guide", label: "Guide" },
];

function initials(user) {
  const source = String(user?.full_name || user?.email || "").trim();
  if (!source) return "·";
  return source.split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

// ── 4-block logo ──────────────────────────────────────────────────────────────
// At rest: 4 squares sit in a 2×2 grid with a 3px gap.
// On hover: each square moves to its own corner (top-left, top-right, etc.)
// and lights up, then springs back on mouse-leave.
function BlockLogo() {
  return (
    <span
      className="logo-grid relative grid h-7 w-7 grid-cols-2 gap-[3px]"
      aria-hidden="true"
    >
      {/* top-left */}
      <span className="logo-block logo-block--tl rounded-[3px] bg-primary/70" />
      {/* top-right */}
      <span className="logo-block logo-block--tr rounded-[3px] bg-white/30" />
      {/* bottom-left */}
      <span className="logo-block logo-block--bl rounded-[3px] bg-white/30" />
      {/* bottom-right */}
      <span className="logo-block logo-block--br rounded-[3px] bg-primary" />
    </span>
  );
}

// ── Animated wordmark ─────────────────────────────────────────────────────────
// A diagonal stripe of orange-to-white colour sweeps across the text on a loop.
function BriefReadyWordmark() {
  return (
    <span className="wordmark-gradient font-pricedown text-[18px] font-black tracking-tight">
      Brief Ready
    </span>
  );
}

export default function SiteHeader() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, logout } = useAuth();

  const handleAnalyzeBrief = (e) => {
    e.preventDefault();
    // If on homepage, scroll to IntakeForm
    if (pathname === "/") {
      const intakeForm = document.querySelector("#intake-form");
      if (intakeForm) {
        intakeForm.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else {
      // If on other page, navigate to home and scroll after navigation
      window.location.href = "/#intake-form";
    }
  };

  return (
    <>
      {/* Inject keyframe styles once */}
      <style>{`
        /* ── Wordmark gradient sweep ── */
        @keyframes brand-sweep {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center;  }
        }
        .wordmark-gradient {
          background: linear-gradient(
            105deg,
            #f4f1ec 0%,
            #f4f1ec 30%,
            #ff780a 44%,
            #fff8f0 50%,
            #ff780a 56%,
            #f4f1ec 70%,
            #f4f1ec 100%
          );
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: brand-sweep 3.6s linear infinite;
        }

        /* ── 4-block logo open/close ── */
        .logo-block {
          transition: transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1),
                      background-color 0.22s ease;
        }
        /* hover: each block drifts to its corner */
        .logo-grid:hover .logo-block--tl { transform: translate(-3px, -3px); background-color: #ff780a; }
        .logo-grid:hover .logo-block--tr { transform: translate( 3px, -3px); background-color: rgba(255,255,255,0.75); }
        .logo-grid:hover .logo-block--bl { transform: translate(-3px,  3px); background-color: rgba(255,255,255,0.75); }
        .logo-grid:hover .logo-block--br { transform: translate( 3px,  3px); background-color: #ff780a; }
      `}</style>

      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:h-16 sm:flex-nowrap sm:px-5 sm:py-0">

          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <BlockLogo />
            <BriefReadyWordmark />
          </Link>

          <nav className="order-3 flex w-full min-w-0 items-center gap-0.5 overflow-x-auto sm:order-none sm:w-auto">
            {NAV.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "whitespace-nowrap rounded-full px-2.5 py-2 text-[12.5px] transition-colors",
                    active
                      ? "bg-white/[0.09] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleAnalyzeBrief}
              className="group hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[13px] font-medium transition-all duration-200 hover:border-primary/40 hover:bg-primary/10 hover:text-primary sm:inline-flex"
            >
              Analyze a brief
              <span className="text-[11px] text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary">
                →
              </span>
            </button>

            {user && (
              <button
                type="button"
                onClick={() => logout()}
                title={`Signed in as ${user.email || user.full_name || "you"} · sign out`}
                className="group flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] p-1 pr-2.5 transition-colors hover:border-white/25"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/[0.08] font-heading text-[10px] font-semibold text-foreground/80">
                  {initials(user)}
                </span>
                <LogOut className="h-3 w-3 text-muted-foreground transition-colors group-hover:text-foreground" />
              </button>
            )}
          </div>

        </div>
      </header>
    </>
  );
}
