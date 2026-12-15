import 'server-only'
import mysql, { type Pool, type PoolOptions, type ResultSetHeader } from 'mysql2/promise'
import { drizzle as drizzleMysql } from 'drizzle-orm/mysql2'
import { MySqlDialect } from 'drizzle-orm/mysql-core'
import type { SQL } from 'drizzle-orm'
import { normalizeMySqlSql } from './mysql-compat.js'

export type CmsQueryResult = {
  rows: Array<Record<string, unknown>>
  rowCount: number
  insertId?: number
  affectedRows?: number
}

const dialect = new MySqlDialect()

type GlobalWithCmsPool = typeof globalThis & { __cmsKitMySqlPool?: Pool }

function parseDatabaseUrl(raw: string): PoolOptions {
  let url: URL
  try { url = new URL(raw) } catch { throw new Error('DATABASE_URL must be a valid mysql:// or mariadb:// URL.') }
  if (!['mysql:', 'mariadb:'].includes(url.protocol)) throw new Error('DATABASE_URL must use mysql:// or mariadb://.')
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''))
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  const port = url.port ? Number(url.port) : 3306
  if (!host || !database) throw new Error('DATABASE_URL must include a MySQL host and database name.')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('DATABASE_URL contains an invalid MySQL port.')
  const sslValue = (url.searchParams.get('ssl') || '').toLowerCase()
  const ssl = ['true', '1', 'required'].includes(sslValue) || url.searchParams.get('sslmode') === 'require'
  const isLoopbackHost = ['127.0.0.1', 'localhost', '::1'].includes(host)
  const configuredLimit = Number(process.env.CMS_DB_POOL_MAX)
  const connectionLimit = Number.isFinite(configuredLimit) && configuredLimit > 0
    ? Math.max(1, Math.min(10, Math.floor(configuredLimit)))
    : 5
  return {
    host,
    port,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    waitForConnections: true,
    connectionLimit,
    queueLimit: 0,
    enableKeepAlive: true,
    connectTimeout: 10_000,
    // MySQL 8 commonly defaults to caching_sha2_password. Permit public-key
    // retrieval only for loopback connections; remote production databases
    // must use TLS or a separately trusted server public key.
    allowPublicKeyRetrieval: isLoopbackHost,
    timezone: 'Z',
    charset: 'UTF8MB4_UNICODE_CI',
    decimalNumbers: true,
    supportBigNumbers: true,
    bigNumberStrings: false,
    ssl: ssl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  }
}

function countPlaceholders(value: string) {
  // mysql2 binds only real parameter markers. A question mark inside a quoted
  // string, identifier, or SQL comment is literal text and must not affect the
  // parameter slice used by UPDATE ... RETURNING compatibility reads.
  let count = 0
  let quote: "'" | '"' | '`' | null = null
  let lineComment = false
  let blockComment = false
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]
    const next = value[index + 1]
    if (lineComment) { if (char === '\n') lineComment = false; continue }
    if (blockComment) { if (char === '*' && next === '/') { blockComment = false; index += 1 }; continue }
    if (quote) {
      if (char === '\\') { index += 1; continue }
      if (char === quote) {
        if (next === quote) { index += 1; continue }
        quote = null
      }
      continue
    }
    if (char === '-' && next === '-' && (index + 2 >= value.length || /\s/.test(value[index + 2]))) { lineComment = true; index += 1; continue }
    if (char === '#') { lineComment = true; continue }
    if (char === '/' && next === '*') { blockComment = true; index += 1; continue }
    if (char === "'" || char === '"' || char === '`') { quote = char; continue }
    if (char === '?') count += 1
  }
  return count
}
function quoteIdentifier(value: string) { return `\`${value.replace(/`/g, '')}\`` }
function returningColumns(value: string) {
  return value.trim() === '*' ? '*' : value.split(',').map((column) => column.trim()).join(', ')
}

