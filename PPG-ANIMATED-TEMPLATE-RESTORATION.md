# PPG animated template and layout restoration

This update restores the supplied template's full-width service catalogue and motion system at the CMS rendering layer. It does not add a second hard-coded public site.

## Homepage and services layout

- The CMS homepage hero keeps its editable heading, copy, CTA, configured slides, and service links. Its People Pulse hub includes four animated orbit paths, staggered orbit particles, floating service nodes, decorative rings, and reveal transitions.
- The Services section has an inset service jump-card grid followed by full-bleed service panels. Each panel has its own background pattern, a two-column introduction/artwork layout, grouped child-service categories, a featured lead category, and standard offering cards.
- The homepage and `/services` directory share `PpgTemplateServiceCatalogue`. The catalogue maps published parent services, nested child services, category descriptions, service artwork, features, target audiences, and operation steps from MySQL Site Content.
- Service detail routes continue to use the CMS-backed service detail component for overview, operation, child offerings, and enquiry links.

## Motion and interactions

- Service artwork uses floating service icons, orbital lines, satellites, twinkling accents, and entrance motion.
- Offering cards use individual illustrated layers, rotating orbits, floating icons, accent pulses, staggered entrance motion, and hover depth.
- Each service workflow has an animated progress rail and runner. It advances every three seconds, supports Play/Pause and Restart, and can be scrubbed by selecting any step. The workflow is driven by each service's CMS operation steps, with service-specific defaults when no operation record exists.
- Feature cards, mission/vision/value cards, homepage sections, and service details use scroll reveal and hover motion.
- `prefers-reduced-motion` and Framer Motion's reduced-motion hook disable continuous or entrance motion for visitors who request reduced motion.

## Responsive and theme support

The catalogue changes from multi-column service and offering cards to tablet and mobile grids. Its process timeline changes from a horizontal rail to a vertical rail on narrow screens. Dark-mode styles are included for the new artwork, service details, feature/audience chips, cards, and workflow controls.

## Validation performed

- CMS route audit: 48/48.
- Page Builder sync audit: 24/24.
- Media/UI audit: 13/13.
- Template implementation audit: 33/33.
- CMS route audit: 48/48.
- Page Builder synchronization audit: 24/24.
- Media/UI audit: 13/13.
- TypeScript/TSX parser: 249 source files, zero syntax errors.
- Global stylesheet parsed by tinycss2: 2,904 top-level rules, zero parse errors.

A full Next.js production build was not run because dependencies were not installed in this execution environment. Run `npm ci`, then `npm run build` with the project's MySQL `DATABASE_URL` to perform the final dependency-backed build.


## v18 homepage visibility hotfix

Fixed the hero-only landing page regression. `PpgReveal` no longer renders public sections at `opacity: 0` while waiting for `whileInView`; content is visible by default and IntersectionObserver only applies a short entrance animation. The observer uses threshold zero, so very tall full-catalogue sections can trigger. The v18 MySQL seed performs a one-time migration from v17 or earlier that turns on every managed homepage section, preserving edited content and custom sections. Run `npm run db:seed` once after upgrading.


## Applying the fix

After extracting this package, run `npm ci`, then `npm run db:seed` using the existing MySQL `DATABASE_URL`. This performs the one-time v18 homepage visibility repair before restarting the site with `npm run dev`. The production build still needs to be run in the configured project environment; dependencies were not installed in this repair environment.
