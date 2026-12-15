# People Pulse Global Ltd — CMS and website

This repository contains the People Pulse Global Next.js website and the modular CMS Kit workspaces. The CMS uses Hostinger-compatible MySQL/MariaDB through `mysql2` and Drizzle. MySQL is the single source of truth for editable website data, navigation, CMS settings, recruitment configuration, users, enquiries and media metadata. Google Drive snapshots are not used as a runtime data fallback.

## Runtime requirements

- Node.js 22 (see `.nvmrc`)
- npm 10+
- MySQL 8.0.13+ or MariaDB 10.6+
- A Node.js host capable of running a Next.js server application

## Local setup

1. Copy `.env.local.example` to `.env.local` and set the local MySQL connection and administrator credentials.
2. Install packages and create the local database, then seed the CMS:

   ```bash
   npm ci
   npm run env:check
   npm run db:create-local   # only when the database does not already exist
   npm run db:seed
   npm run cms:audit-routes
   ```

3. Start the website:

   ```bash
   npm run dev
   ```

The migration command builds the workspace packages, runs the MySQL migrations in dependency order, and performs an idempotent first-install seed. The seed creates the People Pulse Global company profile, service and community data, navigation tree, footer, theme typography, website essentials, recruitment form/process settings, CMS content-type/field registry and MySQL data-pipeline registry. It preserves existing saved settings when migrations are rerun.

## Hostinger deployment

Follow [`HOSTINGER-DEPLOYMENT.md`](./HOSTINGER-DEPLOYMENT.md) for creating the database in hPanel, setting the `DATABASE_URL`, configuring the Node.js app, and running the migration, build and start commands.

The production sequence is:

```bash
npm install
npm run cms:migrate
npm run build
npm run start
```

Do not start the production server before the MySQL migrations and seed have completed. Do not put real credentials in Git or public assets.

## Useful scripts

- `npm run env:check` — verify that a valid MySQL `DATABASE_URL` is present without printing credentials.
- `npm run db:create-local` — create the named database on a local MySQL server.
- `npm run cms:build` — compile the CMS workspace packages.
- `npm run cms:migrate` — apply MySQL migrations and seed first-install PPG data.
- `npm run typecheck` — build CMS workspaces and typecheck the Next.js app.
- `npm run cms:audit-routes` — statically verify legacy page coverage, Page Builder section renderer coverage and CMS-only public route patterns.
- `npm run cms:audit-ui` — verify homepage landing sections, database-backed News / Case Studies, public Page Builder styles, MySQL LONGBLOB schema and removal of AWS SDK requirements.
- `npm run cms:audit-sync` — verify that every selectable landing composition has a registered section type, a public renderer and matching data-source controls; also checks generic Page Builder renderer coverage, empty-selection behavior, alias duplication, legacy migration safety and stylesheet selectors.
- `npm run cms:audit-ui-sync` — verify route-aware duplicate-section handling, MySQL section persistence, service catalogue collection/order/motion synchronization, mobile drawer sizing, and theme-aware CMS contrast.
- `npm run cms:audit` — run all route/data, public UI, media, template, layout and UI/CMS synchronization audits.
- `npm run build` — typecheck and build the production website.
- `npm run dev` — build CMS workspaces and start Next.js on port 8000 using Webpack (avoids the recurring local Turbopack cache-corruption issue).
- `npm run start` — start the production Next.js server using the host-provided `PORT`.

## Notes

- The admin sidebar restores browser-stored preferences after hydration so its first server/client render remains identical.
- If a local `.next` cache is corrupted, stop the dev server before deleting it; `npm run dev` uses Webpack to avoid the affected Turbopack cache.

- The initial migration seed is English-only; legacy shared-schema language columns are left blank.
- Website configuration is stored in MySQL and is editable through the relevant CMS sections. Public pages do not silently switch to a Drive snapshot or bundled company-content fallback when a database record is missing.
- New public media binaries and private applicant files are stored in MySQL `media_blobs` as `LONGBLOB`; no AWS/S3 credentials or external object-storage service is required. CMS uploads are currently limited to 4 MB per file. Back up `media_blobs` together with the rest of the CMS database. Older files that exist only in a private external bucket must be uploaded again through CMS Media to move their bytes into MySQL.


