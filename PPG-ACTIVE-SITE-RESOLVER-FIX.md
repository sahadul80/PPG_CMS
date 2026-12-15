# PPG active-site resolver build fix

The media upload/read APIs and the PPG site-content and recruitment packages import
`@cms-kit/core/server/activeSite`. The `@cms-kit/core` package was missing the
source module, so its TypeScript build failed with TS2307.

## Apply

Extract this patch at the repository root, preserving the directory structure.
It adds `packages/cms-kit-core/src/server/activeSite.ts` and extends the CMS
route audit to assert that the resolver remains present.

## Behaviour

- Resolves the configured site using `CMS_SITE_KEY` (default:
  `people-pulse-global`).
- Creates/updates the matching `cms_sites` row using the same environment
  convention as the Settings plugin.
- Returns the actual `cms_sites.id`; it does not hard-code a site ID.
- Keeps the server-only database resolver inside `@cms-kit/core`, avoiding a
  circular dependency on the Settings plugin.

## Verify

```bash
npm run cms:audit
npm run typecheck
npm run build
```

The CMS route audit passes 45/45 checks and the UI audit passes. A full package
TypeScript build was not run in the patch-preparation environment because its
`npm ci` did not complete; run the commands above in the project's installed
Node 22 environment.
