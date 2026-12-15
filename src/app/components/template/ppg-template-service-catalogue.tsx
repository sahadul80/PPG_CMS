"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, Check, Clock3,
  FileCheck2, Globe2, Search, Sparkles, Users, type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import type { ServiceMotionSettings, SectionDesign } from "@cms-kit/core/types/entityType"
import { sectionDesignStyle } from "../../lib/ppg-section-design";
import {
  dispatchPpgTemplateEvent,
  PPG_TEMPLATE_EVENTS,
  type PpgServiceSelectionEvent,
} from "./ppg-template-events";

export type PpgTemplateCatalogueOffering = {
  id: string;
  name: string;
  description?: string;
  tagline?: string;
  category?: string;
  categoryDescription?: string;
  href: string;
};

export type PpgTemplateCatalogueService = {
  id: string;
  name: string;
  description?: string;
  tagline?: string;
  sicCode?: string;
  image?: string;
  imageAlt?: string;
  note?: string;
  features?: string[];
  audiences?: string[];
  processSteps?: string[];
  design?: SectionDesign;
  offerings: PpgTemplateCatalogueOffering[];
};

type WorkflowStep = { label: string; icon: LucideIcon };

const serviceIcons: Record<string, LucideIcon> = {
  "recruitment-employment": Search,
  "temporary-staffing": BriefcaseBusiness,
  "commercial-cleaning": Sparkles,
  "visa-processing": Globe2,
  "community-business-support": Building2,
};

const defaultWorkflows: Record<string, WorkflowStep[]> = {
  "recruitment-employment": [
    { label: "Brief", icon: FileCheck2 }, { label: "Source", icon: Search },
    { label: "Shortlist", icon: Users }, { label: "Place", icon: Check },
  ],
  "temporary-staffing": [
    { label: "Plan", icon: Clock3 }, { label: "Match", icon: Users },
    { label: "Assign", icon: FileCheck2 }, { label: "Support", icon: Check },
  ],
  "commercial-cleaning": [
    { label: "Assess", icon: Search }, { label: "Schedule", icon: Clock3 },
    { label: "Clean", icon: Sparkles }, { label: "Check", icon: Check },
  ],
  "visa-processing": [
    { label: "Documents", icon: FileCheck2 }, { label: "Checklist", icon: Check },
    { label: "Submit", icon: Search }, { label: "Travel", icon: Globe2 },
  ],
  "community-business-support": [
    { label: "Understand", icon: Search }, { label: "Plan", icon: FileCheck2 },
    { label: "Coordinate", icon: Users }, { label: "Review", icon: Check },
  ],
};
const fallbackIcons: LucideIcon[] = [FileCheck2, Search, Users, Check, ArrowRight];

function workflowFor(service: PpgTemplateCatalogueService): WorkflowStep[] {
  if (service.processSteps?.length) {
    return service.processSteps.map((label, index) => ({ label, icon: fallbackIcons[index % fallbackIcons.length] }));
  }
  return defaultWorkflows[service.id] || [
    { label: "Understand", icon: Search }, { label: "Plan", icon: FileCheck2 },
    { label: "Coordinate", icon: Users }, { label: "Deliver", icon: Check },
  ];
}

function groupOfferings(offerings: PpgTemplateCatalogueOffering[]) {
  const groups: Array<{ name: string; description?: string; items: PpgTemplateCatalogueOffering[] }> = [];
  for (const offering of offerings) {
    const name = offering.category?.trim() || "Service areas";
    let group = groups.find((entry) => entry.name === name);
    if (!group) {
      group = { name, description: offering.categoryDescription, items: [] };
      groups.push(group);
    }
    group.items.push(offering);
  }
  return groups;
}

