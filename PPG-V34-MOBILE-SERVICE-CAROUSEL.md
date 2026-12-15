# PPG v34 — Mobile service-card carousel

## Change
- The service jump-card row in the public service catalogue becomes a native horizontal swipe carousel at viewport widths up to 767px.
- Cards use responsive slide widths, start alignment and mandatory scroll snapping; the next card remains partially visible as a swipe affordance.
- iOS momentum scrolling, horizontal overscroll containment and a subtle scrollbar are enabled.
- CMS `hideOnMobile` visibility remains respected.
- Desktop and tablet layouts above the mobile breakpoint are unchanged.
- No carousel dependency or JavaScript state was added; native scrolling keeps the interaction lightweight and accessible.

## Validation
- `npm run cms:audit`: passed, including the new mobile-carousel audit (8/8).
- Full semantic TypeScript check, Next.js build and browser/device testing were not run in this environment because dependencies are not installed.
