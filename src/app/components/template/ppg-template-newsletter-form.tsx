"use client";

import { useState, type FormEvent, useEffect, useRef } from 'react'
import { CheckCircle2, LoaderCircle, Mail, X } from 'lucide-react'
import { dispatchPpgTemplateEvent, PPG_TEMPLATE_EVENTS } from './ppg-template-events'

export default function PpgTemplateNewsletterForm({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; message: string } | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const focusable = () => Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    focusable()[0]?.focus()
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const controls = focusable()
      if (!controls.length) return
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', trapFocus)
    return () => document.removeEventListener('keydown', trapFocus)
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setStatus(null)
    try {
      const honeypot = String(new FormData(event.currentTarget).get('website') || '')
      const response = await fetch('/api/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, website: honeypot }),
      })
      const payload = await response.json().catch(() => ({})) as { message?: string }
      if (response.status === 409) {
        setStatus({ kind: 'success', message: 'This email address is already subscribed.' })
        return
      }
      if (!response.ok) throw new Error(payload.message || 'Unable to save your subscription. Please try again.')
      setStatus({ kind: 'success', message: payload.message || 'Thank you for subscribing.' })
      setEmail('')
      dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.formSubmission, { form: 'newsletter', status: 'success' })
    } catch (error) {
      setStatus({ kind: 'error', message: error instanceof Error ? error.message : 'Unable to save your subscription.' })
    } finally {
      setBusy(false)
    }
  }

  return <div className="ppg-newsletter-dialog" role="dialog" aria-modal="true" aria-labelledby="ppg-newsletter-title">
    <div ref={panelRef} className="ppg-newsletter-panel">
      <button type="button" className="ppg-newsletter-close" aria-label="Close newsletter subscription" onClick={onClose}><X size={19} /></button>
      <span className="ppg-newsletter-icon"><Mail size={24} /></span>
      <p className="ppg-template-eyebrow"><span aria-hidden="true" /> PEOPLE PULSE GLOBAL UPDATES</p>
      <h2 id="ppg-newsletter-title">Stay connected.</h2>
      <p>Receive occasional updates about our services, opportunities and community initiatives.</p>
      <form onSubmit={submit}>
        <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="ppg-form-honeypot" />
        <label htmlFor="ppg-newsletter-email">Email address</label>
        <input id="ppg-newsletter-email" name="email" type="email" autoFocus autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
        <button type="submit" disabled={busy}>{busy ? <LoaderCircle className="ppg-spin" size={17} /> : 'Subscribe'} <span aria-hidden="true">↗</span></button>
      </form>
      {status && <p className={`ppg-newsletter-status ${status.kind}`} role="status">{status.kind === 'success' ? <CheckCircle2 size={16} /> : null}{status.message}</p>}
      <small>We use your email only for relevant company updates. You can contact us to request removal.</small>
    </div>
  </div>
}
