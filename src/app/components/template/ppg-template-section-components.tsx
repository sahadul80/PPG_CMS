"use client";

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Award, Handshake, HeartHandshake, MessageCircle, ShieldCheck, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import { PpgTemplateAction, PpgTemplateCard, PpgTemplateEyebrow, PpgTemplateIcon, PpgTemplateSectionHeading } from './ppg-template-ui'
import { dispatchPpgTemplateEvent, PPG_TEMPLATE_EVENTS, type PpgFeatureSelectionEvent } from './ppg-template-events'

export type PpgTemplateFeatureItem = {
  id?: string
  title: string
  description?: string
  tag?: string
  icon?: string
  image?: string
  href?: string
  actionLabel?: string
}

export type { PpgFeatureSelectionEvent as PpgTemplateFeatureEvent } from './ppg-template-events'

const featureIcons: LucideIcon[] = [ShieldCheck, HeartHandshake, MessageCircle, SlidersHorizontal, Handshake, Award]

/** CMS-fed feature cards with a consistent selection and action propagation contract. */
export function PpgTemplateFeatureGrid({
  items,
  emptyText = 'More information will be published here.',
  onSelectionChange,
  onAction,
}: {
  items: PpgTemplateFeatureItem[]
  emptyText?: string
  onSelectionChange?: (event: PpgFeatureSelectionEvent) => void
  onAction?: (event: PpgFeatureSelectionEvent) => void
}) {
  const [activeId, setActiveId] = useState('')
  const reducedMotion = useReducedMotion()
  if (!items.length) return <p className="ppg-home-empty-state">{emptyText}</p>

  const select = (item: PpgTemplateFeatureItem, id: string) => {
    setActiveId(id)
    const event: PpgFeatureSelectionEvent = { itemId: id, title: item.title, href: item.href, action: 'select' }
    onSelectionChange?.(event)
    dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.featureSelection, event)
  }

  const activate = (item: PpgTemplateFeatureItem, id: string) => {
    const event: PpgFeatureSelectionEvent = { itemId: id, title: item.title, href: item.href, action: item.href ? 'navigate' : 'select' }
    select(item, id)
    onAction?.(event)
    dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.featureAction, event)
  }

  return <div className="ppg-template-feature-grid">
    {items.map((item, index) => {
      const id = item.id || `${item.title}-${index}`
      const Icon = featureIcons[index % featureIcons.length]
      const active = activeId === id
      return <motion.div
        className="ppg-template-feature-motion"
        key={id}
        initial={false}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: .16 }}
        transition={{ duration: reducedMotion ? 0 : .48, delay: reducedMotion ? 0 : (index % 4) * .07, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reducedMotion ? undefined : { y: -6, rotateX: 2, rotateY: -1 }}
      >
        <PpgTemplateCard className={`ppg-template-feature-card${active ? ' is-active' : ''}`}>
          {item.image ? <img className="ppg-template-feature-image" src={item.image} alt="" loading="lazy" /> : <PpgTemplateIcon><Icon size={23} strokeWidth={1.7} /></PpgTemplateIcon>}
          {item.tag ? <small className="ppg-template-feature-tag">{item.tag}</small> : null}
          <h3>{item.title}</h3>
          {item.description ? <p>{item.description}</p> : null}
          <span className="ppg-template-feature-index">{String(index + 1).padStart(2, '0')}</span>
          {item.href ? <PpgTemplateAction
            href={item.href}
            variant="ghost"
            ariaLabel={`${item.actionLabel || 'Learn more about'} ${item.title}`}
            onClick={() => activate(item, id)}
          >{item.actionLabel || 'Learn more'}</PpgTemplateAction> : <button type="button" className="ppg-template-feature-select" aria-pressed={active} onClick={() => activate(item, id)}>
            {active ? 'Selected' : item.actionLabel || 'Explore this principle'} <span aria-hidden="true">↗</span>
          </button>}
        </PpgTemplateCard>
      </motion.div>
    })}
    <span className="ppg-template-feature-status" aria-live="polite">{activeId ? `Selected ${items.find((item, index) => (item.id || `${item.title}-${index}`) === activeId)?.title || 'feature'}` : ''}</span>
  </div>
}

export function PpgTemplateMissionSection({ eyebrow, title, intro, items, children }: { eyebrow?: string; title?: string; intro?: string; items: PpgTemplateFeatureItem[]; children?: ReactNode }) {
  const reducedMotion = useReducedMotion()
  return <div className="ppg-template-mission-layout">
    <div className="ppg-template-mission-heading">
      <PpgTemplateEyebrow light>{eyebrow || 'OUR PURPOSE'}</PpgTemplateEyebrow>
      {title ? <h2>{title}</h2> : null}
      {intro ? <p>{intro}</p> : null}
      {children}
    </div>
    {items.length ? <div className="ppg-template-mission-grid">{items.map((item, index) => <motion.div
      className="ppg-template-mission-motion"
      key={item.id || `${item.title}-${index}`}
      initial={false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: .18 }}
      transition={{ duration: reducedMotion ? 0 : .48, delay: reducedMotion ? 0 : index * .08 }}
      whileHover={reducedMotion ? undefined : { y: -5, rotateX: 1.5 }}
    ><article className="ppg-template-mission-card"><span>{item.tag || `0${index + 1}`}</span><h3>{item.title}</h3>{item.description ? <p>{item.description}</p> : null}</article></motion.div>)}</div> : null}
  </div>
}

export function PpgTemplateSectionIntro({ eyebrow, title, description, light = false }: { eyebrow?: string; title?: string; description?: string; light?: boolean }) {
  return <PpgTemplateSectionHeading eyebrow={eyebrow} title={title} description={description} light={light} />
}