## Page Builder, navigation pages and Site Content collections

- Every navigation item of type **Page** creates its page document in MySQL. Folder and external-link items do not create pages. Existing page-type menu items are repaired into editable page documents when the Page Builder index is opened.
- Page Builder lists those documents with their navigation parent path and level. Nested navigation pages can be edited independently.
- Site Content exposes the People Pulse Global content model: **Services**, **Service Processes**, **Company Strengths**, **Projects**, **News**, **Team**, **Notices**, **Resources**, **Jobs**, **Case Studies** and **Statistics**. Recruitment job management and Site Content use the same Job records.
- Most Site Content types, including services and jobs, can be published under any existing page. The destination selector shows the full navigation path and level, so a service can be placed under `Services → Recruitment & Employment`. News and case studies retain their dedicated canonical collection routes.
- Child service records assigned to a service detail page are listed on that public service page and each child opens its own CMS detail route. Top-level service records remain on `/services`.
- A Page Builder section can connect to a collection of one PPG content type. Services, service processes, company strengths, projects, news, team, statistics, notices, resources, jobs and case studies can be selected. The section can include published records assigned to that page or an explicit selected list. Collections are read from MySQL on generic Page Builder pages; their record links resolve to CMS detail pages.
- The standard PPG `/services` and `/careers` templates also read their service/job records from MySQL. Jobs are not pre-populated with invented vacancies: publish real vacancies from Site Content or Recruitment.
- Run `npm run cms:migrate` after updating the source so the `service` type, field registry and existing PPG service catalogue are registered in MySQL. Re-running the seed updates registry metadata but does not overwrite edited content records.


## Fully editable page structure

The homepage and legacy public route catalogue are seeded as Page Builder documents in MySQL. The homepage hero is an editable carousel section; internal page banners can be shown or hidden from Page Builder configuration. All 15 Page Builder schema section types have a public renderer. The 13 implemented section types can be added to new pages; the legacy `diagram` and `donation` types are retained only to keep old saved documents readable and are not offered as new sections. The sync audit checks all 19 landing compositions against the public renderer and Page Builder source controls. Collection-backed sections resolve their currently published MySQL records when rendered. See [PPG-TEMPLATE-RECOVERY.md](./PPG-TEMPLATE-RECOVERY.md) for the current template migration, [PPG-UI-IMPLEMENTATION-COMPLETION.md](./PPG-UI-IMPLEMENTATION-COMPLETION.md) for UI implementation notes, and [PPG-PAGEBUILDER-BUILD-FIX.md](./PPG-PAGEBUILDER-BUILD-FIX.md) for Page Builder build details.

## Supplied template UI and CMS migration

The public website uses the supplied People Pulse Global template, not the legacy Archive-style homepage. Its canonical Page Builder document is rendered as the template header and hero, animated full service catalogue with category-level CMS offerings, working-principles cards, mission/vision/values, company facts, retained visa and community content, editorial rails, and the contact/enquiry form. The shared footer, responsive navigation, theme toggle and floating contact actions remain CMS-backed. Inner pages use the same template UI primitives and Page Builder section renderers. The internal `/services` route has a single service-catalogue slot; its selected Site Content service records, order, visibility and motion settings are read from the same Page Builder section.

The editable template structure is seeded by `scripts/ppg-page-seed.ts`, called from `scripts/migrate-cms.ts`. The homepage seed is version 18. On the next `npm run db:seed` or `npm run db:seed:run`, installations created by previous versions are upgraded to the supplied template order. The v18 repair also turns on every managed homepage section once, fixing databases where only the hero remained visible. Existing authored section values and unknown custom sections are retained; the migration does not replace administrator-authored internal pages. Subsequent individual visibility changes remain editable in Page Builder. The service catalogue is stored as normal MySQL Site Content `service` records: top-level service records live under `/services`, while the individually editable category offerings are child records under their parent service detail route.

