import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import AuroraBackground from "@/components/glass/AuroraBackground";
import { CommandPalette } from "@/components/ui/CommandPalette";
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

// ── LiquidNav ────────────────────────────────────────────────────────────────
function LiquidNav({ pathname }) {
  const wrapRef = useRef(null);
  const pillRef = useRef(null);
  const stripRef = useRef(null);       // the shimmer overlay inside the pill
  const dropsRef = useRef([]);
  const linkRefs = useRef({});
  const prevPathRef = useRef(null);

  // Stable ref setter — won't recreate on every render
  const setLinkRef = useCallback((to) => (el) => {
    linkRefs.current[to] = el;
  }, []);

  const getRect = useCallback((to) => {
    const link = linkRefs.current[to];
    const wrap = wrapRef.current;
    if (!link || !wrap) return null;
    const lr = link.getBoundingClientRect();
    const nr = wrap.getBoundingClientRect();
    return { left: lr.left - nr.left, top: lr.top - nr.top, width: lr.width, height: lr.height };
  }, []);

  // Fire the pill strip shimmer: runs 2 seconds after navigation
  const fireStrip = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    // Reset animations
    strip.style.animation = "none";
    void strip.offsetWidth; // reflow
    // Apply both: fade the strip in/out + slide the pseudo-elements
    strip.style.animation = "strip-fade-in 1.4s ease forwards";
    // Also force pseudo-element animation by toggling a class
    strip.classList.remove("strip-running");
    void strip.offsetWidth;
    strip.classList.add("strip-running");
    setTimeout(() => strip.classList.remove("strip-running"), 1500);
  }, []);

  useEffect(() => {
    const pill = pillRef.current;
    const drops = dropsRef.current;
    if (!pill) return;

    const toRect = getRect(pathname);
    if (!toRect) return;

    const prev = prevPathRef.current;
    prevPathRef.current = pathname;

    // ── First load: snap, no animation ──────────────────────────────────────
    if (!prev || prev === pathname) {
      pill.style.transition = "none";
      pill.style.left = `${toRect.left}px`;
      pill.style.top = `${toRect.top}px`;
      pill.style.width = `${toRect.width}px`;
      pill.style.height = `${toRect.height}px`;
      pill.style.borderRadius = "999px";
      pill.style.opacity = "1";
      drops.forEach((d) => { if (d) { d.style.opacity = "0"; } });
      return;
    }

    const fromRect = getRect(prev) || toRect;
    const h = fromRect.height;
    const fromCx = fromRect.left + fromRect.width / 2;
    const toCx = toRect.left + toRect.width / 2;
    const midX = (fromCx + toCx) / 2;
    const cy = fromRect.top + h / 2;
    const goingRight = toCx > fromCx;
    const spring = "cubic-bezier(0.34, 1.56, 0.64, 1)";

    // ── Phase 1 (0–130ms): pill collapses ───────────────────────────────────
    pill.style.transition = "left 0.13s ease-in, width 0.13s ease-in, height 0.13s ease-in, border-radius 0.13s ease-in, top 0.13s ease-in";
    pill.style.left = `${fromCx - h * 0.4}px`;
    pill.style.width = `${h * 0.8}px`;
    pill.style.height = `${h * 0.8}px`;
    pill.style.top = `${fromRect.top + h * 0.1}px`;
    pill.style.borderRadius = "50%";

    // Satellite drops initial position
    const dropConfigs = [
      { dx: goingRight ? -24 : 24, dy: 6,  w: h * 0.45, dh: h * 0.55 },
      { dx: 0,                     dy: 10, w: h * 0.6,  dh: h * 0.5  },
      { dx: goingRight ? 20 : -20, dy: 5,  w: h * 0.38, dh: h * 0.5  },
    ];
    drops.forEach((d, i) => {
      const cfg = dropConfigs[i];
      if (!d || !cfg) return;
      d.style.transition = "none";
      d.style.left = `${fromCx - cfg.w / 2 + cfg.dx * 0.3}px`;
      d.style.top = `${cy - cfg.dh / 2 + cfg.dy * 0.3}px`;
      d.style.width = `${cfg.w}px`;
      d.style.height = `${cfg.dh}px`;
      d.style.opacity = "0";
      d.style.borderRadius = "50%";
    });

    // ── Phase 2 (100–250ms): drops scatter to midpoint ──────────────────────
    setTimeout(() => {
      drops.forEach((d, i) => {
        const cfg = dropConfigs[i];
        if (!d || !cfg) return;
        d.style.transition = `left 0.15s ${spring}, top 0.15s ${spring}, opacity 0.1s ease`;
        d.style.left = `${midX - cfg.w / 2 + cfg.dx}px`;
        d.style.top = `${cy - cfg.dh / 2 + cfg.dy}px`;
        d.style.opacity = "0.75";
      });
    }, 100);

    // ── Phase 3 (280–460ms): travel to target ───────────────────────────────
    setTimeout(() => {
      const easeTravel = "0.18s cubic-bezier(0.4, 0, 0.6, 1)";
      pill.style.transition = `left ${easeTravel}, top ${easeTravel}`;
      pill.style.left = `${toCx - h * 0.4}px`;
      pill.style.top = `${toRect.top + h * 0.1}px`;
      drops.forEach((d, i) => {
        const cfg = dropConfigs[i];
        if (!d || !cfg) return;
        d.style.transition = `left 0.18s ${spring}, top 0.18s ${spring}, opacity 0.12s ease`;
        d.style.left = `${toCx - cfg.w / 2 + cfg.dx}px`;
        d.style.top = `${toRect.top + toRect.height / 2 - cfg.dh / 2 + cfg.dy}px`;
        d.style.opacity = "0.6";
      });
    }, 280);

    // ── Phase 4 (460–600ms): drops absorb, pill expands ─────────────────────
    setTimeout(() => {
      const absorb = `0.14s ${spring}`;
      drops.forEach((d) => {
        if (!d) return;
        d.style.transition = `left ${absorb}, top ${absorb}, width ${absorb}, height ${absorb}, opacity 0.12s ease`;
        d.style.left = `${toCx - h * 0.3}px`;
        d.style.top = `${toRect.top + h * 0.2}px`;
        d.style.width = `${h * 0.6}px`;
        d.style.height = `${h * 0.6}px`;
        d.style.opacity = "0";
      });
      pill.style.transition = `left 0.15s ${spring}, top 0.15s ${spring}, width 0.15s ${spring}, height 0.15s ${spring}, border-radius 0.15s ${spring}`;
      pill.style.left = `${toRect.left}px`;
      pill.style.top = `${toRect.top}px`;
      pill.style.width = `${toRect.width}px`;
      pill.style.height = `${toRect.height}px`;
      pill.style.borderRadius = "999px";
    }, 460);

    // ── Phase 5 (2000ms): 1 gold strip + 1 orange strip run through the pill ─
    // Uses the stripRef span INSIDE the pill — always present regardless of
    // navigation, fires via direct animation property (no class toggling)
    setTimeout(fireStrip, 2000);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div ref={wrapRef} className="liquid-nav-wrap">
      {/* Main glass pill */}
      <span ref={pillRef} className="liquid-pill" aria-hidden="true">
        {/* Strip overlay — always inside the pill, animates on demand */}
        <span ref={stripRef} className="liquid-pill-strip" aria-hidden="true" />
      </span>

      {/* 3 satellite drops */}
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          ref={(el) => { dropsRef.current[i] = el; }}
          className="liquid-drop-sat"
          aria-hidden="true"
        />
      ))}

      {/* Nav links */}
      {NAV.map((item) => {
        const active = pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            ref={setLinkRef(item.to)}
            className={cn(
              "liquid-nav-link",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

export default function AppShell({ eyebrow, title, description, actions, children }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, logout } = useAuth();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const handleAnalyzeBrief = (e) => {
    e.preventDefault();
    if (pathname === "/") {
      const intakeForm = document.querySelector("#intake-form");
      if (intakeForm) {
        intakeForm.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else {
      window.location.href = "/#intake-form";
    }
  };

  useEffect(() => {
    function handleKeyDown(e) {
      const target = e.target;
      const isTyping = target instanceof HTMLInputElement ||
                      target instanceof HTMLTextAreaElement ||
                      target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
        return;
      }
      if (isTyping && e.key !== "Escape") return;
      if ((e.metaKey || e.ctrlKey) && e.key === "n") { e.preventDefault(); window.location.href = "/"; return; }
      if ((e.metaKey || e.ctrlKey) && e.key === "d") { e.preventDefault(); window.location.href = "/dashboard"; return; }
      if ((e.metaKey || e.ctrlKey) && e.key === "q") { e.preventDefault(); window.location.href = "/questions"; return; }
      if (e.key === "/" && !isTyping) { e.preventDefault(); setCommandPaletteOpen(true); return; }
      if (e.key === "Escape") {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true }));
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative min-h-screen">
      <AuroraBackground />
      <CommandPalette open={commandPaletteOpen} setOpen={setCommandPaletteOpen} />

      <style>{`
        /* ── Pricedown wordmark ── */
        @keyframes app-brand-sweep {
          0%   { background-position: -200% center; }
          100% { background-position: 200% center;  }
        }
        .app-wordmark-gradient {
          background: linear-gradient(
            105deg,
            #f4f1ec 0%, #f4f1ec 30%,
            #ff780a 44%, #fff8f0 50%,
            #ff780a 56%, #f4f1ec 70%, #f4f1ec 100%
          );
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: app-brand-sweep 3.6s linear infinite;
        }

        /* ── 4-block logo ── */
        .app-logo-block {
          transition: transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1),
                      background-color 0.22s ease;
        }
        .app-logo-grid:hover .app-logo-block--tl { transform: translate(-3px, -3px); background-color: #ff780a; }
        .app-logo-grid:hover .app-logo-block--tr { transform: translate( 3px, -3px); background-color: rgba(255,255,255,0.75); }
        .app-logo-grid:hover .app-logo-block--bl { transform: translate(-3px,  3px); background-color: rgba(255,255,255,0.75); }
        .app-logo-grid:hover .app-logo-block--br { transform: translate( 3px,  3px); background-color: #ff780a; }

        /* ── Liquid nav ── */
        .liquid-nav-wrap {
          position: relative;
          display: flex;
          align-items: center;
          gap: 2px;
          min-width: 0;
          overflow-x: auto;
        }

        /* Glass pill */
        .liquid-pill {
          position: absolute;
          pointer-events: none;
          z-index: 0;
          border-radius: 999px;
          opacity: 0;
          overflow: hidden;
          background: rgba(255, 255, 255, 0.09);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        }

        /* ── Strip overlay INSIDE the pill ─────────────────────────────────
           1 gold bar + 1 orange bar separated by a gap, translate across once */
        .liquid-pill-strip {
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: inherit;
          overflow: hidden;
          opacity: 0;
        }
        /* The two bars sit inside the strip as ::before and ::after */
        .liquid-pill-strip::before,
        .liquid-pill-strip::after {
          content: "";
          position: absolute;
          top: 0;
          bottom: 0;
          width: 18%;
          transform: translateX(-400%);
        }
        .liquid-pill-strip::before {
          background: #ffd060;   /* gold */
          left: 8%;
        }
        .liquid-pill-strip::after {
          background: #ff7a1a;   /* orange */
          left: 36%;
        }

        @keyframes strip-slide {
          0%   { transform: translateX(-400%); }
          100% { transform: translateX(600%);  }
        }
        @keyframes strip-fade-in {
          0%   { opacity: 0; }
          10%  { opacity: 0.85; }
          80%  { opacity: 0.85; }
          100% { opacity: 0; }
        }
        /* Class toggled on strip to run bars across */
        .liquid-pill-strip.strip-running::before,
        .liquid-pill-strip.strip-running::after {
          animation: strip-slide 1.2s cubic-bezier(0.4, 0, 0.6, 1) forwards;
        }
        .liquid-pill-strip.strip-running::after {
          animation-delay: 0.12s;
        }

        /* Satellite drops */
        .liquid-drop-sat {
          position: absolute;
          pointer-events: none;
          z-index: 0;
          opacity: 0;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.13);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
        }

        /* Nav link text */
        .liquid-nav-link {
          position: relative;
          z-index: 10;
          white-space: nowrap;
          border-radius: 999px;
          padding: 8px 10px;
          font-size: 12.5px;
          transition: color 0.2s ease;
          text-decoration: none;
        }
      `}</style>

      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:h-16 sm:flex-nowrap sm:px-5 sm:py-0">

          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <span className="app-logo-grid relative grid h-7 w-7 grid-cols-2 gap-[3px]" aria-hidden="true">
              <span className="app-logo-block app-logo-block--tl rounded-[3px] bg-primary/70" />
              <span className="app-logo-block app-logo-block--tr rounded-[3px] bg-white/30" />
              <span className="app-logo-block app-logo-block--bl rounded-[3px] bg-white/30" />
              <span className="app-logo-block app-logo-block--br rounded-[3px] bg-primary" />
            </span>
            <span className="app-wordmark-gradient font-pricedown text-[18px] font-black tracking-tight">
              Brief Ready
            </span>
          </Link>

          <LiquidNav pathname={pathname} />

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
