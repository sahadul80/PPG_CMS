# People Pulse Global — v33 public form security

## Implemented

- Strict Zod server-side schemas for contact enquiries and newsletter subscriptions.
- Existing configurable recruitment fields remain validated by the recruitment form configuration validator; the request envelope is also Zod-validated.
- JSON request bodies are streamed and capped before parsing (12 KB contact, 2 KB newsletter, 32 KB recruitment application).
- Same-origin checks reject browser cross-origin form posts.
- Hidden honeypot fields are wired into the newsletter and recruitment form clients and checked by the server.
- Atomic, MySQL-backed public request limits cover contact enquiries, newsletter subscriptions, job applications and resume uploads. Rate-limited responses include `Retry-After`.
- Resume upload checks the declared multipart body size before parsing and retains PDF signature, MIME, extension and 4 MB file checks.
- Generic server errors avoid returning database/provider internals to public clients.

## Deployment requirement

Set `TRUSTED_CLIENT_IP_HEADER` only to a header that the trusted ingress proxy/CDN overwrites after stripping client-provided values. Recommended values are `cf-connecting-ip` for a Cloudflare-proxied origin, `x-vercel-forwarded-for` for Vercel, or `x-real-ip` for a trusted reverse proxy. Do not trust arbitrary `X-Forwarded-For` values.

For volumetric DDoS protection, put the production hostname behind Cloudflare or an equivalent CDN/WAF, enable its managed DDoS and bot protections, apply edge rate limits to `/api/*`, and restrict direct origin access where supported. The application-level MySQL rate limiter protects application/database work but cannot absorb network-layer floods by itself.

## Validation

- Public form security audit: 14/14 checks passed.
- Full existing CMS audit suite, including security: passed.
- TypeScript syntax transpilation: 8 modified TS/TSX files, 0 syntax errors.
- `package.json` JSON parse and audit script syntax: passed.
- Full semantic TypeScript check, Next.js build, browser tests and live MySQL rate-limit test were not run because project dependencies are not installed in this environment.

No new database table or schema migration is required. The existing `public_api_rate_limits` table from CMS core is used.