Run after updating the project source:

```bash
npm ci
npm run db:seed
npm run dev
```

For a production deployment, configure `DATABASE_URL`, run `npm run cms:migrate`, then `npm run build` and `npm run start`. If the MySQL homepage document is missing or has no visible sections, the public route shows an explicit CMS recovery message with a link to `/admin` rather than silently inventing website data. The migration is required before the public template can render its database-owned content.

## Verify the People Pulse Global project root

The distributable archive contains a top-level `ppg-ui-repair/` directory. Run npm commands from that directory, not from a neighbouring application or a parent folder:

```bash
cd /path/to/People-Pulse-Global/ppg-ui-repair
npm run ppg:verify-root
npm run db:seed
npm run dev
```

The root check confirms that the active `package.json` is `ppg-frontend` and that the MySQL CMS seed script and CMS workspaces are present. A different package name (for example, `business-operations-platform`) means the terminal is in a different project checkout.

## Public layout stability and CMS synchronization

The final public-site CSS layer normalizes template and CMS containers, reduces oversized section/card footprints and blank bands, prevents grid/flex children and long strings from widening the viewport, constrains embedded media, and makes CMS tables scroll inside their own wrappers. Content sections remain content-sized; no fixed viewport height is used to clip long forms, catalogues or CMS-authored copy. The mobile navigation drawer fills the available device viewport, keeps its close/brand header and contact action in place, and scrolls the menu independently.

Page Builder flags repeated landing compositions, repeated content feeds and identical authored sections. The same duplicate policy runs in the MySQL save path, and public renderers deduplicate content defensively. For `/services`, only one service-feed section may own the full catalogue. Its collection selection/order and its `Service catalogue motion` controls are stored together on the Page Builder section. Motion settings include fly-in/fly-out or fade/scale, left/right/alternate direction and calm/balanced/dynamic speed. CMS typography colours resolve separately in light and dark themes.

Run `npm run cms:audit-layout` for layout checks and `npm run cms:audit-ui-sync` for route/section/CMS synchronization checks; `npm run cms:audit` runs the full suite.


## Latest CMS UI repair (v26)

The shared CMS frame now uses shrink-safe full-width data panels, a consistent semantic sidebar palette, visible card borders, contained toolbars, and responsive workspace/table layouts. Small icon buttons and checkbox/radio controls are no longer globally forced to 40px high. The CMS DataContainer default height is bounded below the viewport to leave room for the fixed header and status areas. These changes are scoped to `.admin-theme-root` and do not alter public sections or MySQL content. Run `npm run cms:audit-admin-ux` for the new 11-check regression suite; `npm run cms:audit` includes it. See [PPG-V26-CMS-UI-REPAIR.md](./PPG-V26-CMS-UI-REPAIR.md).

## Latest UI repair (v25)

The mobile navigation is body-portaled and explicitly fixed above the page with a full-height scrollable drawer, a pinned Contact action, keyboard focus management and Safari-compatible breakpoint handling. The homepage Contact section has a larger layout and form controls. Page Builder light/dark section colour overrides now apply only when a value exists for the active theme, preserving inherited template colours when that value is unset. See [PPG-V25-MOBILE-DRAWER-CONTACT-COLOUR-FIX.md](./PPG-V25-MOBILE-DRAWER-CONTACT-COLOUR-FIX.md).

## CMS navigation and editor guidance refinement

The admin sidebar now suppresses section headings when a navigation section contains only one destination, and collapsible navigation groups with a single child are flattened into direct links. Empty groups are omitted. This keeps grouping meaningful without adding extra clicks. Permanent page-structure guidance in the Page Builder and Site Pages workspace has also been shortened to concise, actionable hints; actual editing controls and validation remain unchanged.

Run `npm run cms:audit-nav-density` as part of the standard CMS audit to verify these rules.

