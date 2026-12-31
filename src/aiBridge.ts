// AI 정리 브릿지: 받은함과 선택한 노트의 메모를 맥 폴더(inbox.json)로 내보내고,
// AI가 정리한 결과(receipt.json)를 읽어 앱에서 비운 뒤 1줄 영수증을 남긴다.
import { openDB, type DBSchema } from 'idb'
import { getDb } from './db'
import { applyBridgeReceipt, ARCHIVE_NOTE_ID } from './store'
import { parseDate, type Memo, type Note } from './types'

type Perm = 'granted' | 'prompt' | 'denied'
type Dir = FileSystemDirectoryHandle & {
  queryPermission(d: { mode: 'readwrite' }): Promise<Perm>
  requestPermission(d: { mode: 'readwrite' }): Promise<Perm>
  removeEntry(name: string): Promise<void>
}

interface BridgeConfig {
  handle: Dir
  includedNoteIds: string[]
  reviewedMap?: Record<string, string>
  lastExportAt: number | null
  lastReceiptAt: number | null
}

interface BridgeSchema extends DBSchema {
  kv: { key: string; value: BridgeConfig }
}

const dbx = () =>
  openDB<BridgeSchema>('one_page_bridge', 1, {
    upgrade(db) {
      db.createObjectStore('kv')
    },
  })

const RW = { mode: 'readwrite' } as const
export const BULB = '💡'
const BULB_AT_START = /^\s*💡/
export const isIdeaBody = (body: string) => BULB_AT_START.test(body)

export const isBridgeSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window

const INBOX_FILE = 'inbox.json'
const RECEIPT_FILE = 'receipt.json'
const ATTACHMENTS_DIR = 'attachments'

export interface BridgeStatus {
  supported: boolean
  configured: boolean
  folderName: string | null
  permission: Perm | null
  includedNoteIds: string[]
  pendingCount: number
  reviewedCount: number
  hasReceipt: boolean
  lastExportAt: number | null
  lastReceiptAt: number | null
  error: string | null
  running: boolean
}

let status: BridgeStatus = {
  supported: isBridgeSupported(),
  configured: false,
  folderName: null,
  permission: null,
  includedNoteIds: [],
  pendingCount: 0,
  reviewedCount: 0,
  hasReceipt: false,
  lastExportAt: null,
  lastReceiptAt: null,
  error: null,
  running: false,
}
let lastError: string | null = null
const listeners = new Set<() => void>()
function setStatus(p: Partial<BridgeStatus>) {
  status = { ...status, ...p }
  listeners.forEach((l) => l())
}
export const subscribeBridge = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export const getBridgeStatus = () => status

async function loadConfig(): Promise<BridgeConfig | null> {
  try {
    return (await (await dbx()).get('kv', 'config')) ?? null
  } catch {
    return null
  }
}
async function saveConfig(c: BridgeConfig) {
  await (await dbx()).put('kv', c, 'config')
}
async function permissionOf(h: Dir): Promise<Perm> {
  try {
    return await h.queryPermission(RW)
  } catch {
    return 'prompt'
  }
}
async function hasFile(dir: Dir, name: string): Promise<boolean> {
  try {
    await dir.getFileHandle(name)
    return true
  } catch {
    return false
  }
}

function explain(e: unknown): string {
  const n = (e as DOMException)?.name
  if (n === 'NotAllowedError' || n === 'SecurityError') return '폴더 권한이 없어요. "권한 다시 허용"을 눌러 주세요.'
  if (n === 'NotFoundError') return '폴더를 찾을 수 없어요. 폴더를 다시 골라 주세요.'
  if (n === 'NoModificationAllowedError') return '폴더에 쓸 수 없어요. (다른 앱이 사용 중이거나 읽기 전용일 수 있어요)'
  return e instanceof Error ? e.message : String(e)
}