/** Executes one MySQL statement while supporting the small legacy RETURNING subset used by CMS Kit. */
async function executeCompatible(pool: Pool, sourceSql: string, params: unknown[] = []): Promise<CmsQueryResult> {
  const returningMatch = sourceSql.match(/\s+RETURNING\s+([\s\S]+?)\s*;?\s*$/i)
  let statement = sourceSql.trim().replace(/;\s*$/, '')
  if (!returningMatch) {
    statement = normalizeMySqlSql(statement)
    const [result] = await pool.execute(statement, params as never[])
    if (Array.isArray(result)) return { rows: result as Array<Record<string, unknown>>, rowCount: result.length }
    const header = result as ResultSetHeader
    return { rows: [], rowCount: Number(header.affectedRows || 0), insertId: Number(header.insertId || 0), affectedRows: Number(header.affectedRows || 0) }
  }

  // DML inside data-modifying CTEs requires a MySQL-specific transaction rewrite at the call site.
  if (/^WITH\b/i.test(statement)) throw new Error('This CMS query uses an unsupported data-modifying CTE and must be rewritten for MySQL.')
  const projection = returningColumns(returningMatch[1])
  statement = statement.replace(/\s+RETURNING\s+[\s\S]+?\s*;?\s*$/i, '')

  const insertMatch = statement.match(/^INSERT\s+(?:IGNORE\s+)?INTO\s+`?([A-Za-z0-9_]+)`?/i)
  if (insertMatch) {
    const normalized = normalizeMySqlSql(statement)
    const [result] = await pool.execute(normalized, params as never[])
    const header = result as ResultSetHeader
    const id = Number(header.insertId || 0)
    if (!id) return { rows: [], rowCount: Number(header.affectedRows || 0), insertId: id, affectedRows: Number(header.affectedRows || 0) }
    const [rows] = await pool.execute(`SELECT ${projection} FROM ${quoteIdentifier(insertMatch[1])} WHERE id = ?`, [id])
    const resultRows = rows as Array<Record<string, unknown>>
    return { rows: resultRows, rowCount: resultRows.length, insertId: id, affectedRows: Number(header.affectedRows || 0) }
  }

  const updateMatch = statement.match(/^UPDATE\s+`?([A-Za-z0-9_]+)`?(?:\s+(?:AS\s+)?([A-Za-z][A-Za-z0-9_]*))?\s+SET\s+[\s\S]+\s+WHERE\s+([\s\S]+)$/i)
  if (updateMatch) {
    const [, table, alias, whereClause] = updateMatch
    const whereParams = params.slice(params.length - countPlaceholders(whereClause))
    const from = `${quoteIdentifier(table)}${alias ? ` ${alias}` : ''}`
    const [before] = await pool.execute(`SELECT id FROM ${from} WHERE ${normalizeMySqlSql(whereClause)}`, whereParams as never[])
    const ids = (before as Array<{ id: number | string }>).map((row) => Number(row.id)).filter(Number.isFinite)
    const normalized = normalizeMySqlSql(statement)
    const [result] = await pool.execute(normalized, params as never[])
    const header = result as ResultSetHeader
    if (!ids.length) return { rows: [], rowCount: 0, affectedRows: Number(header.affectedRows || 0) }
    const placeholders = ids.map(() => '?').join(', ')
    const [after] = await pool.execute(`SELECT ${projection} FROM ${quoteIdentifier(table)} WHERE id IN (${placeholders})`, ids)
    const resultRows = after as Array<Record<string, unknown>>
    return { rows: resultRows, rowCount: resultRows.length, affectedRows: Number(header.affectedRows || 0) }
  }

  const deleteMatch = statement.match(/^DELETE\s+FROM\s+`?([A-Za-z0-9_]+)`?\s+WHERE\s+([\s\S]+)$/i)
  if (deleteMatch) {
    const [, table, whereClause] = deleteMatch
    const normalizedWhere = normalizeMySqlSql(whereClause)
    const [before] = await pool.execute(`SELECT ${projection} FROM ${quoteIdentifier(table)} WHERE ${normalizedWhere}`, params as never[])
    const rows = before as Array<Record<string, unknown>>
    const normalized = normalizeMySqlSql(statement)
    const [result] = await pool.execute(normalized, params as never[])
    const header = result as ResultSetHeader
    return { rows, rowCount: rows.length, affectedRows: Number(header.affectedRows || 0) }
  }

  throw new Error('Unsupported MySQL RETURNING query. Rewrite this statement using insertId or a follow-up SELECT.')
}

