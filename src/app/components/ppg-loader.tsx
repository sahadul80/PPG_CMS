"use client";

import Image from "next/image";
import { normalizeMediaSrc } from '@cms-kit/core/mediaUrl';

export default function PpgLoader({ label = "Preparing your experience", intro = false, brandName = "", logo = "" }: { label?: string; intro?: boolean; brandName?: string; logo?: string }) {
  return (
    <div className={`ppg-loader-screen ${intro ? "is-intro" : ""}`} role="status" aria-live="polite" aria-label={label}>
      <div className="ppg-loader-pattern" aria-hidden="true" />
      <div className="ppg-loader-content">
        <div className="ppg-loader-emblem">
          <span className="ppg-loader-ring ppg-loader-ring-one" />
          <span className="ppg-loader-ring ppg-loader-ring-two" />
          {logo && <Image src={normalizeMediaSrc(logo)} alt={brandName} width={88} height={88} priority unoptimized />}
        </div>
        <div className="ppg-loader-wordmark"><strong>{brandName}</strong></div>
        <div className="ppg-loader-track"><span /></div>
        <p>{label}</p>
      </div>
    </div>
  );
}