async function collectTargets(
  includedNoteIds: string[],
  reviewedMap: Record<string, string>,
  includeReviewed = false,
) {
  const db = await getDb()
  const [memos, notes, links] = await Promise.all([db.getAll('memos'), db.getAll('notes'), db.getAll('links')])
  const noteMap = new Map<string, Note>(notes.filter((n) => !n.isDeleted && n.id !== ARCHIVE_NOTE_ID).map((n) => [n.id, n]))
  const includedSet = new Set(includedNoteIds.filter((id) => noteMap.has(id)))

  const memoNotes = new Map<string, Note[]>()
  for (const l of links) {
    if (l.isDeleted || !l.memoId) continue
    const n = noteMap.get(l.noteId)
    if (!n) continue
    const arr = memoNotes.get(l.memoId) ?? []
    arr.push(n)
    memoNotes.set(l.memoId, arr)
  }

  const targets: { memo: Memo; source: 'inbox' | 'note'; notes: Note[] }[] = []
  let reviewedCount = 0
  for (const m of memos) {
    if (m.isDeleted) continue
    const attached = memoNotes.get(m.id) ?? []
    const inIncludedNote = attached.some((n) => includedSet.has(n.id))
    if (!m.inInbox && !inIncludedNote) continue
    const alreadyReviewed = reviewedMap[m.id] === m.updatedAt
    if (alreadyReviewed) {
      reviewedCount++
      if (!includeReviewed) continue
    }
    targets.push({ memo: m, source: m.inInbox ? 'inbox' : 'note', notes: attached })
  }
  targets.sort((a, b) => parseDate(a.memo.createdAt) - parseDate(b.memo.createdAt))
  return { targets, reviewedCount, includedNotes: [...includedSet].map((id) => noteMap.get(id)!).filter(Boolean) }
}

export async function refreshBridgeStatus() {
  if (!isBridgeSupported()) return
  const cfg = await loadConfig()
  if (!cfg) {
    setStatus({
      configured: false,
      folderName: null,
      permission: null,
      includedNoteIds: [],
      pendingCount: 0,
      reviewedCount: 0,
      hasReceipt: false,
      error: null,
    })
    return
  }
  const [permission, { targets, reviewedCount }, receiptExists] = await Promise.all([
    permissionOf(cfg.handle),
    collectTargets(cfg.includedNoteIds, cfg.reviewedMap ?? {}),
    hasFile(cfg.handle, RECEIPT_FILE),
  ])
  setStatus({
    configured: true,
    folderName: cfg.handle.name,
    permission,
    includedNoteIds: cfg.includedNoteIds,
    pendingCount: targets.length,
    reviewedCount,
    hasReceipt: receiptExists,
    lastExportAt: cfg.lastExportAt,
    lastReceiptAt: cfg.lastReceiptAt,
    error: lastError,
  })
}

export async function chooseBridgeFolder(): Promise<'cancelled' | 'ok'> {
  const picker = (window as unknown as { showDirectoryPicker: (o: object) => Promise<Dir> }).showDirectoryPicker
  let handle: Dir
  try {
    handle = await picker.call(window, { id: 'onepage-bridge', mode: 'readwrite', startIn: 'documents' })
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
    throw e
  }
  const prev = await loadConfig()
  lastError = null
  await saveConfig({
    handle,
    includedNoteIds: prev?.includedNoteIds ?? [],
    reviewedMap: prev?.reviewedMap ?? {},
    lastExportAt: prev?.lastExportAt ?? null,
    lastReceiptAt: prev?.lastReceiptAt ?? null,
  })
  await refreshBridgeStatus()
  return 'ok'
}

export async function reauthorizeBridge(): Promise<Perm> {
  const cfg = await loadConfig()
  if (!cfg) return 'denied'
  const p = await cfg.handle.requestPermission(RW)
  if (p === 'granted') lastError = null
  await refreshBridgeStatus()
  return p
}

export async function toggleIncludedNote(noteId: string) {
  const cfg = await loadConfig()
  if (!cfg) return
  const has = cfg.includedNoteIds.includes(noteId)
  const next = has ? cfg.includedNoteIds.filter((id) => id !== noteId) : [...cfg.includedNoteIds, noteId]
  await saveConfig({ ...cfg, includedNoteIds: next })
  await refreshBridgeStatus()
}