function createDb(url: string | undefined) {
  if (!url) return null
  const globalPool = globalThis as GlobalWithCmsPool
  if (!globalPool.__cmsKitMySqlPool) {
    const pool = mysql.createPool(parseDatabaseUrl(url))
    // All CMS timestamps are stored and interpreted in UTC, regardless of the
    // hosting provider's server timezone. The SET is queued before the pool
    // hands a newly opened connection to the first application query.
    pool.on('connection', (connection) => {
      // mysql2 emits the underlying callback-style connection on this event,
      // even when the pool was created from the promise API.
      const callbackConnection = connection as unknown as {
        query: (statement: string, callback: (error: Error | null) => void) => unknown
      }
      callbackConnection.query('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci', (collationError) => {
        if (collationError) {
          console.error('Unable to set the MySQL connection collation to utf8mb4_unicode_ci.', collationError)
          return
        }
        callbackConnection.query("SET time_zone = '+00:00'", (timezoneError) => {
          if (timezoneError) console.error('Unable to set the MySQL session timezone to UTC.', timezoneError)
        })
      })
    })
    globalPool.__cmsKitMySqlPool = pool
  }
  const pool = globalPool.__cmsKitMySqlPool
  const drizzleDb = drizzleMysql(pool)
  const execute = async (query: SQL): Promise<CmsQueryResult> => {
    const compiled = dialect.sqlToQuery(query)
    return executeCompatible(pool, compiled.sql, compiled.params)
  }
  return new Proxy(drizzleDb, {
    get(target, property) {
      if (property === 'execute') return execute
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

type DrizzleMysqlDb = ReturnType<typeof drizzleMysql>
export type CmsDbExecutor = (query: SQL) => Promise<CmsQueryResult>
export type CmsDb = Omit<DrizzleMysqlDb, 'execute'> & { execute: CmsDbExecutor }
export const db = createDb(process.env.DATABASE_URL?.trim()) as CmsDb | null

/** Close the process-wide pool after standalone migration/seed commands complete. */
export async function closeDbPool(): Promise<void> {
  const globalPool = globalThis as GlobalWithCmsPool
  const pool = globalPool.__cmsKitMySqlPool
  if (!pool) return
  await pool.end()
  delete globalPool.__cmsKitMySqlPool
}

/** Run a group of CMS writes on one MySQL connection and commit them atomically. */
export async function withDbTransaction<T>(work: (execute: CmsDbExecutor) => Promise<T>): Promise<T> {
  const pool = (globalThis as GlobalWithCmsPool).__cmsKitMySqlPool
  if (!pool) throw new Error('MySQL database is not configured.')
  const connection = await pool.getConnection()
  let transactionStarted = false
  try {
    await connection.beginTransaction()
    transactionStarted = true
    const execute = async (query: SQL) => {
      const compiled = dialect.sqlToQuery(query)
      return executeCompatible(connection as unknown as Pool, compiled.sql, compiled.params)
    }
    const result = await work(execute)
    await connection.commit()
    transactionStarted = false
    return result
  } catch (error) {
    if (transactionStarted) await connection.rollback().catch(() => undefined)
    throw error
  } finally {
    connection.release()
  }
}

export async function executeRawMigration(source: string): Promise<void> {
  const pool = (globalThis as GlobalWithCmsPool).__cmsKitMySqlPool
  if (!pool) throw new Error('MySQL database is not configured.')
  // The bundled MySQL migrations contain ordinary DDL statements without stored routines.
  const statements = source.split(';').map((statement) => statement.trim()).filter(Boolean)
  for (const statement of statements) await pool.query(statement)
}

export function isTransientDatabaseError(error: unknown): boolean {
  const seen = new Set<object>()
  let current: unknown = error
  while (current) {
    if (typeof current === 'object') { if (seen.has(current)) break; seen.add(current) }
    const message = current instanceof Error ? current.message : typeof current === 'string' ? current : ''
    if (/circuit breaker is open|fetch failed|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|UND_ERR|socket|network|connection (?:terminated|closed|refused|timed out)|server closed the connection|too many connections|too many requests|rate limit/i.test(message)) return true
    if (typeof current === 'object' && current !== null) {
      const detail = current as { code?: unknown; errno?: unknown; status?: unknown; statusCode?: unknown; cause?: unknown }
      const code = String(detail.code || detail.errno || '')
      const status = Number(detail.status ?? detail.statusCode)
      if (/^(?:08|ER_CON_COUNT_ERROR|PROTOCOL_CONNECTION_LOST|PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR)/.test(code) || ['ECONNRESET','ECONNREFUSED','ETIMEDOUT','EHOSTUNREACH','ENETUNREACH','EAI_AGAIN'].includes(code) || [408,425,429,500,502,503,504].includes(status)) return true
      current = detail.cause
    } else current = undefined
  }
  return false
}

let consecutiveTransientFailures = 0
let circuitOpenUntil = 0
let halfOpenProbeInFlight = false
class DatabaseCircuitOpenError extends Error {
  constructor() { super('MySQL circuit breaker is open after repeated transient failures.'); this.name = 'DatabaseCircuitOpenError' }
}
function isSafePreConnectionRetry(error: unknown): boolean {
  const seen = new Set<object>(); let current: unknown = error
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current); const detail = current as { code?: unknown; cause?: unknown; message?: unknown }
    const message = current instanceof Error ? current.message : String(detail.message || '')
    const code = String(detail.code || '')
    if (/^(?:ECONNREFUSED|EAI_AGAIN|ENETUNREACH|ENOTFOUND|ETIMEDOUT|PROTOCOL_CONNECTION_LOST)$/.test(code) || /\b(?:ECONNREFUSED|EAI_AGAIN|ENETUNREACH|ENOTFOUND|ETIMEDOUT)\b/i.test(message)) return true
    current = detail.cause
  }
  return false
}
export async function withDbRetry<T>(operation: () => Promise<T>, retries = 1): Promise<T> {
  const now = Date.now()
  if (circuitOpenUntil > now) throw new DatabaseCircuitOpenError()
  const halfOpen = circuitOpenUntil > 0
  if (halfOpen && halfOpenProbeInFlight) throw new DatabaseCircuitOpenError()
  if (halfOpen) halfOpenProbeInFlight = true
  try {
    let lastError: unknown
    for (let attempt = 0; attempt <= Math.max(0, retries); attempt += 1) {
      try { const result = await operation(); consecutiveTransientFailures = 0; circuitOpenUntil = 0; return result }
      catch (error) {
        lastError = error
        if (isTransientDatabaseError(error)) { consecutiveTransientFailures += 1; if (consecutiveTransientFailures >= 3 || halfOpen) circuitOpenUntil = Date.now() + 30_000 }
        if (attempt >= retries || !isSafePreConnectionRetry(error)) throw error
        await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)))
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Database request failed.')
  } finally { if (halfOpen) halfOpenProbeInFlight = false }
}