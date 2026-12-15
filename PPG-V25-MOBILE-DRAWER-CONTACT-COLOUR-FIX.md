# People Pulse Global — v25 mobile drawer and contact/colour fixes

## Changes

- The mobile menu remains a body-level React portal, outside sticky, clipped and transformed site ancestors.
- The open drawer receives explicit fixed-position, viewport-height and stacking styles in addition to its stylesheet rules. The backdrop is rendered at a lower fixed z-index, the drawer uses a full-height flex layout, the link list scrolls independently, and the contact action stays pinned.
- The hamburger trigger is force-visible below the 1200px breakpoint and changes to a close icon when the drawer is open.
- Breakpoint registration supports both `MediaQueryList.addEventListener` and the older Safari `addListener` API.
- The drawer retains safe-area spacing, scroll locking, Escape-to-close, focus trapping, focus restoration and route-change closing.
- The homepage contact section has a wider content measure, larger heading/copy, a roomier contact form, larger labels and fields, and a single-column mobile layout.
- Contact copy remains light on the dark contact surface. The form deliberately remains a light surface in both site themes so inputs and labels keep readable contrast.
- Page Builder section colour settings only override a section in themes where the matching colour value exists. Missing light/dark values preserve the original template background/foreground rather than applying transparent/inherit inline values.
- Nested copy in generic CMS sections and individual service panels respects configured light/dark section foreground settings without overriding action-button variants.

## Validation

The static CMS/UI audit suite is run with `npm run cms:audit`. The v25 layout audit contains explicit checks for the portal drawer, fixed stacking/viewport behavior, contact sizing, theme-specific colour handling, and preservation of template colours when a theme-specific override is unset.

TypeScript/TSX transpile syntax and CSS top-level parsing are run independently. A full `npm run typecheck` / Next.js build requires a complete dependency installation and a configured MySQL database for migration-backed build steps.
