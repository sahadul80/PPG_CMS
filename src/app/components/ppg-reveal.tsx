"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

type RevealDirection = "up" | "left" | "right" | "fade";

/**
 * Progressive-enhancement reveal wrapper.
 *
 * Important: the element is visible in server HTML and remains visible when
 * IntersectionObserver is unavailable, when hydration fails, or when the
 * observed section is taller than the viewport. The observer only adds a
 * lightweight entrance animation; it never controls content visibility.
 */
export default function PpgReveal({
  children,
  className = "",
  delay = 0,
  direction = "up",
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: RevealDirection;
  ariaLabel?: string;
}) {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // Do not hide content while waiting for an observer callback.
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      element.classList.add("ppg-reveal-visible");
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        element.classList.add("ppg-reveal-visible");
        observer.unobserve(element);
        break;
      }
    }, {
      // Threshold zero means even very tall sections can trigger as soon as
      // a small part enters the viewport. Their content is visible regardless.
      threshold: 0,
      rootMargin: "0px 0px 0px 0px",
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const directionOffset = direction === "left"
    ? { x: "-16px", y: "0px" }
    : direction === "right"
      ? { x: "16px", y: "0px" }
      : direction === "fade"
        ? { x: "0px", y: "0px" }
        : { x: "0px", y: "18px" };

  const style = {
    "--ppg-reveal-x": directionOffset.x,
    "--ppg-reveal-y": directionOffset.y,
    "--ppg-reveal-delay": `${Math.max(0, delay)}s`,
  } as CSSProperties;

  return (
    <div
      ref={elementRef}
      className={`ppg-reveal-safe ${className}`.trim()}
      aria-label={ariaLabel}
      style={style}
    >
      {children}
    </div>
  );
}
