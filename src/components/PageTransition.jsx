import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

/*
  Rockstar-style page transition — Rockstar Games logo feel:
  Phase 1 (enter):   Black panel slams up from bottom  — 350ms
  Phase 2 (hold):    "BriefReady" zooms in, gradient sweeps — 600ms hold
  Phase 3 (exit):    Panel slams off top  — 350ms
*/

const ENTER_MS = 350;
const HOLD_MS  = 600;
const EXIT_MS  = 350;
const TOTAL_MS = ENTER_MS + HOLD_MS + EXIT_MS;

export default function PageTransition() {
  const status = useRouterState({ select: (s) => s.status });
  const prevStatus = useRef(status);
  const [phase, setPhase] = useState("idle");
  const timers = useRef([]);

  function clearAll() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  useEffect(() => {
    // Trigger on transition from "idle" → "pending"
    if (prevStatus.current !== "pending" && status === "pending") {
      clearAll();
      setPhase("enter");

      // After enter animation finishes, hold
      timers.current.push(setTimeout(() => setPhase("hold"), ENTER_MS));
      // Start exit
      timers.current.push(setTimeout(() => setPhase("exit"), ENTER_MS + HOLD_MS));
      // Remove overlay
      timers.current.push(setTimeout(() => setPhase("idle"), TOTAL_MS));
    }
    prevStatus.current = status;
  }, [status]);

  // Also clean up if navigation resolves before overlay exits
  useEffect(() => {
    if (status === "idle" && phase === "hold") {
      clearAll();
      setPhase("exit");
      timers.current.push(setTimeout(() => setPhase("idle"), EXIT_MS));
    }
  }, [status, phase]);

  useEffect(() => () => clearAll(), []);

  if (phase === "idle") return null;

  const isExiting = phase === "exit";

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#08080a",
        animation: isExiting
          ? `rt-out ${EXIT_MS}ms cubic-bezier(0.76,0,0.24,1) forwards`
          : `rt-in  ${ENTER_MS}ms cubic-bezier(0.76,0,0.24,1) forwards`,
        pointerEvents: "all",
      }}
    >
      <style>{`
        @keyframes rt-in {
          from { clip-path: inset(100% 0 0 0); }
          to   { clip-path: inset(0% 0 0 0); }
        }
        @keyframes rt-out {
          from { clip-path: inset(0% 0 0 0); }
          to   { clip-path: inset(0 0 100% 0); }
        }
        @keyframes rt-logo-zoom {
          0%   { transform: scale(2.6) translateY(8px); opacity: 0; letter-spacing: 0.25em; }
          55%  { transform: scale(1)   translateY(0);   opacity: 1; letter-spacing: -0.045em; }
          100% { transform: scale(1)   translateY(0);   opacity: 1; letter-spacing: -0.045em; }
        }
        @keyframes rt-sweep {
          0%   { background-position: -300% center; }
          100% { background-position:  300% center; }
        }
        @keyframes rt-line {
          from { transform: scaleX(0); opacity: 0; }
          to   { transform: scaleX(1); opacity: 1; }
        }
        @keyframes rt-sub {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: none; }
        }
      `}</style>

      <div style={{ textAlign: "center", userSelect: "none" }}>

        {/* Top rule */}
        <div style={{
          height: "1px",
          width: "80px",
          background: "#ff780a",
          margin: "0 auto 22px",
          transformOrigin: "left",
          animation: `rt-line ${ENTER_MS * 0.7}ms ${ENTER_MS * 0.3}ms cubic-bezier(0.22,1,0.36,1) both`,
        }} />

        {/* Giant wordmark */}
        <div style={{
          fontFamily: '"Inter Tight","Helvetica Neue",Arial,sans-serif',
          fontWeight: 500,
          fontSize: "clamp(56px, 11vw, 130px)",
          lineHeight: 1,
          letterSpacing: "-0.045em",
          whiteSpace: "nowrap",
          background: "linear-gradient(105deg,#f4f1ec 0%,#f4f1ec 20%,#ff780a 38%,#fff5ee 50%,#ff780a 62%,#f4f1ec 80%,#f4f1ec 100%)",
          backgroundSize: "300% auto",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
          animation: [
            `rt-logo-zoom ${ENTER_MS * 1.1}ms cubic-bezier(0.22,1,0.36,1) both`,
            `rt-sweep 4s linear ${ENTER_MS * 0.4}ms infinite`,
          ].join(", "),
        }}>
          BriefReady
        </div>

        {/* Bottom rule */}
        <div style={{
          height: "1px",
          width: "80px",
          background: "rgba(255,120,10,0.35)",
          margin: "22px auto 0",
          transformOrigin: "right",
          animation: `rt-line ${ENTER_MS * 0.7}ms ${ENTER_MS * 0.4}ms cubic-bezier(0.22,1,0.36,1) both`,
        }} />

        {/* Tagline */}
        <div style={{
          fontFamily: '"JetBrains Mono",ui-monospace,monospace',
          fontSize: "11px",
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          color: "rgba(169,165,158,0.65)",
          marginTop: "20px",
          animation: `rt-sub ${ENTER_MS * 0.6}ms ${ENTER_MS * 0.5}ms ease both`,
        }}>
          Scope intelligence
        </div>

      </div>
    </div>
  );
}
