"use client";

import { useEffect, useState } from "react";
import PpgLoader from "./ppg-loader";

export default function PpgInitialLoader({ brandName = "", logo = "" }: { brandName?: string; logo?: string }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setVisible(false), reducedMotion ? 180 : 720);
    return () => window.clearTimeout(timer);
  }, []);

  return visible ? <PpgLoader intro brandName={brandName} logo={logo} /> : null;
}
