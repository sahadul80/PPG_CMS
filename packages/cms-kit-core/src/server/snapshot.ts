/**
 * Optional read-only failover hook.
 *
 * A host may mirror tables to external storage and serve reads from those snapshots when the
 * primary database was unavailable. That behaviour is optional, so core only defines the provider contract.
 * A plugin (or the host app) can call `registerSnapshotProvider()`; without one every read returns `null`
 * and callers fall through to their normal error handling.
 */
import type { JsonObject } from '../types/json.js'
type Row = JsonObject
export type SnapshotInfo = { rows: Row[]; exportedAt: string; ageMs: number }
export type SnapshotProvider = {
  readTable(table: string): Promise<Row[] | null>
  readTableInfo?(table: string): Promise<SnapshotInfo | null>
  readManifestInfo?(): Promise<{ exportedAt?: string; ageMs?: number; snapshots?: unknown[] } | null>
  readMediaById?(id: number): Promise<DriveMediaBackup | null>
  readMediaByKey?(key: string): Promise<DriveMediaBackup | null>
}
export type DriveMediaBackup = {
  id: number
  storageKey: string | null
  storageBucket: string | null
  src: string | null
  contentType: string
  sizeBytes: number
  status: string
  isPublic: boolean
  kind: string
  data: Buffer
  snapshotAt: string
  snapshotAgeMs: number
}

const KEY = '__cmsKitSnapshotProvider'
type G = typeof globalThis & { [KEY]?: SnapshotProvider }

export function registerSnapshotProvider(provider: SnapshotProvider | null) { (globalThis as G)[KEY] = provider ?? undefined }
const provider = () => (globalThis as G)[KEY]

export async function readDriveTableSnapshot(table: string): Promise<Row[] | null> {
  try { return (await provider()?.readTable(table)) ?? null } catch { return null }
}
export async function readDriveTableSnapshotInfo(table: string): Promise<SnapshotInfo | null> {
  const active = provider()
  if (!active) return null
  try {
    if (active.readTableInfo) return await active.readTableInfo(table)
    const rows = await active.readTable(table)
    return rows ? { rows, exportedAt: new Date().toISOString(), ageMs: 0 } : null
  } catch { return null }
}
export async function readDriveSnapshotManifestInfo() {
  try { return (await provider()?.readManifestInfo?.()) ?? null } catch { return null }
}
export async function readDriveBackedMediaById(id: number): Promise<DriveMediaBackup | null> {
  try { return (await provider()?.readMediaById?.(id)) ?? null } catch { return null }
}
export function hasSnapshotProvider() { return Boolean(provider()) }
export async function readDriveBackedMediaByKey(key: string): Promise<DriveMediaBackup | null> {
  try { return (await provider()?.readMediaByKey?.(key)) ?? null } catch { return null }
}
