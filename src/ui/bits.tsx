import { useEffect, useRef } from "react";
import { FLOWER_SRC } from "../scene/art";

/** A number that rolls to its new value. */
export function Glide({ value, suffix = "", className }: { value: number; suffix?: string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const from = shown.current;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 480);
      shown.current = from + (value - from) * (1 - (1 - k) ** 3);
      if (el.current) el.current.textContent = Math.round(shown.current).toLocaleString("en") + suffix;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, suffix]);
  return (
    <span ref={el} className={className}>
      {Math.round(shown.current).toLocaleString("en") + suffix}
    </span>
  );
}

/** One to three lotuses for how clear you left the water. */
export function Lotuses({ count, size }: { count: number; size: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${count} of 3 lotuses`}>
      {[0, 1, 2].map((i) => (
        <img
          key={i}
          src={FLOWER_SRC["lotus-pink"]}
          alt=""
          draggable={false}
          style={{ width: size, marginLeft: i ? size * -0.06 : 0, opacity: i < count ? 1 : 0.34, filter: i < count ? undefined : "grayscale(1) brightness(.75)" }}
        />
      ))}
    </span>
  );
}

const PATHS = {
  back: "M14.5 5.5 8 12l6.5 6.5",
  pause: "M8.5 6v12M15.5 6v12",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
  close: "M6.5 6.5l11 11m0-11-11 11",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
