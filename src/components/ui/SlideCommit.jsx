import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import { CheckCircle } from "lucide-react";
import "./SlideCommit.css";

/**
 * SlideCommit – Slide-to-open interaction component
 * Props:
 * - label: Text shown before slide (default: "Slide to open")
 * - doneLabel: Text shown after completion (default: "Opened")
 * - onCommit: Callback fired when slide completes
 * - onReset: Callback fired when auto-reset completes (parent should set isActive=false)
 * - isActive: Whether this slide is currently active
 * - disabled: Disabled state
 * - className: Additional CSS classes
 * - autoResetDelay: Time in ms before auto-reset (default: 4000)
 */
export default function SlideCommit({
  label = "Slide to open",
  doneLabel = "Opened",
  onCommit,
  onReset,
  isActive = false,
  disabled = false,
  className = "",
  autoResetDelay = 4000,
}) {
  const constraintsRef = useRef(null);
  const dragX = useMotionValue(0);
  const trackWidthRef = useRef(0);
  // "done" drives both the CSS class and the locked state — always in sync with isActive
  const [done, setDone] = useState(false);
  const autoResetTimerRef = useRef(null);

  // ── measure track on mount so the initial snap works correctly ──────────────
  useEffect(() => {
    if (constraintsRef.current) {
      trackWidthRef.current = constraintsRef.current.offsetWidth - 48; // 44px handle + 2px*2 padding
    }
  }, []);

  // ── sync done state with isActive prop ─────────────────────────────────────
  // Only snap to end when isActive transitions false→true.
  // When the slider auto-resets visually, done becomes false but isActive stays
  // true — we must NOT re-snap in that case, hence the ref guard.
  const prevIsActiveRef = useRef(false);
  useEffect(() => {
    const wasActive = prevIsActiveRef.current;
    prevIsActiveRef.current = isActive;

    if (isActive && !wasActive) {
      // Parent just activated us — snap handle to end
      setDone(true);
      animate(dragX, trackWidthRef.current || 200, {
        type: "spring",
        stiffness: 400,
        damping: 30,
      });
    }

    if (!isActive && done) {
      // Parent reset us externally — animate back and clear done
      animate(dragX, 0, {
        type: "spring",
        stiffness: 300,
        damping: 28,
      }).then(() => setDone(false));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  // ── auto-reset after delay (visual only — does NOT change isActive/activeType) ──
  useEffect(() => {
    if (!done || autoResetDelay <= 0) return;

    autoResetTimerRef.current = setTimeout(() => {
      // Animate handle back to start position
      animate(dragX, 0, {
        type: "spring",
        stiffness: 300,
        damping: 28,
      }).then(() => {
        // Clear the done visual state so the slider looks idle again
        setDone(false);
        // Notify parent if it wants to know (optional — questions page doesn't use this)
        onReset?.();
      });
    }, autoResetDelay);

    return () => clearTimeout(autoResetTimerRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  // ── drag handlers ───────────────────────────────────────────────────────────
  const handleDragStart = () => {
    if (constraintsRef.current) {
      trackWidthRef.current = constraintsRef.current.offsetWidth - 48;
    }
  };

  const handleDragEnd = () => {
    const current = dragX.get();
    const max = trackWidthRef.current;
    const threshold = max * 0.75;

    if (current >= threshold) {
      animate(dragX, max, { type: "spring", stiffness: 400, damping: 30 });
      setDone(true);
      setTimeout(() => onCommit?.(), 200);
    } else {
      animate(dragX, 0, { type: "spring", stiffness: 400, damping: 30 });
    }
  };

  const progress = useTransform(dragX, [0, trackWidthRef.current || 100], [0, 1]);
  const labelOpacity = useTransform(progress, [0, 0.45], [1, 0]);
  const doneOpacity = useTransform(progress, [0.7, 1], [0, 1]);

  return (
    <div className={`slide-commit ${done ? "done" : ""} ${disabled ? "disabled" : ""} ${className}`}>
      <div ref={constraintsRef} className="slide-commit-track">
        {/* Idle label */}
        <motion.div className="slide-commit-label" style={{ opacity: labelOpacity }}>
          {label}
        </motion.div>

        {/* Done label */}
        <motion.div className="slide-commit-done-label" style={{ opacity: doneOpacity }}>
          <CheckCircle className="slide-commit-check-icon" />
          {doneLabel}
        </motion.div>

        {/* Draggable handle */}
        <motion.div
          className="slide-commit-handle"
          drag={disabled || done ? false : "x"}
          dragConstraints={constraintsRef}
          dragElastic={0}
          dragMomentum={false}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          style={{ x: dragX }}
        >
          <svg className="slide-commit-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </motion.div>
      </div>
    </div>
  );
}
