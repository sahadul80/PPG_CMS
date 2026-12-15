/**
 * Stable browser event contracts for template components.
 * Events contain identifiers and state only; never emit contact or application PII.
 */
export type PpgServiceSelectionEvent = {
  serviceId: string
  serviceName: string
  href?: string
  action: 'select' | 'navigate'
}

export type PpgFeatureSelectionEvent = {
  itemId: string
  title: string
  href?: string
  action: 'select' | 'navigate'
}

export type PpgFormSubmissionEvent = {
  form: 'contact' | 'job-application' | 'newsletter'
  status: 'success'
  context?: string
}

export type PpgProcessStepEvent = {
  serviceId: string
  stepIndex: number
  stepLabel: string
}

export const PPG_TEMPLATE_EVENTS = {
  serviceSelection: 'ppg:service-selection',
  serviceAction: 'ppg:service-action',
  featureSelection: 'ppg:feature-selection',
  featureAction: 'ppg:feature-action',
  formSubmission: 'ppg:form-submission',
  newsletterOpen: 'ppg:newsletter-open',
  processStep: 'ppg:process-step',
} as const

export function dispatchPpgTemplateEvent<T>(name: string, detail: T): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  window.dispatchEvent(new CustomEvent<T>(name, { detail }))
}
