import { Link, useRouterState } from "@tanstack/react-router";
import AuroraBackground from "@/components/glass/AuroraBackground";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/questions", label: "Questions" },
  { to: "/guide", label: "Guide" },
];

const ADMIN_NAV = { to: "/admin", label: "Admin" };

export default function AppShell({ eyebrow, title, description, actions, children }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user } = useAuth();
  const items = isAdmin(user) ? [...NAV, ADMIN_NAV] : NAV;

  return (
    <div className="relative min-h-screen">
      <AuroraBackground />

      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:h-16 sm:flex-nowrap sm:px-5 sm:py-0">
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <span className="relative grid h-7 w-7 grid-cols-2 gap-[3px]">
              <span className="rounded-[3px] bg-white/25 transition-colors group-hover:bg-primary" />
              <span className="rounded-[3px] bg-white/25 transition-colors duration-200 group-hover:bg-white/70" />
              <span className="rounded-[3px] bg-white/25 transition-colors duration-300 group-hover:bg-white/70" />
              <span className="rounded-[3px] bg-primary" />
            </span>
            <span className="font-heading text-[17px] font-semibold tracking-tight">BriefReady</span>
          </Link>

          <nav className="order-3 flex w-full min-w-0 items-center gap-0.5 overflow-x-auto sm:order-none sm:w-auto">
            {items.map((item) => {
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
            <Link
              to="/analyze"
              className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-200 hover:border-primary/40 hover:bg-primary/10 hover:text-primary sm:px-4 sm:py-2 sm:text-[13px]"
            >
              Analyze a brief
              <span className="text-[11px] text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary">
                →
              </span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pb-6 pt-8 sm:px-5">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            {eyebrow && (
              <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
            )}
            {title && (
              <h1 className="mt-1.5 font-heading text-[26px] font-semibold tracking-[-0.03em]">{title}</h1>
            )}
            {description && (
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>

        <main>{children}</main>
      </div>
    </div>
  );
}
