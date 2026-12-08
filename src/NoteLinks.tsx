import { useState } from 'react'
import { koreanDate } from './format'
import { Icon } from './Icons'
import { Sheet } from './Sheet'
import { ARCHIVE_NOTE_ID, connectNotes, dateNotes, disconnectNotes, linkedNotes, namedNotes, useStore } from './store'
import { DATE_NOTE_ICON, DEFAULT_NOTE_ICON, NOTE_ICONS, type Note } from './types'

const titleOf = (n: Note) => (n.kind === 'date' ? koreanDate(n.noteDate) : n.name ?? '노트')
const glyphOf = (n: Note) => (n.kind === 'date' ? DATE_NOTE_ICON : NOTE_ICONS[n.icon ?? ''] ?? NOTE_ICONS[DEFAULT_NOTE_ICON])

/** 노트 상세 아래의 '연결된 노트'. */
export function NoteLinks({ noteId, openNote }: { noteId: string; openNote: (id: string) => void }) {
  const s = useStore()
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const linked = linkedNotes(s, noteId)
  const linkedIds = new Set(linked.map((n) => n.id))
  const q = query.trim().normalize('NFC').toLowerCase()
  const candidates = [...namedNotes(s), ...dateNotes(s)].filter(
    (n) => n.id !== noteId && n.id !== ARCHIVE_NOTE_ID && `${titleOf(n)}\n${n.body}`.normalize('NFC').toLowerCase().includes(q),
  )
  return (
    <>
      <h2>연결된 노트</h2>
      <div className="stack linked">
        {linked.map((n) => (
          <button key={n.id} className="card list-item" onClick={() => openNote(n.id)}>
            <span className="avatar">{glyphOf(n)}</span>
            <span className="grow">{titleOf(n)}</span>
          </button>
        ))}
      </div>
      <div className="chips wrap">
        <button className="chip big on" onClick={() => { setQuery(''); setPicking(true) }}>+ 노트 연결</button>
      </div>
      {picking && (
        <Sheet onClose={() => setPicking(false)}>
          <h3>노트 연결</h3>
          <input className="input" value={query} placeholder="노트 검색" aria-label="노트 검색" onChange={(e) => setQuery(e.target.value)} />
          <p className="hint">누르면 양쪽 노트가 서로 연결되고, 다시 누르면 끊어져요.</p>
          <div className="list">
            {candidates.length === 0 && <p className="hint">연결할 노트가 없어요.</p>}
            {candidates.map((n) => {
              const on = linkedIds.has(n.id)
              return (
                <button key={n.id} className="list-item" aria-pressed={on}
                  onClick={() => void (on ? disconnectNotes : connectNotes)(noteId, n.id)}>
                  <span className="avatar">{glyphOf(n)}</span>
                  <span className="grow">{titleOf(n)}</span>
                  {on && <Icon name="check" size={18} />}
                </button>
              )
            })}
          </div>
          <div className="row"><span className="grow" /><button className="btn primary" onClick={() => setPicking(false)}>완료</button></div>
        </Sheet>
      )}
    </>
  )
}
