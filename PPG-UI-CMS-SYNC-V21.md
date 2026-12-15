# PPG UI and CMS synchronization — v21

## Layout and component sizing

- Reduced oversized template section spacing and repeated card footprints without fixed-height clipping.
- Reduced top/bottom whitespace on internal pages, especially pages whose CMS banner is disabled.
- Kept content-driven heights for catalogue sections, forms, tables and CMS-authored copy.
- Preserved full-width service panels and centered readable inner containers.

## Service catalogue motion

- The service catalogue now supports enter and exit motion as service panels move through the viewport.
- Artwork enters from the CMS-selected direction; service copy, titles, features and offering cards use staggered text/size transitions.
- Fly-in/fly-out, fade/scale, direction and speed are configurable in Page Builder.
- The homepage and `/services` editor use the same `serviceMotion` data shape stored on the section in MySQL.
- Reduced-motion and no-motion settings leave all content visible.

## Duplicate prevention and CMS synchronization

- Added a single render-identity policy for branded sections, published collection feeds and identical authored content.
- The homepage and `/services` each have one service-catalogue slot even when two feed sections specify different record subsets.
- Page Builder marks duplicates; the editor save and server-side MySQL save validate the same policy.
- Public renderers deduplicate visible sections as a defensive measure.
- The `/services` catalogue order comes from selected MySQL record IDs or the resolved published-feed order.

## Mobile drawer and contrast

- The mobile drawer fills the dynamic viewport, respects safe areas, keeps its brand/close header visible, scrolls its menu independently and pins the contact action.
- CMS page, homepage and section typography use separate light/dark custom colours.
- CMS cards, headings, body text, tables and links use theme-aware contrast variables.

## Validation

The static audits validate routes, all public renderers, media behavior, template interactions, layout stability, theme contrast, drawer behavior and Page Builder/MySQL/public section synchronization. The full Next.js production build and a live MySQL write were not executed in the archive-repair environment.
