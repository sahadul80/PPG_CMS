import { sql } from 'drizzle-orm'
import type { db } from './db.js'

type DatabaseExecutor = Pick<NonNullable<typeof db>, 'execute'>

type RequiredColumns = Record<string, readonly string[]>

/** Read-only guard shared by runtime modules. Only migrations may change the schema. */
export async function assertRequiredColumns(
  database: DatabaseExecutor,
  required: RequiredColumns,
  scope: string,
): Promise<void> {
  const tables = Object.keys(required)
  if (tables.length === 0) return

  const tableList = sql.join(tables.map((table) => sql`${table}`), sql`, `)
  const result = await database.execute(sql`
    SELECT
      TABLE_NAME AS table_name,
      COLUMN_NAME AS column_name
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME IN (${tableList})
  `)

  const found = new Map<string, Set<string>>()
  for (const row of result.rows as Array<Record<string, unknown>>) {
    // MySQL/MariaDB drivers and metadata tables can preserve field labels with
    // different casing. Use aliases above and retain a case-insensitive
    // fallback so a valid schema is never reported as entirely missing.
    const fields = new Map(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]))
    const rawTableName = fields.get('table_name')
    const rawColumnName = fields.get('column_name')
    if (rawTableName == null || rawColumnName == null) continue

    const tableName = String(rawTableName)
    const columns = found.get(tableName) ?? new Set<string>()
    columns.add(String(rawColumnName))
    found.set(tableName, columns)
  }

  const missing = Object.entries(required).flatMap(([table, columns]) =>
    columns.filter((column) => !found.get(table)?.has(column)).map((column) => `${table}.${column}`),
  )

  if (missing.length) {
    const preview = missing.slice(0, 30).join(', ')
    throw new Error(
      `${scope} database schema is incomplete (${preview}${missing.length > 30 ? ', …' : ''}). ` +
      'Runtime requests do not create or repair tables. Back up the database, then apply the committed migrations with npm run cms:migrate.',
    )
  }
}

