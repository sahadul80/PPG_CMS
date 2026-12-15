export type BoundedJsonResult =
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413 | 415; message: string }

/** Read JSON with a hard byte ceiling before parsing; Content-Length alone is not trusted. */
export async function readBoundedJson(request: Request, maxBytes = 16 * 1024): Promise<BoundedJsonResult> {
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) return { ok: false, status: 415, message: 'Send the form as JSON.' }
  const declaredLength = Number(request.headers.get('content-length') || 0)
  if (declaredLength > maxBytes) return { ok: false, status: 413, message: 'The submission is too large.' }
  if (!request.body) return { ok: false, status: 400, message: 'The submission is empty.' }
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) { await reader.cancel(); return { ok: false, status: 413, message: 'The submission is too large.' } }
      chunks.push(value)
    }
  } catch { return { ok: false, status: 400, message: 'The submission could not be read.' } }
  try {
    const bytes = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    return { ok: true, data: JSON.parse(new TextDecoder().decode(bytes)) as unknown }
  } catch { return { ok: false, status: 400, message: 'The submission contains invalid JSON.' } }
}

export function isSameOriginFormRequest(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try { return new URL(origin).origin === new URL(request.url).origin } catch { return false }
}
