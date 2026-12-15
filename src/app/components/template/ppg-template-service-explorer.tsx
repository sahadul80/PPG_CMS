"use client";

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight, BriefcaseBusiness, Building2, Check, Clock3, FileCheck2,
  Globe2, Search, Sparkles, Users, type LucideIcon,
} from 'lucide-react'
import { PpgTemplateIcon } from './ppg-template-ui'
import { dispatchPpgTemplateEvent, PPG_TEMPLATE_EVENTS, type PpgServiceSelectionEvent } from './ppg-template-events'

export type PpgTemplateService = {
  id: string
  name: string
  tagline?: string
  description?: string
  href?: string
  sicCode?: string
  image?: string
  imageAlt?: string
  features?: string[]
  audiences?: string[]
  /** Ordered workflow labels sourced from the CMS operations collection. */
  processSteps?: string[]
  offerings?: Array<{
    id: string
    name: string
    tagline?: string
    category?: string
    categoryDescription?: string
    description?: string
    href: string
    features?: string[]
  }>
}

export type { PpgServiceSelectionEvent } from './ppg-template-events'

const iconByService: Record<string, LucideIcon> = {
  'recruitment-employment': Users,
  'temporary-staffing': BriefcaseBusiness,
  'commercial-cleaning': Sparkles,
  'visa-processing': Globe2,
  'community-business-support': Building2,
}

const processIcons: LucideIcon[] = [FileCheck2, Search, Users, Check]

const processByService: Record<string, { label: string; icon: LucideIcon }[]> = {
  'recruitment-employment': [
    { label: 'Brief', icon: FileCheck2 }, { label: 'Source', icon: Search },
    { label: 'Shortlist', icon: Users }, { label: 'Place', icon: Check },
  ],
  'temporary-staffing': [
    { label: 'Plan', icon: Clock3 }, { label: 'Match', icon: Users },
    { label: 'Assign', icon: FileCheck2 }, { label: 'Support', icon: Check },
  ],
  'commercial-cleaning': [
    { label: 'Assess', icon: Search }, { label: 'Schedule', icon: Clock3 },
    { label: 'Clean', icon: Sparkles }, { label: 'Check', icon: Check },
  ],
  'visa-processing': [
    { label: 'Documents', icon: FileCheck2 }, { label: 'Checklist', icon: Check },
    { label: 'Submit', icon: Search }, { label: 'Travel', icon: Globe2 },
  ],
  'community-business-support': [
    { label: 'Understand', icon: Search }, { label: 'Plan', icon: FileCheck2 },
    { label: 'Coordinate', icon: Users }, { label: 'Review', icon: Check },
  ],
}

function processFor(service: PpgTemplateService) {
  return processByService[service.id] || [
    { label: 'Understand', icon: Search }, { label: 'Plan', icon: FileCheck2 },
    { label: 'Coordinate', icon: Users }, { label: 'Deliver', icon: Check },
  ]
}

