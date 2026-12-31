import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Icon } from './Icons'
import { getSyncState, signIn, signOut, subscribeSync, sync } from './drive'
import { APP_VERSION } from './config'
import {
  ARCHIVE_NOTE_ID, exportLogsSorted, exportPayload, mergeRemote, namedNotes, useStore,
} from './store'
import {
  applyReceiptFromBridge, chooseBridgeFolder, exportToBridge, getBridgeStatus,
  reauthorizeBridge, refreshBridgeStatus, subscribeBridge, toggleIncludedNote,
} from './aiBridge'
import type { SyncPayload } from './types'

function lastTime(ts?: number) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
}

const DEST_LABELS: Record<string, string> = {
  ilang: '일랑',
  obsidian: '옵시디언',
  notion: '노션',
}

function AiBridgeCard({ toast }: { toast: (m: string) => void }) {
  const s = useStore()
  const st = useSyncExternalStore(subscribeBridge, getBridgeStatus)
  const [busy, setBusy] = useState(false)
  useEffect(() => { void refreshBridgeStatus() }, [])

  const selectableNotes = namedNotes(s).filter((n) => n.id !== ARCHIVE_NOTE_ID)

  async function guard(fn: () => Promise<void>) {
    setBusy(true)
    try { await fn() } catch (e) { toast(`실패했어요: ${e instanceof Error ? e.message : e}`) } finally { setBusy(false) }
  }

  const pick = () => guard(async () => {
    const r = await chooseBridgeFolder()
    if (r === 'ok') toast('브릿지 폴더를 연결했어요')
  })
  const allow = () => guard(async () => {
    const p = await reauthorizeBridge()
    toast(p === 'granted' ? '권한을 허용했어요' : '권한이 허용되지 않았어요. 주소창 옆 자물쇠 아이콘에서 파일 편집 권한을 확인해 주세요.')
  })
  const doExport = (includeReviewed = false) => guard(async () => {
    const { count, imageCount } = await exportToBridge({ includeReviewed })
    if (count === 0) toast('새로 내보낼 메모가 없어요 (빈 inbox.json 생성)')
    else if (imageCount > 0) toast(`${count}건(사진 ${imageCount}장 포함)을 내보냈어요`)
    else toast(`${count}건을 inbox.json으로 내보냈어요`)
  })
  const doApply = () => guard(async () => {
    const { removed, discarded, kept, total } = await applyReceiptFromBridge()
    if (total === 0) toast('아직 receipt.json 파일이 없어요')
    else {
      const parts = []
      if (removed > 0) parts.push(`이동 ${removed}건`)
      if (discarded > 0) parts.push(`삭제 ${discarded}건`)
      if (kept > 0) parts.push(`유지 ${kept}건`)
      toast(`정리 반영 완료 (${parts.join(' · ') || `${total}건`})`)
    }
  })

  return (
    <div className="card pad">
      <h3>AI 정리 브릿지</h3>
      {!st.supported ? (
        <p className="hint">맥 크롬에서만 폴더 연결을 쓸 수 있어요. (보낸 기록은 아래에서 계속 볼 수 있어요)</p>
      ) : (
        <>
          <p className="hint">
            받은함과 선택한 노트의 메모를 맥 폴더(<code>inbox.json</code>)로 내보내고, AI가 정리한 결과(<code>receipt.json</code>)를 반영해 앱을 비워요.
          </p>
          {!st.configured ? (
            <div className="row">
              <button className="btn primary" disabled={busy} onClick={() => void pick()}>폴더 고르기</button>
            </div>
          ) : (
            <>
              <p className="hint">
                폴더: <b>{st.folderName}</b> · 정리 대기 <b>{st.pendingCount}건</b>
                {st.reviewedCount > 0 && <> · 유지 보관 <b>{st.reviewedCount}건</b></>}
              </p>
              {st.lastExportAt && (
                <p className="hint">마지막 내보내기 {new Date(st.lastExportAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
              )}
              {st.hasReceipt && <p className="hint warn">정리 결과(receipt.json)가 도착했어요! 아래 "정리 반영"을 눌러 주세요.</p>}
              {st.permission !== 'granted' && !st.error && (
                <p className="hint warn">폴더 권한이 필요해요. 아래 버튼으로 다시 허용해 주세요.</p>
              )}
              {st.error && <p className="hint error">{st.error}</p>}

              {selectableNotes.length > 0 && (
                <div style={{ margin: '10px 0' }}>
                  <p className="hint">받은함 외에 함께 내보낼 노트:</p>
                  <div className="chips wrap">
                    {selectableNotes.map((n) => {
                      const on = st.includedNoteIds.includes(n.id)
                      return (
                        <button
                          key={n.id}
                          type="button"
                          className={'chip' + (on ? ' on' : '')}
                          onClick={() => void toggleIncludedNote(n.id)}
                        >
                          {n.name || '(제목 없음)'}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="row">
                {st.permission !== 'granted' && (
                  <button className="btn primary" disabled={busy} onClick={() => void allow()}>권한 다시 허용</button>
                )}
                <button
                  className={'btn' + (st.hasReceipt ? '' : ' primary')}
                  disabled={busy || st.running || st.permission !== 'granted'}
                  onClick={() => void doExport(false)}
                >
                  <Icon name="upload" size={18} /> 정리용 내보내기
                </button>
                <button
                  className={'btn' + (st.hasReceipt ? ' primary' : '')}
                  disabled={busy || st.running || st.permission !== 'granted'}
                  onClick={() => void doApply()}
                >
                  <Icon name="check" size={18} /> 정리 반영
                </button>
                <button className="btn" disabled={busy} onClick={() => void pick()}>폴더 변경</button>
              </div>
              {st.reviewedCount > 0 && (
                <div className="row" style={{ marginTop: 8 }}>
                  <button
                    className="btn small"
                    disabled={busy || st.running || st.permission !== 'granted'}
                    onClick={() => void doExport(true)}
                  >
                    유지 보관 메모 포함 전체 다시 내보내기
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

function ExportLogCard() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [showAll, setShowAll] = useState(false)
  const logs = exportLogsSorted(s)
  const needle = q.trim().toLowerCase()
  const filtered = needle
    ? logs.filter((l) => {
        const dest = DEST_LABELS[l.destination] ?? l.destination
        return `${l.summary} ${dest} ${l.target ?? ''}`.toLowerCase().includes(needle)
      })
    : logs
  const visible = showAll || needle ? filtered : filtered.slice(0, 15)

  return (
    <div className="card pad">
      <h3>외부로 보낸 기록 ({logs.length})</h3>
      <p className="hint">일랑·옵시디언·노션으로 옮기고 앱에서 비운 메모의 1줄 영수증이에요.</p>
      {logs.length > 0 && (
        <div className="search" style={{ margin: '8px 0' }}>
          <input
            type="search"
            placeholder="보낸 메모 검색 (내용·목적지)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      )}
      {visible.length === 0 ? (
        <p className="hint">{logs.length === 0 ? '아직 외부로 보낸 기록이 없어요.' : '검색 결과가 없어요.'}</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'grid', gap: 6 }}>
          {visible.map((l) => {
            const d = new Date(l.exportedAt)
            const dateStr = Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`
            const dest = DEST_LABELS[l.destination] ?? l.destination
            return (
              <li key={l.id} style={{ fontSize: 13, lineHeight: 1.4, borderBottom: '1px solid var(--line)', paddingBottom: 6 }}>
                <span className="hint" style={{ margin: 0 }}>{dateStr} · </span>
                <b>[{dest}]</b> {l.summary}
                {l.target && <div className="hint" style={{ margin: '2px 0 0', fontSize: 12 }}>{l.target}</div>}
              </li>
            )
          })}
        </ul>
      )}
      {!needle && filtered.length > 15 && (
        <button className="btn small" style={{ marginTop: 8 }} onClick={() => setShowAll(!showAll)}>
          {showAll ? '접기' : `전체 ${filtered.length}건 보기`}
        </button>
      )}
    </div>
  )
}

export function SettingsScreen({ toast }: { toast: (m: string) => void }) {
  const st = useSyncExternalStore(subscribeSync, getSyncState)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function exportFile() {
    const data = await exportPayload()
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `one-page-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  async function importFile(f: File) {
    setBusy(true)
    try {
      const data = JSON.parse(await f.text()) as SyncPayload
      if (!Array.isArray(data.memos) || !Array.isArray(data.notes)) throw new Error('형식이 맞지 않아요')
      await mergeRemote(data)
      toast(`불러왔어요 (메모지 ${data.memos.length}개, 노트 ${data.notes.length}개)`)
    } catch (e) {
      toast(`불러오지 못했어요: ${e instanceof Error ? e.message : e}`)
    } finally {
      setBusy(false)
    }
  }

  const email = 'email' in st ? st.email : null
  return (
    <>
      <header className="appbar"><h1>설정</h1></header>
      <div className="content">
        <div className="card pad">
          <h3>Google Drive 동기화</h3>
          {st.kind === 'signedOut' && (
            <>
              <p className="hint">로그인하면 여러 기기에서 메모지를 이어볼 수 있어요. 앱 전용 숨김 공간에만 저장돼요.</p>
              <button className="btn primary" onClick={() => void signIn()}>Google 계정으로 로그인</button>
            </>
          )}
          {st.kind !== 'signedOut' && (
            <>
              <p className="hint">{email ? `${email}로 로그인됨` : '로그인됨'}</p>
              {st.kind === 'needsAuth' && <p className="hint warn">로그인이 풀렸어요. 아래 버튼으로 다시 연결해 주세요. (내용은 이 기기에 그대로 있어요)</p>}
              {st.kind === 'error' && <p className="hint error">동기화 실패: {st.message}</p>}
              {st.kind === 'idle' && st.lastSyncAt && <p className="hint">마지막 동기화 {lastTime(st.lastSyncAt)}</p>}
              <div className="row">
                <button className="btn primary" disabled={st.kind === 'syncing'} onClick={() => void sync(true)}>
                  <Icon name="refresh" size={18} /> {st.kind === 'syncing' ? '동기화 중…' : st.kind === 'needsAuth' ? '다시 연결하고 동기화' : '지금 동기화'}
                </button>
                <button className="btn" onClick={signOut}>로그아웃</button>
              </div>
            </>
          )}
        </div>

        <div className="card pad">
          <h3>기기에 백업</h3>
          <p className="hint">파일로 내보내거나, 이전에 내보낸 파일을 불러와 합칠 수 있어요.</p>
          <div className="row">
            <button className="btn" onClick={() => void exportFile()}><Icon name="download" size={18} /> 내보내기</button>
            <button className="btn" disabled={busy} onClick={() => fileRef.current?.click()}><Icon name="upload" size={18} /> 불러오기</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = '' }} />
          </div>
        </div>

        <AiBridgeCard toast={toast} />
        <ExportLogCard />

        <p className="hint">버전 {APP_VERSION} · {__BUILD_ID__}</p>
        <p className="hint"><a href="./privacy.html" target="_blank" rel="noreferrer">개인정보처리방침</a></p>
        <p className="hint">변경하면 몇 초 뒤 자동으로 올라가고, 앱을 닫거나 다시 열 때도 동기화돼요. 로그인이 풀려도 메모는 이 기기에 계속 저장돼요.</p>
      </div>
    </>
  )
}
