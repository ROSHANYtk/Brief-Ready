import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import "./rising-tile.css";

const SPECS = [
  ["Input", "Client message"],
  ["Output", "Verified brief"],
  ["Radar", "Risk score"],
];

export default function RisingTileHero() {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const statusRef = useRef(null);
  const statusTextRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let dispose = () => {};
    let cancelled = false;
    import("./tileScene").then(({ createTileScene }) => {
      if (cancelled) return;
      dispose = createTileScene({
        root,
        canvas,
        statusEl: statusRef.current,
        statusTextEl: statusTextRef.current,
      });
    });
    return () => {
      cancelled = true;
      dispose();
    };
  }, []);

  return (
    <section
      ref={rootRef}
      className="rising-tile"
      aria-labelledby="rt-title"
      style={{
        "--h-pad": "5",
        "--h-pad-y": "4",
        "--h-pad-bp": "12",
        "--t-fluid": "10",
        "--t-fluid-phone": "12.5",
        "--t-weight": "500",
        "--t-track": "-0.045em",
        "--t-lead": "0.88",
        "--t-color": "#f4f1ec",
        "--s-color": "#a9a59e",
        "--e-color": "#ff780a",
        "--rule": "rgba(244,241,236,0.14)",
        "--c-bg": "#ff780a",
        "--c-text": "#0e0e0e",
        "--c-h": "56px",
        "--c-fs": "17px",
        "--c-r": "999px",
        "--strip-gap": "2",
        "--h-glow": "0.7",
        "--h-bg": "#08080a",
      }}
    >
      <canvas ref={canvasRef} className="gl" aria-hidden="true" />
      <div className="hero">
        <div className="hero-top">
          <div className="hero-block tag">
            <p className="eyebrow">BriefReady</p>
            <p className="tagline">Scope intelligence for client work</p>
            <p className="status" aria-live="off" ref={statusRef}>
              <span className="dot" />
              <span className="status-text" ref={statusTextRef}>Standby</span>
            </p>
          </div>
          <dl className="hero-block specs">
            {SPECS.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="hero-bottom">
          <h1 className="hero-block hero-title" id="rt-title">
            <span className="l1 font-pricedown">Vague in.</span>
            <span className="l2">Verified out.</span>
          </h1>
          <Link className="hero-block cta" to="/analyze">
            <span className="cta-text">Analyze a brief</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
