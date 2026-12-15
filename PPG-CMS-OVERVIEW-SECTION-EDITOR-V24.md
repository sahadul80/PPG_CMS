# People Pulse Global — CMS and responsive section update (v24)

## Admin overview

The CMS root (`/admin`) is an Overview dashboard. It shows active CMS modules, the number of available workspace links, links grouped by administrative area, a direct Page Builder action, and a public-site shortcut. The sidebar also has a persistent Overview destination.

## Per-section controls

Every Page Builder section exposes the `Design & responsive` tab in addition to its content, typography, collection, motion and advanced-data controls. The tab includes:

- Content width, maximum width, minimum height and text alignment.
- Top/bottom/side padding, top/bottom margins and component gap.
- Separate light/dark background and text colours.
- Border colour/width/radius, shadow and overflow behaviour.
- Mobile and desktop visibility, entrance animation, duration and delay.
- Optional mobile-only width, maximum width, minimum height, alignment, padding, margins, gaps and one/two-column card grids.

The Advanced tab remains available for section-specific attributes not represented by the visual controls. The same saved section object is passed through the MySQL Page Builder document and the public renderer.

## Individual service sections

Each top-level service remains an independent full-width panel on the homepage and `/services`. Site Content > Services exposes the service's own `Service section appearance & responsive design` group. It stores width, spacing, surface, text contrast, borders, shadows, overflow, responsive visibility, animation, and mobile-specific layout values on that service record. The homepage and `/services` both use the mapped service record, so the selected service attributes remain consistent.

Service jump cards inherit the target service's mobile/desktop visibility; a hidden service does not leave an active jump link to a hidden section.

## Mobile navigation drawer

The mobile drawer is portaled to `document.body`, outside the sticky/transformed header. It is full-height using dynamic viewport units, respects device safe areas, has a separate scrim, keeps its title/close row and contact action pinned, and scrolls its navigation links independently. Opening the drawer traps focus and locks page scrolling; Escape, the close button, the scrim and navigation links close it. It is synchronized to the desktop breakpoint in a layout effect.

## Checks

Run from this project's root (`ppg-ui-repair`):

```bash
npm run ppg:verify-root
npm ci
npm run cms:audit
npm run db:seed
npm run dev
```

`npm run cms:audit` includes the new v24 completion audit. The seed/migration requires the configured MySQL `DATABASE_URL`. It uses the existing edit-preserving CMS migration path; it does not reset authored page content or service records.
