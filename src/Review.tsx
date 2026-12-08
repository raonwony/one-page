import { useState } from 'react'
import { koreanDate } from './format'
import { Icon } from './Icons'
import { MemoCard } from './MemoCard'
import { recommendNotes } from './recommend'
import { AttachSheet, NoteFormSheet } from './Sheets'
import { attachMemosToNote, inboxMemos, useStore } from './store'
import { DATE_NOTE_ICON, DEFAULT_NOTE_ICON, NOTE_ICONS, type Note } from './types'

export const REVIEW_SIZE = 5

const noteLabel = (n: Note) =>
  n.kind === 'date' ? `${DATE_NOTE_ICON} ${koreanDate(n.noteDate)}` : `${NOTE_ICONS[n.icon ?? ''] ?? NOTE_ICONS[DEFAULT_NOTE_ICON]} ${n.name}`

/** 정리 타임: 받은함의 오래된 메모를 한 장씩 꺼내 노트에 붙이거나 건너뛴다. */
export function ReviewScreen({ onClose }: { onClose: () => void }) {
  const s = useStore()
  // 시작할 때의 순서를 고정한다. 도중에 새 메모가 들어와도 흔들리지 않는다.
  const [queue] = useState(() => inboxMemos(s).reverse().slice(0, REVIEW_SIZE).map((m) => m.id))
  const [index, setIndex] = useState(0)
  const [placed, setPlaced] = useState(0)
  const [busy, setBusy] = useState(false)
  const [sheet, setSheet] = useState<'new' | 'other' | null>(null)

  const inbox = new Map(inboxMemos(s).map((m) => [m.id, m]))
  // 그사이 지워졌거나 다른 기기에서 정리된 메모는 넘어간다.
  let at = index
  while (at < queue.length && !inbox.has(queue[at]) && !busy && !sheet) at++
  // 붙이는 순간 받은함에서 빠져도 화면이 깜빡이지 않게 전체 메모에서 찾는다.
  const memo = s.memos.find((m) => m.id === queue[at] && !m.isDeleted)

  const next = () => setIndex(at + 1)
  const done = () => { setPlaced((n) => n + 1); next() }
  async function attach(note: Note) {
    if (!memo || busy) return
    setBusy(true)
    try {
      await attachMemosToNote(note.id, [memo.id])
      done()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="appbar">
        <button className="icon-btn" onClick={onClose} aria-label="정리 타임 끝내기"><Icon name="back" /></button>
        <h1>정리 타임</h1>
        <span className="grow" />
        {memo && <span className="hint">{at + 1} / {queue.length}</span>}
      </header>
      <div className="content">
        {!memo ? (
          <div className="empty">
            <Icon name="check" size={48} />
            <p>정리를 마쳤어요.<br />{placed > 0 ? `${placed}장이 자리를 찾았어요.` : '다음에 다시 만나요.'}</p>
            <button className="btn primary" onClick={onClose}>받은함으로</button>
          </div>
        ) : (
          <>
            <MemoCard key={memo.id} memo={memo} defaultOpen />
            <h2>노트에 붙이기</h2>
            <div className="chips wrap">
              {recommendNotes(s, memo).map((n) => (
                <button key={n.id} className="chip big" disabled={busy} onClick={() => void attach(n)}>{noteLabel(n)}</button>
              ))}
              <button className="chip big" disabled={busy} onClick={() => setSheet('other')}>다른 노트…</button>
            </div>
            <div className="row">
              <button className="btn primary grow center" disabled={busy} onClick={() => setSheet('new')}><Icon name="plus" size={18} /> 새 노트 만들기</button>
              <button className="btn grow center" disabled={busy} onClick={next}>건너뛰기</button>
            </div>
          </>
        )}
      </div>
      {sheet === 'new' && memo && (
        <NoteFormSheet initialName={(memo.body || memo.linkTitle || '').trim().split('\n')[0].slice(0, 30)}
          onClose={() => setSheet(null)} onDone={(n) => void attach(n)} />
      )}
      {sheet === 'other' && memo && <AttachSheet memoIds={[memo.id]} onClose={() => setSheet(null)} onAttached={done} />}
    </>
  )
}
