/** Normalize legacy SQL fragments to MySQL 8.0.13+ / MariaDB 10.6+ syntax. */
export function normalizeMySqlSql(input: string): string {
  let query = input

  // PostgreSQL schema qualification is not used by MySQL databases.
  query = query.replace(/\bpublic\./gi, '')

  // JSON path operators: data->>'key', data->'array'->0->>'key'.
  query = query.replace(/((?:[A-Za-z_][\w]*\.)*[A-Za-z_][\w]*)((?:\s*->>\s*'[^']+'|\s*->\s*'[^']+'|\s*->\s*\d+)+)/g, (_match, base: string, chain: string) => {
    const tokens = [...chain.matchAll(/->>\s*'([^']+)'|->\s*'([^']+)'|->\s*(\d+)/g)]
    let path = '$'
    let textResult = false
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index]
      if (token[1] !== undefined) { path += `.${token[1].replace(/'/g, "''")}`; textResult = index === tokens.length - 1 }
      else if (token[2] !== undefined) { path += `.${token[2].replace(/'/g, "''")}`; textResult = false }
      else { path += `[${token[3]}]`; textResult = false }
    }
    const extracted = `JSON_EXTRACT(${base}, '${path}')`
    return textResult ? `JSON_UNQUOTE(${extracted})` : extracted
  })

  query = query.replace(/jsonb_typeof\s*\(/gi, 'JSON_TYPE(')
    .replace(/jsonb_array_length\s*\(/gi, 'JSON_LENGTH(')
    .replace(/::jsonb\b/gi, '')
    .replace(/::text\b/gi, '')
    .replace(/::(?:int|integer|bigint|smallint)\b/gi, '')
    .replace(/::varchar(?:\s*\(\d+\))?/gi, '')
    .replace(/::character varying(?:\s*\(\d+\))?/gi, '')
    .replace(/::uuid\b/gi, '')

  // Simple MySQL casts emitted by raw SQL snippets.
  query = query.replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::date\b/gi, 'CAST($1 AS DATE)')
    .replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::integer\b/gi, 'CAST($1 AS SIGNED)')
    .replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::int\b/gi, 'CAST($1 AS SIGNED)')
    .replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::boolean\b/gi, 'CAST($1 AS UNSIGNED)')
    .replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::timestamptz\b/gi, 'CAST($1 AS DATETIME(3))')
    .replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::bigint\b/gi, 'CAST($1 AS SIGNED)')
    .replace(/(\?|\([^()]*\)|[A-Za-z_][\w.]*)::smallint\b/gi, 'CAST($1 AS SIGNED)')

  // Intervals and time-zone expressions.
  query = query.replace(/now\(\)\s*-\s*interval\s*'(\d+)\s+(seconds?|minutes?|hours?|days?)'/gi, (_m, n, unit) => `DATE_SUB(NOW(), INTERVAL ${n} ${unit.toUpperCase().replace(/S$/, '')})`)
    .replace(/now\(\)\s*\+\s*interval\s*'(\d+)\s+(seconds?|minutes?|hours?|days?)'/gi, (_m, n, unit) => `DATE_ADD(NOW(), INTERVAL ${n} ${unit.toUpperCase().replace(/S$/, '')})`)
    .replace(/now\(\)\s*-\s*\(\s*\?\s*\*\s*interval\s*'1 minute'\s*\)/gi, 'DATE_SUB(NOW(), INTERVAL ? MINUTE)')
    .replace(/now\(\)\s*\+\s*\(\s*\?\s*\*\s*interval\s*'1 minute'\s*\)/gi, 'DATE_ADD(NOW(), INTERVAL ? MINUTE)')
    .replace(/\(now\(\)\s+AT TIME ZONE\s+'Europe\/London'\)/gi, "CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', 'Europe/London')")
    .replace(/now\(\)\s+AT TIME ZONE\s+'Europe\/London'/gi, "CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', 'Europe/London')")

  // MySQL upsert syntax.
  if (/\bON CONFLICT\b[\s\S]*?\bDO NOTHING\b/i.test(query)) {
    query = query.replace(/\s+ON CONFLICT(?:\s*\([^)]*\))?\s+DO NOTHING\s*$/i, '')
    query = query.replace(/^\s*INSERT\s+INTO\b/i, 'INSERT IGNORE INTO')
  } else {
    query = query.replace(/\s+ON CONFLICT\s*\([^)]*\)\s+DO UPDATE SET/i, ' ON DUPLICATE KEY UPDATE')
    query = query.replace(/\bEXCLUDED\.([A-Za-z_][\w]*)/gi, 'VALUES($1)')
  }

  // MySQL regexp operator.
  query = query.replace(/\s+~\s+/g, ' REGEXP ')
  return query
}
