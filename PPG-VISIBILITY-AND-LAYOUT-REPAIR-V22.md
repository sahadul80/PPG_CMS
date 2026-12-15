# PPG visibility and layout repair — v22

This update is based on the supplied 14 December 2026 screenshots.

## Screenshot-specific fixes

- Contact section now uses a balanced two-column desktop layout and stacks before the form gets cramped.
- Contact copy and email cards use explicit high-contrast foreground colours on the dark contact background in both light and dark application themes.
- The contact panel and every form field are constrained to their parent; the form collapses to one column when its available width is narrow.
- Five service-area cards use a defined desktop grid and balanced tablet/mobile arrangements instead of a minimum-width auto-fit row that can push cards beyond the viewport.
- Service-offering cards use a stable three-column desktop grid. Incomplete final rows are centred, including the fourth offering in a four-item set.
- Offering cards share equal row heights and their detail links align consistently without imposing fixed heights or clipping descriptions.
- Catalogue artwork, headings, sections and workflow gaps are reduced while preserving content-driven height and existing service animations.

## Data and CMS behaviour

No service records, CMS section records, page copy, image data, or database schema are changed. The update is presentation-only and retains the existing MySQL-backed content source and Page Builder configuration.

## Validation

Run `npm run cms:audit-layout` from the PPG project root. This archive has source-level/static checks; a production Next.js build and a live browser/database session must still be run in the configured local environment.
