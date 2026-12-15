# People Pulse Global template components

The public template is rendered inside `.ppg-template-site`; CMS admin styling is intentionally outside that scope.

## Shared UI

- `ppg-template-ui.tsx`: containers, section headings, eyebrow labels, action links, cards, icons and section wrappers.
- `ppg-template-section-components.tsx`: feature/reasons grid and mission/vision/values composition.
- `ppg-template-service-catalogue.tsx`: the supplied template’s complete full-width service catalogue: responsive service jump navigation, full service sections, CMS child-offering categories, animated service artwork and pause/restart/manual animated workflows. The catalogue is database-fed and does not use a duplicate static service list.
- `ppg-template-service-explorer.tsx`: the compact CMS service explorer retained for the dedicated services directory page, including child-offering categories, audiences, features, workflow steps and navigation actions.
- `ppg-template-service-detail.tsx`: reusable parent-service detail layout using child Site Content records and CMS operation steps.
- `ppg-template-newsletter-form.tsx`: newsletter subscription modal body backed by the existing subscribers API.
- `ppg-template-events.ts`: namespaced typed browser event contracts. Events contain identifiers and action state, never form personal data. Workflow step selection, service navigation and feature actions each propagate a typed browser event.

## CMS mapping

The homepage structure is authored in Page Builder. The v18 seed provides a canonical template-first order while preserving authored values and custom sections. Service records and nested offerings are published Site Content records in MySQL. The homepage and `/services` catalogue render the section-selected service records in CMS order; parent service routes map the same records into grouped detail cards. Page Builder stores the catalogue's animation preset, direction and speed on that same section record, and the MySQL save path rejects duplicate catalogue slots on `/services`. Working principles are read from the CMS Company Strengths collection. Mission, vision and values are read from Portfolio settings unless the section is explicitly switched to manual Page Builder content.

## Event propagation

- `ppg:service-selection` and `ppg:service-action`
- `ppg:feature-selection` and `ppg:feature-action`
- `ppg:form-submission`
- `ppg:newsletter-open`

Feature and service components also accept optional callback props so a page-level component can respond without relying exclusively on global browser events.

## Motion and layout

The hero uses SVG orbit paths and staggered `animateMotion` particles, floating service nodes and layered reveal artwork. The service catalogue uses full-width patterned service panels, staggered offering cards, hover depth, scroll-aware fly-in/fly-out service artwork and copy, optional fade/scale emphasis, and a four-step process rail that automatically advances every three seconds. The standalone service feed editor exposes the same `Service catalogue motion` fields as the homepage section editor. The process rail supports pause, restart and manual step selection. Feature and mission cards animate on entry and hover. All motion components honor `prefers-reduced-motion`; the CMS admin is not affected by the public template styles.


### Hero-only homepage recovery

The public reveal wrapper is progressive enhancement: homepage sections are visible in server-rendered markup and IntersectionObserver only adds entrance motion. A tall service catalogue cannot be hidden by an unmet viewport-ratio threshold. The v18 MySQL seed upgrades v17 and older homepage documents by enabling all managed template sections once, preserving authored values, media and custom Page Builder sections. Administrators can subsequently change individual visibility settings as normal.

### Section identity, visibility and theme contrast

Page Builder duplicate warnings and the MySQL save function share `pageSectionRenderIdentity`; public page renderers also deduplicate visible sections. The `/services` route permits one full catalogue slot regardless of differing selected-record subsets, avoiding a second catalogue being silently appended or ignored. Service collection record IDs and section motion options are serialized together in the page document. CMS typography stores independent light/dark colour values, while public CMS section/card surfaces use shared contrast tokens. The mobile drawer uses the dynamic viewport height with safe-area insets, a sticky brand/close row, a scrollable link list and a pinned contact action.
