import { createRequire } from 'node:module'
import mysql from 'mysql2/promise'

// @next/env is published as CommonJS in this dependency version. Load it via
// createRequire so this works from the project's ESM TypeScript scripts.
const { loadEnvConfig } = createRequire(import.meta.url)('@next/env') as typeof import('@next/env')
loadEnvConfig(process.cwd())

const raw = process.env.DATABASE_URL?.trim()
if (!raw) {
  throw new Error('DATABASE_URL is missing. Copy .env.local.example to .env.local and set your local MySQL credentials.')
}

const url = new URL(raw)
if (!['mysql:', 'mariadb:'].includes(url.protocol)) {
  throw new Error('DATABASE_URL must use mysql:// or mariadb://.')
}

const host = url.hostname.replace(/^\[|\]$/g, '')
if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
  throw new Error(`Refusing to create a database on non-local host "${host}". This command is local-development only.`)
}

const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''))
if (!/^[A-Za-z0-9_]+$/.test(databaseName)) {
  throw new Error('The local database name in DATABASE_URL must contain only letters, numbers, and underscores.')
}

const connection = await mysql.createConnection({
  host,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  // This script refuses non-loopback hosts above, so retrieving MySQL 8's
  // caching_sha2_password public key is confined to the local machine.
  allowPublicKeyRetrieval: true,
  connectTimeout: 10_000,
  charset: 'UTF8MB4_UNICODE_CI',
})

try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  process.stdout.write(`Local MySQL database "${databaseName}" is ready on ${host}:${url.port || '3306'}.\n`)
} finally {
  await connection.end()
}