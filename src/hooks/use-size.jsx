import { useEffect, useRef, useState } from "react";

// Returns { width, height } of the element referenced by `ref`, updated via ResizeObserver.
// Returns null until the first measurement is taken (pre-paint).
export function useSize(ref) {
  const [size, setSize] = useState(null);
  const observerRef = useRef(null);

  useEffect(() => {
    const el = ref?.current;
    if (!el) return;

    const update = (entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    };

    observerRef.current = new ResizeObserver(update);
    observerRef.current.observe(el);

    // Measure immediately so size is available synchronously if already laid out.
    const { width, height } = el.getBoundingClientRect();
    if (width || height) setSize({ width: Math.round(width), height: Math.round(height) });

    return () => {
      observerRef.current?.disconnect();
    };
  }, [ref]);

  return size;
}