function ProcessFlow({ service }: { service: PpgTemplateCatalogueService }) {
  const reducedMotion = useReducedMotion();
  const steps = useMemo(() => workflowFor(service), [service]);
  const [activeStep, setActiveStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const progress = steps.length > 1 ? activeStep / (steps.length - 1) : 1;
  const active = steps[activeStep] || steps[0];
  const ActiveIcon = active?.icon || Check;

  useEffect(() => {
    setActiveStep(0);
    setPlaying(true);
  }, [service.id]);

  useEffect(() => {
    if (reducedMotion || !playing || steps.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % steps.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [playing, reducedMotion, service.id, steps.length]);

  const chooseStep = useCallback((index: number) => {
    setActiveStep(index);
    setPlaying(false);
    const step = steps[index];
    if (step) {
      dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.processStep, {
        serviceId: service.id,
        stepIndex: index,
        stepLabel: step.label,
      });
    }
  }, [service.id, steps]);

  const progressStyle = { "--p": progress, "--steps": steps.length } as unknown as CSSProperties;

  return (
    <section className="ppg-template-flow" aria-label={`${service.name} delivery workflow`}>
      <div className="ppg-template-flow-head">
        <div>
          <p className="ppg-template-eyebrow"><span aria-hidden="true" /> HOW IT WORKS</p>
          <h3>{service.name}, step by step</h3>
        </div>
        <div className="ppg-template-flow-controls">
          <button type="button" onClick={() => setPlaying((value) => !value)} aria-pressed={playing}>
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" onClick={() => { setActiveStep(0); setPlaying(!reducedMotion); }}>
            Restart
          </button>
        </div>
      </div>

      <div className="ppg-template-flow-track" style={progressStyle}>
        <div className="ppg-template-flow-rail"><i /></div>
        <motion.span className="ppg-template-flow-runner" />
        {steps.map((step, index) => {
          const StepIcon = step.icon;
          return (
            <button
              key={`${service.id}-step-${index}`}
              type="button"
              className={`ppg-template-flow-step${index === activeStep ? " is-active" : ""}${index < activeStep ? " is-done" : ""}`}
              aria-current={index === activeStep ? "step" : undefined}
              onClick={() => chooseStep(index)}
            >
              <span className="ppg-template-flow-node"><StepIcon size={28} strokeWidth={1.8} /></span>
              <span className="ppg-template-flow-label">{step.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${service.id}-${activeStep}`}
          className="ppg-template-flow-card"
          initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.99 }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="ppg-template-flow-big"><ActiveIcon size={27} /></span>
          <strong>{active?.label || "Delivery"}</strong>
          <span className="ppg-template-flow-count">STEP {activeStep + 1} OF {steps.length}</span>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function ServiceArtwork({ service, index }: { service: PpgTemplateCatalogueService; index: number }) {
  const Icon = serviceIcons[service.id] || BriefcaseBusiness;
  const reducedMotion = useReducedMotion();
  const satellites = [Search, Users, Check, Sparkles];
  return (
    <div
      className={`ppg-template-catalogue-art ppg-template-catalogue-art-${index % 4}`}
      data-motion-part="art"
    >
      {service.image ? <img src={service.image} alt={service.imageAlt || service.name} loading="lazy" /> : null}
      <div className="ppg-template-catalogue-art-backdrop" />
      <svg className="ppg-template-catalogue-art-orbit" viewBox="0 0 420 280" aria-hidden="true">
        <ellipse cx="210" cy="140" rx="148" ry="82" fill="none" stroke="currentColor" strokeOpacity=".18" strokeWidth="1.5" strokeDasharray="4 8" />
        <ellipse cx="210" cy="140" rx="105" ry="112" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="1.5" transform="rotate(-26 210 140)" />
        <circle cx="62" cy="140" r="5" fill="currentColor" />
        <circle cx="358" cy="140" r="5" fill="currentColor" />
      </svg>
      <motion.span
        className="ppg-template-catalogue-art-icon"
        animate={reducedMotion ? undefined : { y: [0, -7, 0], rotate: [0, 2, 0] }}
        transition={reducedMotion ? undefined : { duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <Icon size={74} strokeWidth={1.2} />
      </motion.span>
      {satellites.slice(0, 3).map((Satellite, satelliteIndex) => (
        <motion.span
          key={`${service.id}-satellite-${satelliteIndex}`}
          className={`ppg-template-catalogue-art-satellite ppg-template-catalogue-art-satellite-${satelliteIndex + 1}`}
          animate={reducedMotion ? undefined : {
            y: [0, satelliteIndex % 2 ? 7 : -7, 0],
            rotate: [0, satelliteIndex % 2 ? -8 : 8, 0],
          }}
          transition={reducedMotion ? undefined : {
            duration: 3.8 + satelliteIndex * 0.7,
            delay: satelliteIndex * -0.65,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <Satellite size={satelliteIndex === 0 ? 17 : 15} strokeWidth={1.8} />
        </motion.span>
      ))}
      <span className="ppg-template-catalogue-art-mark">{service.sicCode ? `SIC ${service.sicCode}` : `SERVICE 0${index + 1}`}</span>
      <span className="ppg-template-catalogue-art-caption">{service.name}</span>
      <span className="ppg-template-catalogue-art-spark ppg-template-catalogue-art-spark-one" />
      <span className="ppg-template-catalogue-art-spark ppg-template-catalogue-art-spark-two" />
    </div>
  );
}

function OfferingArtwork({
  Icon,
  serviceId,
  categoryIndex,
  offeringIndex,
}: {
  Icon: LucideIcon;
  serviceId: string;
  categoryIndex: number;
  offeringIndex: number;
}) {
  const reducedMotion = useReducedMotion();
  const accents = [Sparkles, Check, ArrowUpRight];
  const Accent = accents[(categoryIndex + offeringIndex) % accents.length];
  return (
    <span
      className={`ppg-template-catalogue-type-art ppg-template-catalogue-type-art-${categoryIndex % 4}`}
      data-service-id={serviceId}
    >
      <span className="ppg-template-catalogue-type-art-number">{String(offeringIndex + 1).padStart(2, "0")}</span>
      <motion.span
        className="ppg-template-catalogue-type-art-orbit"
        animate={reducedMotion ? undefined : { rotate: [0, 360] }}
        transition={reducedMotion ? undefined : { duration: 22 + offeringIndex, repeat: Infinity, ease: "linear" }}
      />
      <motion.span
        className="ppg-template-catalogue-type-art-icon"
        animate={reducedMotion ? undefined : { y: [0, -5, 0], rotate: [0, -3, 0] }}
        transition={reducedMotion ? undefined : { duration: 3.6 + (offeringIndex % 3) * 0.45, repeat: Infinity, ease: "easeInOut" }}
      >
        <Icon size={categoryIndex === 0 ? 35 : 29} strokeWidth={1.65} />
      </motion.span>
      <motion.span
        className="ppg-template-catalogue-type-art-accent"
        animate={reducedMotion ? undefined : { scale: [0.8, 1.16, 0.8], opacity: [0.45, 1, 0.45] }}
        transition={reducedMotion ? undefined : { duration: 2.8, delay: offeringIndex * -0.14, repeat: Infinity, ease: "easeInOut" }}
      ><Accent size={14} /></motion.span>
      <span className="ppg-template-catalogue-type-art-corner ppg-template-catalogue-type-art-corner-one" />
      <span className="ppg-template-catalogue-type-art-corner ppg-template-catalogue-type-art-corner-two" />
    </span>
  );
}

function ServiceCategoryTabs({
  service,
  groups,
}: {
  service: PpgTemplateCatalogueService;
  groups: ReturnType<typeof groupOfferings>;
}) {
  const reducedMotion = useReducedMotion();
  const generatedId = useId().replace(/:/g, "");
  const groupSignature = groups.map((group) => group.name).join("|");
  const [activeCategory, setActiveCategory] = useState(0);
  const selectedIndex = Math.min(activeCategory, Math.max(0, groups.length - 1));
  const selectedGroup = groups[selectedIndex];

  useEffect(() => {
    setActiveCategory(0);
  }, [service.id, groupSignature]);

  const selectRelativeTab = (event: ReactKeyboardEvent<HTMLButtonElement>, direction: "next" | "previous" | "first" | "last") => {
    let nextIndex = selectedIndex;
    if (direction === "next") nextIndex = (selectedIndex + 1) % groups.length;
    if (direction === "previous") nextIndex = (selectedIndex - 1 + groups.length) % groups.length;
    if (direction === "first") nextIndex = 0;
    if (direction === "last") nextIndex = groups.length - 1;
    event.preventDefault();
    setActiveCategory(nextIndex);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role=tab]");
    tabs?.[nextIndex]?.focus();
  };

  if (!selectedGroup) return null;

  return (
    <section className="ppg-template-catalogue-categories" aria-label={`${service.name} service categories`}>
      <div className="ppg-template-catalogue-category-tabs-wrap">
        <div className="ppg-template-catalogue-category-tabs-heading">
          <span>EXPLORE BY CATEGORY</span>
          <span>{groups.length} {groups.length === 1 ? "category" : "categories"}</span>
        </div>
        <div
          className="ppg-template-catalogue-category-tabs"
          role="tablist"
          aria-label={`${service.name} categories`}
          aria-orientation="horizontal"
        >
          {groups.map((group, groupIndex) => (
            <button
              key={`${service.id}-category-tab-${group.name}`}
              id={`${generatedId}-tab-${groupIndex}`}
              type="button"
              role="tab"
              aria-selected={groupIndex === selectedIndex}
              aria-controls={`${generatedId}-panel`}
              tabIndex={groupIndex === selectedIndex ? 0 : -1}
              className={`ppg-template-catalogue-category-tab${groupIndex === selectedIndex ? " is-active" : ""}`}
              onClick={() => setActiveCategory(groupIndex)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") selectRelativeTab(event, "next");
                else if (event.key === "ArrowLeft") selectRelativeTab(event, "previous");
                else if (event.key === "Home") selectRelativeTab(event, "first");
                else if (event.key === "End") selectRelativeTab(event, "last");
              }}
            >
              <span className="ppg-template-catalogue-category-tab-index">{String(groupIndex + 1).padStart(2, "0")}</span>
              <span className="ppg-template-catalogue-category-tab-name">{group.name}</span>
              <span className="ppg-template-catalogue-category-tab-count">{group.items.length}</span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={`${service.id}-${selectedGroup.name}`}
          id={`${generatedId}-panel`}
          role="tabpanel"
          aria-labelledby={`${generatedId}-tab-${selectedIndex}`}
          tabIndex={0}
          className="ppg-template-catalogue-category ppg-template-catalogue-category-panel is-lead"
          initial={reducedMotion ? false : { opacity: 0, y: 12, filter: "blur(5px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -8, filter: "blur(3px)" }}
          transition={{ duration: reducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <header className="ppg-template-catalogue-category-heading">
            <div>
              <span className="ppg-template-catalogue-category-kicker">CATEGORY {String(selectedIndex + 1).padStart(2, "0")}</span>
              <h4>{selectedGroup.name}</h4>
            </div>
            <div className="ppg-template-catalogue-category-description">
              {selectedGroup.description ? <p>{selectedGroup.description}</p> : null}
              <span>{selectedGroup.items.length} {selectedGroup.items.length === 1 ? "service" : "services"} in this category</span>
            </div>
          </header>
          <div
            className="ppg-template-catalogue-types"
            role="list"
            aria-label={`${service.name}: ${selectedGroup.name} services`}
            tabIndex={0}
          >
            {selectedGroup.items.map((offering, offeringIndex) => {
              const offeringText = `${offering.name} ${offering.category || selectedGroup.name}`.toLowerCase();
              const OfferingIcon = /visa|travel|international|passport|immigration/.test(offeringText)
                ? Globe2
                : /clean|wash|hygien|carpet|floor|window/.test(offeringText)
                  ? Sparkles
                  : /screen|cv|document|application|checklist|evidence/.test(offeringText)
                    ? FileCheck2
                    : /interview|candidate|people|workforce|staff|team/.test(offeringText)
                      ? Users
                      : /schedule|hour|time|deadline|appointment/.test(offeringText)
                        ? Clock3
                        : /office|building|sector|warehouse|retail|hospitality/.test(offeringText)
                          ? Building2
                          : BriefcaseBusiness;
              return (
                <article
                  key={offering.id}
                  role="listitem"
                  className="ppg-template-catalogue-type-motion"
                  data-motion-part="offering"
                  style={{ "--service-motion-index": offeringIndex } as CSSProperties}
                >
                  <Link
                    href={offering.href}
                    className="ppg-template-catalogue-type"
                    onClick={() => dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceAction, {
                      serviceId: service.id,
                      serviceName: offering.name,
                      href: offering.href,
                      action: "navigate",
                    } satisfies PpgServiceSelectionEvent)}
                  >
                    <OfferingArtwork
                      Icon={OfferingIcon}
                      serviceId={service.id}
                      categoryIndex={selectedIndex}
                      offeringIndex={offeringIndex}
                    />
                    <span className="ppg-template-catalogue-type-body">
                      <strong>{offering.name}</strong>
                      {offering.description || offering.tagline ? <span>{offering.description || offering.tagline}</span> : null}
                      <span className="ppg-template-catalogue-type-link">View details <b aria-hidden="true">→</b></span>
                    </span>
                    <span className="ppg-template-catalogue-type-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
                  </Link>
                </article>
              );
            })}
          </div>
        </motion.section>
      </AnimatePresence>
    </section>
  );
}

export default function PpgTemplateServiceCatalogue({
  services,
  motion: motionSettings,
}: {
  services: PpgTemplateCatalogueService[];
  motion?: ServiceMotionSettings;
}) {
  const reducedMotion = useReducedMotion();
  const catalogueRef = useRef<HTMLDivElement>(null);
  const motionPreset = motionSettings?.preset ?? 'fly-in-fly-out';
  const motionDirection = motionSettings?.direction ?? 'alternate';
  const motionSpeed = motionSettings?.speed ?? 'balanced';
  const motionDuration = motionSpeed === 'calm' ? '820ms' : motionSpeed === 'dynamic' ? '480ms' : '660ms';
  const serviceSignature = services.map((service) => service.id).join('|');

  useEffect(() => {
    const root = catalogueRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-service-motion]'));
    if (!targets.length) return;
    if (motionPreset === 'none' || reducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((target) => target.classList.add('is-motion-entered'));
      return;
    }
    const timers = new Map<HTMLElement, number>();
    const exitDuration = motionSpeed === 'calm' ? 480 : motionSpeed === 'dynamic' ? 250 : 340;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const target = entry.target as HTMLElement;
        const pending = timers.get(target);
        if (entry.isIntersecting) {
          if (pending !== undefined) window.clearTimeout(pending);
          timers.delete(target);
          target.classList.remove('is-motion-exiting');
          target.classList.add('is-motion-entered');
          return;
        }
        if (!target.classList.contains('is-motion-entered')) return;
        target.classList.remove('is-motion-entered');
        target.classList.add('is-motion-exiting');
        if (pending !== undefined) window.clearTimeout(pending);
        timers.set(target, window.setTimeout(() => {
          target.classList.remove('is-motion-exiting');
          timers.delete(target);
        }, exitDuration));
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, [motionPreset, motionDirection, motionSpeed, reducedMotion, serviceSignature]);

  if (!services.length) {
    return <p className="ppg-home-empty-state">No published services are assigned to this section yet.</p>;
  }

  return (
    <div
      ref={catalogueRef}
      className="ppg-template-catalogue"
      data-service-count={services.length}
      data-motion-preset={motionPreset}
      data-motion-direction={motionDirection}
      data-motion-speed={motionSpeed}
      style={{ '--service-motion-duration': motionDuration } as CSSProperties}
    >
      <div className="ppg-container">
        <nav
          className="ppg-template-catalogue-nav"
          aria-label="Jump to a service"
          tabIndex={0}
        >
        {services.map((service, index) => {
          const Icon = serviceIcons[service.id] || BriefcaseBusiness;
          const groups = groupOfferings(service.offerings || []);
          return (
            <a
              key={service.id}
              href={`#ppg-template-service-${service.id}`}
              className="ppg-template-catalogue-nav-card"
              data-service-motion="nav"
              data-hide-mobile={service.design?.hideOnMobile ? 'true' : undefined}
              data-hide-desktop={service.design?.hideOnDesktop ? 'true' : undefined}
              style={{ '--service-motion-index': index } as CSSProperties}
              onClick={() => dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceSelection, {
                serviceId: service.id,
                serviceName: service.name,
                href: `#ppg-template-service-${service.id}`,
                action: "select",
              } satisfies PpgServiceSelectionEvent)}
            >
              <span className="ppg-template-catalogue-nav-icon"><Icon size={27} strokeWidth={1.8} /></span>
              <span className="ppg-template-catalogue-nav-title">{service.name}</span>
              <span className="ppg-template-catalogue-nav-meta">{groups.length} {groups.length === 1 ? "category" : "categories"} · {service.offerings.length} {service.offerings.length === 1 ? "service" : "services"}</span>
              <span className="ppg-template-catalogue-nav-hint">Explore service <ArrowRight size={14} aria-hidden="true" /></span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          );
        })}
        </nav>
      </div>

      {services.map((service, index) => {
        const groups = groupOfferings(service.offerings || []);
        return (
          <section
            key={service.id}
            id={`ppg-template-service-${service.id}`}
            className={`ppg-template-catalogue-service ppg-template-catalogue-pattern-${index % 5}${service.design?.animation && service.design.animation !== 'none' ? ` ppg-section-motion-${service.design.animation}` : ''}`}
            data-service-motion="section"
            data-service-index={index}
            data-service-key={service.id}
            data-pattern={index % 5}
            data-motion-direction={motionDirection === 'alternate' ? (index % 2 === 0 ? 'left' : 'right') : motionDirection}
            data-section-design={service.design ? 'custom' : undefined}
            data-hide-mobile={service.design?.hideOnMobile ? 'true' : undefined}
            data-hide-desktop={service.design?.hideOnDesktop ? 'true' : undefined}
            style={{ '--service-motion-index': index, ...sectionDesignStyle(service.design) } as CSSProperties}
          >
            <span className="ppg-template-catalogue-service-atmosphere" aria-hidden="true">
              <span className="ppg-template-catalogue-service-atmosphere-orb" />
              <span className="ppg-template-catalogue-service-atmosphere-line" />
            </span>
            <div className="ppg-container">
              <div className="ppg-template-catalogue-service-head">
                <div className="ppg-template-catalogue-service-copy" data-motion-part="copy">
                  <p className="ppg-template-eyebrow"><span aria-hidden="true" /> SERVICE {String(index + 1).padStart(2, "0")}</p>
                  <h3 data-motion-part="title">{service.name}</h3>
                  {service.description ? <p className="ppg-template-catalogue-service-description" data-motion-part="description">{service.description}</p> : null}
                  {service.note ? <p className="ppg-template-catalogue-service-note" data-motion-part="description">{service.note}</p> : null}
                  {service.tagline ? <p className="ppg-template-catalogue-service-tagline" data-motion-part="description">{service.tagline}</p> : null}
                  {service.features?.length ? <div className="ppg-template-catalogue-service-meta" aria-label={`${service.name} service features`}>
                    {service.features.map((feature, featureIndex) => <span
                      key={`${service.id}-feature-${featureIndex}`}
                      data-motion-part="feature"
                      style={{ '--service-motion-index': featureIndex } as CSSProperties}
                    ><Check size={13} aria-hidden="true" />{feature}</span>)}
                  </div> : null}
                  {service.audiences?.length ? <div className="ppg-template-catalogue-service-audiences" aria-label={`${service.name} audiences`}>
                    <span>WHO WE SUPPORT</span>
                    {service.audiences.map((audience, audienceIndex) => <span
                      key={`${service.id}-audience-${audienceIndex}`}
                      data-motion-part="feature"
                      style={{ '--service-motion-index': audienceIndex } as CSSProperties}
                    ><Users size={12} aria-hidden="true" />{audience}</span>)}
                  </div> : null}
                </div>
                <ServiceArtwork service={service} index={index} />
              </div>

              <ServiceCategoryTabs service={service} groups={groups} />

              <ProcessFlow service={service} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
