/*
 * Fail early when the CMS has no MySQL connection configured.
 * Next.js lists an environment file as loaded even when DATABASE_URL is absent
 * or blank, so this checks the actual value without printing credentials.
 */
const { loadEnvConfig } = require('@next/env')

// Load .env.local for local development and .env.production/.env for deployment.
loadEnvConfig(process.cwd(), false)

const raw = String(process.env.DATABASE_URL || '').trim()
if (!raw) {
  console.error(`\n[People Pulse Global] DATABASE_URL is missing or empty.\n\n` +
    `For local development on your Mac:\n` +
    `  1. Copy .env.local.example to .env.local (do not overwrite an existing file).\n` +
    `  2. Set DATABASE_URL to your local MySQL connection, for example:\n` +
    `     DATABASE_URL=mysql://root@127.0.0.1:3306/people_pulse_global\n` +
    `     or mysql://root:YOUR_PASSWORD@127.0.0.1:3306/people_pulse_global\n` +
    `  3. Start MySQL, then run npm run db:create-local and npm run cms:migrate.\n\n` +
    `For Hostinger, use the database host, name, user and password shown in hPanel.\n` +
    `Do not use the local example URL on Hostinger. Keep credentials private.\n`)
  process.exit(1)
}

let url
try {
  url = new URL(raw)
} catch {
  console.error('[People Pulse Global] DATABASE_URL is not a valid URL. Expected mysql:// or mariadb://...')
  process.exit(1)
}

if (!['mysql:', 'mariadb:'].includes(url.protocol)) {
  console.error('[People Pulse Global] DATABASE_URL must start with mysql:// or mariadb:// (not PostgreSQL).')
  process.exit(1)
}

let databaseName = ''
try {
  databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
} catch {
  console.error('[People Pulse Global] DATABASE_URL contains invalid percent-encoding in its database name.')
  process.exit(1)
}

if (!url.hostname || !url.username || !databaseName) {
  console.error('[People Pulse Global] DATABASE_URL must include a MySQL host, username and database name.')
  process.exit(1)
}

const port = url.port || '3306'
console.log(`[People Pulse Global] DATABASE_URL is configured for ${url.hostname}:${port}/${databaseName}. Credentials hidden.`)