export default function PpgTemplateServiceExplorer({
  services,
  onSelectionChange,
  onAction,
}: {
  services: PpgTemplateService[]
  onSelectionChange?: (event: PpgServiceSelectionEvent) => void
  onAction?: (event: PpgServiceSelectionEvent) => void
}) {
  const initial = services[0]?.id || ''
  const [activeId, setActiveId] = useState(initial)
  const active = useMemo(() => services.find((service) => service.id === activeId) || services[0], [services, activeId])

  useEffect(() => {
    if (!services.length || services.some((service) => service.id === activeId)) return
    const next = services[0]
    setActiveId(next.id)
    const event: PpgServiceSelectionEvent = { serviceId: next.id, serviceName: next.name, href: next.href || '/contact', action: 'select' }
    onSelectionChange?.(event)
    dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceSelection, event)
  }, [services, activeId, onSelectionChange])

  if (!services.length) return <p className="ppg-home-empty-state">No published services are assigned to this section yet.</p>

  const selectService = (service: PpgTemplateService) => {
    setActiveId(service.id)
    const event: PpgServiceSelectionEvent = { serviceId: service.id, serviceName: service.name, href: service.href || '/contact', action: 'select' }
    onSelectionChange?.(event)
    dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceSelection, event)
  }

  const ServiceIcon = active ? iconByService[active.id] || BriefcaseBusiness : BriefcaseBusiness
  const process = active
    ? active.processSteps?.length
      ? active.processSteps.map((label, index) => ({ label, icon: processIcons[index % processIcons.length] }))
      : processFor(active)
    : []
  const serviceHref = active?.href || (active ? `/services/${active.id}` : '/contact')
  const offeringGroups = active?.offerings?.reduce<Array<{ category: string; description?: string; items: NonNullable<PpgTemplateService['offerings']> }>>((groups, offering) => {
    const category = offering.category || 'Service areas'
    let group = groups.find((entry) => entry.category === category)
    if (!group) { group = { category, description: offering.categoryDescription, items: [] }; groups.push(group) }
    group.items.push(offering)
    return groups
  }, []) || []

  return (
    <div className="ppg-template-service-explorer" data-active-service={activeId || undefined}>
      <div className="ppg-template-service-tabs" role="tablist" aria-label="Choose a People Pulse service">
        {services.map((service, index) => {
          const Icon = iconByService[service.id] || BriefcaseBusiness
          const selected = service.id === activeId
          return (
            <button
              key={service.id}
              type="button"
              role="tab"
              id={`ppg-service-tab-${service.id}`}
              aria-selected={selected}
              aria-controls={`ppg-service-panel-${service.id}`}
              className={`ppg-template-service-tab${selected ? ' is-active' : ''}`}
              onClick={() => selectService(service)}
            >
              <PpgTemplateIcon><Icon size={21} strokeWidth={1.8} /></PpgTemplateIcon>
              <span><small>0{index + 1}</small><strong>{service.name}</strong></span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          )
        })}
      </div>

      {active ? (
        <div className="ppg-template-service-panel" id={`ppg-service-panel-${active.id}`} role="tabpanel" aria-labelledby={`ppg-service-tab-${active.id}`}>
          <div className="ppg-template-service-art">
            {active.image ? <img src={active.image} alt={active.imageAlt || active.name} loading="lazy" /> : <div className="ppg-template-service-monogram"><ServiceIcon size={70} strokeWidth={1.2} /><span>PEOPLE PULSE</span></div>}
            <span className="ppg-template-service-art-caption">{active.sicCode ? `SIC CODE · ${active.sicCode}` : 'PROFESSIONAL SERVICES'}</span>
          </div>
          <div className="ppg-template-service-copy">
            <span className="ppg-template-service-overline">{active.tagline || 'Professional support, delivered reliably'}</span>
            <h3>{active.name}</h3>
            {active.description ? <p>{active.description}</p> : null}
            {active.features?.length ? (
              <ul className="ppg-template-service-features" aria-label={`${active.name} activities`}>
                {active.features.map((feature) => <li key={feature}><Check size={15} />{feature}</li>)}
              </ul>
            ) : null}
            {active.audiences?.length ? <div className="ppg-template-service-audiences" aria-label="Who this service supports">{active.audiences.map((audience) => <span key={audience}>{audience}</span>)}</div> : null}
            {offeringGroups.length ? <div className="ppg-template-service-offerings">
              <div className="ppg-template-service-offerings-heading"><strong>Service areas</strong><span>{active.offerings?.length || 0} published offerings</span></div>
              {offeringGroups.map((group) => <section className="ppg-template-offering-category" key={group.category}>
                <header><h4>{group.category}</h4>{group.description ? <p>{group.description}</p> : null}</header>
                <div className="ppg-template-service-offering-grid">{group.items.map((offering, index) => <Link className="ppg-template-service-offering-card" key={offering.id} href={offering.href} onClick={() => {
                  const event: PpgServiceSelectionEvent = { serviceId: active.id, serviceName: offering.name, href: offering.href, action: 'navigate' }
                  onAction?.(event)
                  dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceAction, event)
                }}><span>{String(index + 1).padStart(2, '0')}</span><strong>{offering.name}</strong>{offering.tagline ? <small>{offering.tagline}</small> : offering.description ? <small>{offering.description}</small> : null}<ArrowUpRight size={15} aria-hidden="true" /></Link>)}</div>
              </section>)}
            </div> : null}
            <div className="ppg-template-service-actions">
              <Link
                href={serviceHref}
                className="ppg-template-action ppg-template-action-primary"
                onClick={() => {
                  const event: PpgServiceSelectionEvent = { serviceId: active.id, serviceName: active.name, href: serviceHref, action: 'navigate' }
                  onAction?.(event)
                  dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceAction, event)
                }}
              >
                Explore service <span aria-hidden="true">↗</span>
              </Link>
              <Link href={`/contact?service=${encodeURIComponent(active.name)}`} className="ppg-template-service-contact-link" onClick={() => {
                  const event: PpgServiceSelectionEvent = { serviceId: active.id, serviceName: active.name, href: `/contact?service=${encodeURIComponent(active.name)}`, action: 'navigate' }
                  onAction?.(event)
                  dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.serviceAction, event)
                }}>Discuss your needs</Link>
            </div>
            <div className="ppg-template-process" aria-label={`${active.name} process`}>
              {process.map(({ label, icon: Icon }, index) => <div className="ppg-template-process-step" key={label}><span className="ppg-template-process-number">0{index + 1}</span><span className="ppg-template-process-icon"><Icon size={17} /></span><strong>{label}</strong></div>)}
            </div>
          </div>
        </div>
      ) : null}
      <div className="ppg-template-service-propagation" aria-live="polite">Selected service: <strong>{active?.name}</strong></div>
    </div>
  )
}
