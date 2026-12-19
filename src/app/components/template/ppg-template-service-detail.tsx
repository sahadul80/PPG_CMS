import Link from 'next/link'
import { ArrowUpRight, Check, ClipboardCheck, Clock3, Users } from 'lucide-react'
import type { Operation, Service } from '../../lib/cms-types'
import { PpgTemplateCard, PpgTemplateEyebrow, PpgTemplateSectionHeading } from './ppg-template-ui'
import PpgReveal from '../ppg-reveal'
import { sameCopy } from '../../lib/cms-page-utils'

const processIcons = [ClipboardCheck, Users, Clock3, Check]

/**
 * Detail-page composition for a published top-level service. Child offerings and
 * workflow descriptions are supplied by Site Content, not duplicated in JSX.
 */
export default function PpgTemplateServiceDetail({
  service,
  childServices,
  operation,
  showOverview = false,
  pageTitle,
  pageSubtitle,
}: {
  service: Service
  childServices: Service[]
  operation?: Operation
  showOverview?: boolean
  /** The page hero already shows these, so the overview must not repeat them. */
  pageTitle?: string
  pageSubtitle?: string
}) {
  const steps = operation?.steps || []
  const nameRepeatsHero = sameCopy(service.name, pageTitle)
  const taglineRepeatsHero = sameCopy(service.tagline, pageSubtitle)
  const overviewTitle = nameRepeatsHero ? (service.tagline && !taglineRepeatsHero ? service.tagline : 'What this service covers') : service.name
  const showTagline = Boolean(service.tagline) && !taglineRepeatsHero && overviewTitle !== service.tagline
  const showDescription = Boolean(service.description) && !sameCopy(service.description, pageSubtitle)
  const hasProcess = Boolean(operation && (operation.summary || steps.length))
  const offeringGroups = childServices.reduce<Array<{ category: string; description?: string; items: Service[] }>>((groups, child) => {
    const category = child.serviceCategory || 'Service areas'
    let group = groups.find((entry) => entry.category === category)
    if (!group) { group = { category, description: child.categoryDescription, items: [] }; groups.push(group) }
    group.items.push(child)
    return groups
  }, [])

  return <>
    {showOverview ? <PpgReveal className="ppg-template-detail-reveal"><section className="ppg-template-detail-overview" aria-labelledby="ppg-template-detail-overview-title">
      <div className="ppg-container">
        <div className="ppg-template-detail-overview-copy">
          <PpgTemplateEyebrow>SERVICE OVERVIEW</PpgTemplateEyebrow>
          <h2 id="ppg-template-detail-overview-title">{overviewTitle}</h2>
          {showTagline ? <p className="ppg-template-detail-overview-tagline">{service.tagline}</p> : null}
          {showDescription ? <p>{service.description}</p> : null}
          <div className="ppg-template-service-actions">
            <Link className="ppg-template-action ppg-template-action-primary" href={`/contact?service=${encodeURIComponent(service.name)}`}>Discuss your requirements <span aria-hidden="true">↗</span></Link>
            <Link className="ppg-template-action ppg-template-action-secondary" href="/services">All services <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        <div className="ppg-template-detail-overview-lists">
          {service.features.length ? <div><h3>What this service includes</h3><ul>{service.features.map((feature) => <li key={feature}><Check size={15} />{feature}</li>)}</ul></div> : null}
          {service.audiences.length ? <div><h3>Who we support</h3><ul>{service.audiences.map((audience) => <li key={audience}><Users size={15} />{audience}</li>)}</ul></div> : null}
        </div>
      </div>
    </section></PpgReveal> : null}

    {hasProcess ? <PpgReveal className="ppg-template-detail-reveal"><section className="ppg-template-detail-process" aria-label="How we work">
      <div className="ppg-container">
        <PpgTemplateSectionHeading
          eyebrow="HOW WE WORK"
          title={operation?.title || `How we deliver ${service.name.toLowerCase()}`}
          description={operation?.summary}
        />
        {steps.length ? <ol className="ppg-template-detail-steps">
          {steps.map((step, index) => {
            const Icon = processIcons[index % processIcons.length]
            return <li key={`${index}-${step}`}>
              <span className="ppg-template-detail-step-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="ppg-template-detail-step-icon"><Icon size={20} aria-hidden="true" /></span>
              <p>{step}</p>
            </li>
          })}
        </ol> : null}
      </div>
    </section></PpgReveal> : null}

    {childServices.length ? <PpgReveal className="ppg-template-detail-reveal"><section className="ppg-template-detail-offerings" aria-labelledby="ppg-template-detail-offerings-title">
      <div className="ppg-container">
        <PpgTemplateEyebrow>RELATED SERVICE AREAS</PpgTemplateEyebrow>
        <h2 id="ppg-template-detail-offerings-title">Explore our {service.name.toLowerCase()} support.</h2>
        {offeringGroups.map((group) => <section className="ppg-template-detail-offering-group" key={group.category}>
          <header><h3>{group.category}</h3>{group.description ? <p>{group.description}</p> : null}</header>
          <div className="ppg-template-detail-offering-grid">
            {group.items.map((child) => <PpgTemplateCard className="ppg-template-detail-offering" key={child.id}>
              <span className="ppg-template-detail-offering-number">{child.number || '01'}</span>
              <h3>{child.name}</h3>
              {child.description ? <p>{child.description}</p> : null}
              {child.features.length ? <ul>{child.features.map((feature) => <li key={feature}><Check size={14} />{feature}</li>)}</ul> : null}
              <Link className="ppg-template-action ppg-template-action-ghost" href={`/contact?service=${encodeURIComponent(child.name)}`}>
                Discuss this service <span aria-hidden="true"><ArrowUpRight size={15} /></span>
              </Link>
            </PpgTemplateCard>)}
          </div>
        </section>)}
      </div>
    </section></PpgReveal> : null}
  </>
}