export async function exportToBridge(options?: { includeReviewed?: boolean }): Promise<{ count: number; imageCount: number }> {
  const cfg = await loadConfig()
  if (!cfg) throw new Error('먼저 브릿지 폴더를 골라 주세요.')
  if ((await permissionOf(cfg.handle)) !== 'granted') {
    const msg = '폴더 권한이 필요해요. "권한 다시 허용"을 눌러 주세요.'
    lastError = msg
    await refreshBridgeStatus()
    throw new Error(msg)
  }
  setStatus({ running: true })
  try {
    const includeReviewed = !!options?.includeReviewed
    const { targets, includedNotes } = await collectTargets(cfg.includedNoteIds, cfg.reviewedMap ?? {}, includeReviewed)
    const db = await getDb()
    let attDir: FileSystemDirectoryHandle | null = null
    let imageCount = 0

    const serializedMemos = []
    for (const { memo, source, notes } of targets) {
      let imagePath: string | null = null
      if (memo.type === 'image') {
        const img = await db.get('images', memo.id)
        if (img?.blob) {
          attDir ??= await cfg.handle.getDirectoryHandle(ATTACHMENTS_DIR, { create: true })
          const rawExt = (img.ext || memo.imageExt || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg'
          const fileName = `${memo.id}.${rawExt}`
          const imgFh = await attDir.getFileHandle(fileName, { create: true })
          const iw = await imgFh.createWritable()
          await iw.write(img.blob)
          await iw.close()
          imagePath = `${ATTACHMENTS_DIR}/${fileName}`
          imageCount++
        }
      }
      serializedMemos.push({
        id: memo.id,
        type: memo.type,
        body: memo.body,
        url: memo.url,
        linkTitle: memo.linkTitle,
        imagePath,
        isIdea: isIdeaBody(memo.body) || notes.some((n) => n.icon === 'idea'),
        source,
        notes: notes.map((n) => ({ id: n.id, name: n.name ?? n.noteDate ?? '', icon: n.icon })),
        createdAt: memo.createdAt,
        updatedAt: memo.updatedAt,
      })
    }

    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      includeReviewed,
      includedNotes: includedNotes.map((n) => ({ id: n.id, name: n.name ?? '' })),
      memos: serializedMemos,
    }
    const fh = await cfg.handle.getFileHandle(INBOX_FILE, { create: true })
    const w = await fh.createWritable()
    await w.write(JSON.stringify(payload, null, 2))
    await w.close()
    lastError = null
    await saveConfig({ ...cfg, lastExportAt: Date.now() })
    await refreshBridgeStatus()
    return { count: targets.length, imageCount }
  } catch (e) {
    lastError = explain(e)
    await refreshBridgeStatus()
    throw e
  } finally {
    setStatus({ running: false })
  }
}

interface ReceiptFile {
  version?: number
  processedAt?: string
  items: { memoId: string; destination: string; summary?: string; target?: string }[]
}

export async function applyReceiptFromBridge(): Promise<{ removed: number; discarded: number; kept: number; total: number }> {
  const cfg = await loadConfig()
  if (!cfg) throw new Error('먼저 브릿지 폴더를 골라 주세요.')
  if ((await permissionOf(cfg.handle)) !== 'granted') {
    const msg = '폴더 권한이 필요해요. "권한 다시 허용"을 눌러 주세요.'
    lastError = msg
    await refreshBridgeStatus()
    throw new Error(msg)
  }
  setStatus({ running: true })
  try {
    let fh: FileSystemFileHandle
    try {
      fh = await cfg.handle.getFileHandle(RECEIPT_FILE)
    } catch (e) {
      if ((e as DOMException)?.name === 'NotFoundError') {
        await refreshBridgeStatus()
        return { removed: 0, discarded: 0, kept: 0, total: 0 }
      }
      throw e
    }
    const file = await fh.getFile()
    const data = JSON.parse(await file.text()) as ReceiptFile
    if (!Array.isArray(data.items)) throw new Error('receipt.json 형식이 맞지 않아요.')
    const { removed, discarded, keptUpdatedAt } = await applyBridgeReceipt(data.items, data.processedAt)
    const nextReviewed: Record<string, string> = { ...(cfg.reviewedMap ?? {}) }
    for (const item of data.items) {
      if (!item.memoId) continue
      if (item.destination === 'keep') {
        if (keptUpdatedAt[item.memoId]) nextReviewed[item.memoId] = keptUpdatedAt[item.memoId]
      } else {
        delete nextReviewed[item.memoId]
      }
    }
    await cfg.handle.removeEntry(RECEIPT_FILE)
    lastError = null
    await saveConfig({ ...cfg, reviewedMap: nextReviewed, lastReceiptAt: Date.now() })
    await refreshBridgeStatus()
    return { removed, discarded, kept: Object.keys(keptUpdatedAt).length, total: data.items.length }
  } catch (e) {
    lastError = explain(e)
    await refreshBridgeStatus()
    throw e
  } finally {
    setStatus({ running: false })
  }
}
