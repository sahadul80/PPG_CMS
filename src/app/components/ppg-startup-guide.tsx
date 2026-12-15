"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Check, Compass, FileText, Globe2, HandHeart, Mail, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const publicSteps: { title: string; body: string; icon: LucideIcon; eyebrow: string }[] = [
  { title: "Explore our services", body: "Browse our recruitment, temporary staffing, commercial cleaning, business support and visa processing services. On a phone, swipe sideways through the service cards to see the full range. Use the header control to change the colour theme.", icon: BriefcaseBusiness, eyebrow: "01 · SERVICES" },
  { title: "Find visa information", body: "Open Visa Processing for service information, document guidance and the next steps available for your enquiry. Requirements vary by destination and application type.", icon: Globe2, eyebrow: "02 · VISA SUPPORT" },
  { title: "Explore opportunities", body: "Visit Jobs or Careers to review current vacancies. When a role is open, follow its application instructions and submit your details through the secure form.", icon: Compass, eyebrow: "03 · OPPORTUNITIES" },
  { title: "Contact the right team", body: "Choose the relevant enquiry topic and share the details our team needs to respond. You can also use the published email and telephone details for direct contact.", icon: Mail, eyebrow: "04 · CONTACT" },
];

const cmsSteps: { title: string; body: string; icon: LucideIcon; eyebrow: string }[] = [
  { title: "Welcome to your CMS", body: "This is the new People Pulse Global administration system. The CMS is the control centre for your website. Start with Overview, then use the grouped sidebar to manage pages, content, navigation, recruitment, enquiries and site-wide settings. Changes are stored in the connected MySQL database.", icon: Compass, eyebrow: "01 · ADMIN OVERVIEW" },
  { title: "Manage pages and website content", body: "Page Builder edits each page section, its content, layout, responsive behaviour and SEO settings. Site Content manages reusable records such as services, news and other collections. Preview changes, save drafts, then publish when ready.", icon: FileText, eyebrow: "02 · CONTENT & PAGES" },
  { title: "Manage the company profile and navigation", body: "Use Company Portfolio and Website Essentials for organisation details, contact information, locations and media. Navigation and Footer control menus and footer links. Settings contains website identity, visibility, theme typography and CMS user access.", icon: Globe2, eyebrow: "03 · WEBSITE SETTINGS" },
  { title: "Manage recruitment", body: "Create and publish vacancies, configure application fields, review candidate submissions and manage recruitment workflows. Uploaded resumes are stored through the configured private MySQL media storage.", icon: BriefcaseBusiness, eyebrow: "04 · RECRUITMENT" },
  { title: "Handle website enquiries", body: "Open Communication → Enquiries to review and respond to website submissions. Use Site configuration to switch between Live Mode and Parking Mode; the CMS stays accessible while the public site is parked. Always review the live website after publishing.", icon: Mail, eyebrow: "05 · ENQUIRIES" },
];

export default function PpgStartupGuide({ kind, reopenToken = 0, brandName = "People Pulse Global Ltd", logo = "/img/ppg_logo.png" }: { kind: "site" | "cms"; reopenToken?: number; brandName?: string; logo?: string }) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const steps = kind === "cms" ? cmsSteps : publicSteps;
  const storageKey = kind === "cms" ? "ppg-cms-startup-guide-v2" : "ppg-site-startup-guide-v2";

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) !== "done") {
        setOpen(true);
        setStepIndex(0);
      }
    } catch {
      setOpen(true);
      setStepIndex(0);
    }
  }, [storageKey]);

  useEffect(() => {
    if (reopenToken > 0) {
      setStepIndex(0);
      setOpen(true);
    }
  }, [reopenToken]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") complete();
      if (event.key === "ArrowRight") setStepIndex((index) => Math.min(index + 1, steps.length - 1));
      if (event.key === "ArrowLeft") setStepIndex((index) => Math.max(index - 1, 0));
    };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
    // complete is intentionally local to this modal lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, steps.length]);

  function complete() {
    try { window.localStorage.setItem(storageKey, "done"); } catch { /* Continue without persistence. */ }
    setOpen(false);
  }

  if (!open) return null;
  const current = steps[stepIndex];
  const Icon = current.icon;

  return (
    <div className={`ppg-guide-backdrop ppg-guide-${kind}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) complete(); }}>
      <section className="ppg-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="ppg-guide-title">
        <button type="button" className="ppg-guide-close" onClick={complete} aria-label="Close guide"><X size={19} /></button>
        <div className="ppg-guide-brand">{logo && <img src={logo} alt="" />}<span><strong>{brandName}</strong><small>{kind === "cms" ? "CMS QUICK START" : "WELCOME GUIDE"}</small></span></div>
        <div className="ppg-guide-progress" aria-label={`Step ${stepIndex + 1} of ${steps.length}`}>{steps.map((item, index) => <span key={item.eyebrow} className={index <= stepIndex ? "is-complete" : ""} />)}</div>
        <div className="ppg-guide-content" key={current.eyebrow}>
          <span className="ppg-guide-eyebrow">{current.eyebrow}</span>
          <span className="ppg-guide-icon"><Icon size={27} /></span>
          <h2 id="ppg-guide-title">{current.title}</h2>
          <p>{current.body}</p>
        </div>
        <div className="ppg-guide-footer">
          <button type="button" className="ppg-guide-skip" onClick={complete}>Skip guide</button>
          <div className="ppg-guide-actions">
            {stepIndex > 0 && <button type="button" className="ppg-guide-back" onClick={() => setStepIndex((index) => Math.max(0, index - 1))}><ArrowLeft size={16} /> Back</button>}
            {stepIndex < steps.length - 1 ? <button type="button" className="ppg-guide-next" onClick={() => setStepIndex((index) => Math.min(steps.length - 1, index + 1))}>Next <ArrowRight size={16} /></button> : <button type="button" className="ppg-guide-next" onClick={complete}>Get started <Check size={16} /></button>}
          </div>
        </div>
        <div className="ppg-guide-step-count">{String(stepIndex + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}</div>
      </section>
    </div>
  );
}
