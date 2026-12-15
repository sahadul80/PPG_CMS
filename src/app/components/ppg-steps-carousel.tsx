"use client";

import { useCallback, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Workflow } from "lucide-react";
import type { Operation } from "../lib/cms-types";

type Slide = { operationId: string; operationTitle: string; step: string; index: number; total: number };

export default function PpgStepsCarousel({ operations }: { operations: Operation[] }) {
  const slides: Slide[] = operations.flatMap((operation) => operation.steps.map((step, index) => ({
    operationId: operation.id, operationTitle: operation.title, step, index, total: operation.steps.length,
  })));
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const move = useCallback((direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.querySelector<HTMLElement>(".ppg-steps-slide");
    const distance = firstCard ? firstCard.offsetWidth + 18 : track.clientWidth;
    track.scrollBy({ left: direction * distance, behavior: "smooth" });
  }, []);

  function onScroll() {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".ppg-steps-slide");
    if (!card) return;
    const gap = 18;
    setActiveIndex(Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / (card.offsetWidth + gap)))));
  }

  if (!slides.length) return <div className="ppg-steps-empty">Service delivery steps will appear here when they are configured in the CMS.</div>;

  return (
    <div className="ppg-steps-carousel" aria-label="Service delivery steps">
      <div className="ppg-steps-carousel-toolbar">
        <span><Workflow size={15} /> DELIVERY STEPS <b>{String(activeIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</b></span>
        <div className="ppg-steps-controls">
          <button type="button" onClick={() => move(-1)} disabled={activeIndex === 0} aria-label="Previous step"><ArrowLeft size={17} /></button>
          <button type="button" onClick={() => move(1)} disabled={activeIndex >= slides.length - 1} aria-label="Next step"><ArrowRight size={17} /></button>
        </div>
      </div>
      <div className="ppg-steps-track" ref={trackRef} onScroll={onScroll}>
        {slides.map((slide, index) => (
          <article className="ppg-steps-slide" key={`${slide.operationId}-${index}`}>
            <div className="ppg-steps-slide-top"><span>{String(index + 1).padStart(2, "0")}</span><i>{slide.operationTitle}</i></div>
            <div className="ppg-steps-slide-rule" />
            <h3>{slide.step}</h3>
            <p>Step {slide.index + 1} of {slide.total} in this service workflow.</p>
            <span className="ppg-steps-slide-corner"><Workflow size={20} /></span>
          </article>
        ))}
      </div>
      <div className="ppg-steps-pagination" aria-hidden="true">
        {slides.map((slide, index) => <span key={`${slide.operationId}-dot-${index}`} className={index === activeIndex ? "is-active" : ""} />)}
      </div>
    </div>
  );
}
