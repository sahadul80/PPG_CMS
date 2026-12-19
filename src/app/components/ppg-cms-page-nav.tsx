'use client'

import { useEffect, useState } from 'react'

export type PageNavItem = { id: string; label: string }

/**
 * Sticky "On this page" chip bar. Highlights the section in view and scrolls
 * smoothly (respecting reduced-motion) so long CMS pages are easy to scan.
 */
export default function PpgCmsPageNav({ items }: { items: PageNavItem[] }) {
  const [active, setActive] = useState(items[0]?.id || '')

  useEffect(() => {
    const targets = items.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => Boolean(el))
    if (!targets.length || typeof IntersectionObserver === 'undefined') return
    const visible = new Map<string, number>()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top)
        else visible.delete(entry.target.id)
      })
      const first = [...visible.entries()].sort((a, b) => a[1] - b[1])[0]
      if (first) setActive(first[0])
    }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [items])

  const go = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    history.replaceState(null, '', `#${id}`)
    setActive(id)
  }

  return <nav className="ppg-cms-page-nav" aria-label="On this page">
    <span className="ppg-cms-page-nav-label">On this page</span>
    <ul>
      {items.map((item) => <li key={item.id}>
        <a href={`#${item.id}`} onClick={(event) => go(event, item.id)} aria-current={active === item.id ? 'true' : undefined}>{item.label}</a>
      </li>)}
    </ul>
  </nav>
}
