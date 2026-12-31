import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ExportLog, Memo, Note, NoteMemoLink } from './types'

interface Schema extends DBSchema {
  memos: { key: string; value: Memo }
  notes: { key: string; value: Note }
  links: { key: string; value: NoteMemoLink }
  images: { key: string; value: { id: string; blob: Blob; ext: string } }
  exportLogs: { key: string; value: ExportLog }
}

let dbp: Promise<IDBPDatabase<Schema>> | null = null

export function getDb() {
  dbp ??= openDB<Schema>('one_page_db', 2, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('memos')) db.createObjectStore('memos', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('links')) db.createObjectStore('links', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('exportLogs')) db.createObjectStore('exportLogs', { keyPath: 'id' })
    },
  })
  return dbp
}
