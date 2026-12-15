"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, Mail, MessageCircle, Newspaper, Phone, X } from "lucide-react";
import PpgTemplateNewsletterForm from "./template/ppg-template-newsletter-form";
import { dispatchPpgTemplateEvent, PPG_TEMPLATE_EVENTS } from "./template/ppg-template-events";

type Props = { phoneNumber?: string; email?: string; whatsappNumber?: string };

export default function PpgFloatingActions({ phoneNumber = "", email = "", whatsappNumber = "" }: Props) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [contactVisible, setContactVisible] = useState(false);
  const [newsletterOpen, setNewsletterOpen] = useState(false);
  const mainActionRef = useRef<HTMLButtonElement>(null);
  const newsletterWasOpen = useRef(false);

  useEffect(() => {
    const handleScroll = () => setShowTop(window.scrollY > 420);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const contact = document.getElementById("contact") ?? document.querySelector(".ppg-contact-page-section");
    if (!contact || typeof IntersectionObserver === "undefined") {
      setContactVisible(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setContactVisible(entry.isIntersecting), {
      rootMargin: "0px 0px -12% 0px",
      threshold: 0.08,
    });
    observer.observe(contact);
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => { setExpanded(false); setNewsletterOpen(false); }, [pathname]);

  useEffect(() => {
    if (newsletterOpen) { newsletterWasOpen.current = true; return; }
    if (newsletterWasOpen.current) { newsletterWasOpen.current = false; mainActionRef.current?.focus(); }
  }, [newsletterOpen]);

  useEffect(() => {
    if (!newsletterOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setNewsletterOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [newsletterOpen]);

  if (pathname.startsWith("/admin") || pathname.startsWith("/api")) return null;

  return (
    <>
    {newsletterOpen && <div className="ppg-newsletter-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setNewsletterOpen(false); }}>
      <PpgTemplateNewsletterForm onClose={() => setNewsletterOpen(false)} />
    </div>}
    <aside className={`ppg-floating-actions ${contactVisible ? "is-contact-visible" : ""}`} aria-label="Quick contact actions">
      {expanded && (
        <div className="ppg-floating-action-list">
          {whatsappNumber && <a href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hello, I would like to make an enquiry.")}`} target="_blank" rel="noopener noreferrer" className="ppg-floating-action ppg-floating-whatsapp">
            <MessageCircle size={18} /><span><strong>WhatsApp</strong><small>Message our team</small></span>
          </a>}
          {phoneNumber && <a href={`tel:${phoneNumber}`} className="ppg-floating-action">
            <Phone size={18} /><span><strong>Call our team</strong><small>{phoneNumber}</small></span>
          </a>}
          {email && <a href={`mailto:${email}`} className="ppg-floating-action">
            <Mail size={18} /><span><strong>Email us</strong><small>{email}</small></span>
          </a>}
          <button type="button" className="ppg-floating-action ppg-floating-newsletter" onClick={() => { setNewsletterOpen(true); setExpanded(false); dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.newsletterOpen, { source: "floating-actions" }); }}>
            <Newspaper size={18} /><span><strong>Subscribe to updates</strong><small>Occasional news and opportunities</small></span>
          </button>
        </div>
      )}
      <div className="ppg-floating-controls">
        {showTop && !contactVisible && <button type="button" className="ppg-floating-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp size={18} /></button>}
        <button ref={mainActionRef} type="button" className="ppg-floating-main" aria-expanded={expanded} aria-label={expanded ? "Close quick contact options" : "Open quick contact options"} onClick={() => setExpanded((value) => !value)}>
          {expanded ? <X size={21} /> : <MessageCircle size={21} />}
          <span>{expanded ? "Close" : "Talk to us"}</span>
        </button>
      </div>
    </aside>
    </>
  );
}