### Screenshot-driven UI refinements (v28)

The responsive layer now keeps service catalogue headings and their illustrations in a single mobile column, prevents mid-word title breaks, preserves contrast on the focus, purpose and process sections, and shows one complete process card at a time on phones. The CMS sidebar now groups each navigation category together and opens as a full-screen mobile drawer. The Page Builder page picker is height-bounded on phones, content-edit dialogs use a wider desktop canvas, and portfolio brand fields use the full available editor width. Run `npm run cms:audit-screenshot-fixes` to check these regressions alongside the standard CMS audit suite.

## Premium UI polish

The public PPG template and CMS now share a restrained premium visual layer: editorial display typography, a refined slate/teal palette with a brass accent token, calmer card elevation, consistent control radii, clearer keyboard focus, table hierarchy, subtle hover feedback, and reduced-motion support. The additions are CSS-scoped to `.ppg-template-site` and `.admin-theme-root`; they do not alter CMS routes, database content, or the MySQL persistence model.

Run `npm run cms:audit-premium` to verify the premium styling guardrails, or use the full `npm run cms:audit` suite.

## Public form security and traffic protection

Public contact, newsletter and recruitment submissions are validated on the server with Zod schemas. JSON bodies are streamed through a byte-limited reader before parsing; browser cross-origin posts are rejected; honeypot fields catch basic automated submissions; and rate limits are enforced with atomic counters in the existing MySQL `public_api_rate_limits` table. Rate-limit responses include `Retry-After`.

For effective per-client throttling, configure exactly one trusted ingress IP header in the deployment environment, and only when the ingress proxy/CDN strips any client-supplied copy and overwrites it:

- Cloudflare-proxied origin: `TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip`
- Vercel: `TRUSTED_CLIENT_IP_HEADER=x-vercel-forwarded-for`
- A trusted reverse proxy that overwrites the header: `TRUSTED_CLIENT_IP_HEADER=x-real-ip`

Never trust `X-Forwarded-For` directly or set a trusted header when clients can reach the origin without passing through the configured proxy. Place the production domain behind Cloudflare (or an equivalent CDN/WAF), enable DDoS protection and managed challenge rules, rate-limit `/api/*` at the edge, and restrict direct origin access to the CDN where the hosting provider supports it. Application rate limiting protects form/database work; it cannot absorb volumetric network-layer DDoS traffic by itself.

Run `npm run cms:audit-security` to verify the public form security controls. No new database table is required; the existing core MySQL rate-limit table is used.

### Mobile service-card carousel (v34)
The public service jump cards switch to a native swipe-and-snap carousel on mobile screens (up to 767px). Desktop/tablet grid layouts and CMS mobile visibility settings are preserved. Run `npm run cms:audit-mobile-carousel` to validate this behaviour.

## Site visibility and welcome guides (v35)

Open **CMS → Settings → Site configuration → Website identity → Public website visibility** to switch between:

- **Live Mode** — visitors receive the published MySQL Page Builder pages.
- **Parking Mode** — public page routes display the branded holding page and receive `noindex`/`nofollow` metadata. The CMS login, admin workspace and CMS APIs remain available so administrators can continue editing and switch back to Live Mode.

The parking heading and message are editable in the same UI. The visibility object is stored in the active `cms_sites.settings` JSON column in MySQL; no environment-variable change or migration is required. Use the existing **Save configuration** action to apply the change.

The public-site welcome guide explains service discovery, mobile swipe navigation, vacancies and contact options. The authenticated CMS now has its own first-login quick-start guide covering Page Builder, Site Content, website settings, Live/Parking Mode and publishing. Guide completion is stored in the browser and does not affect site content.

Configuration note: credentials, database URLs, SMTP passwords, API keys and trusted proxy settings remain deployment secrets and must be managed through the hosting environment, not stored in public website settings. CMS-editable site configuration is exposed in the Site Configuration UI; advanced non-secret settings remain available in its structured JSON editor. Plugin-specific options remain in their respective module workspaces.
