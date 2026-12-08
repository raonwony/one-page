import { tagsOf } from './search'
import { ARCHIVE_NOTE_ID, memosOfNote, type State } from './store'
import { parseDate, type Memo, type Note } from './types'

const norm = (t: string) => t.normalize('NFC').toLowerCase()
const words = (t: string) => [...new Set(norm(t).match(/[\p{L}\p{N}]{2,}/gu) ?? [])]
// 조사(을·는·에…)가 붙어도 찾도록 세 글자 이상이면 끝 글자를 뗀 꼴도 본다.
const found = (hay: string, w: string) => hay.includes(w) || (w.length > 2 && hay.includes(w.slice(0, -1)))

/** 이 메모를 붙일 만한 노트: 태그·낱말이 겹치는 노트 먼저, 나머지는 최근 수정 순. */
export function recommendNotes(s: State, memo: Memo, limit = 3): Note[] {
  const text = norm([memo.body, memo.linkTitle].filter(Boolean).join(' '))
  const memoWords = words(text)
  const tags = tagsOf(memo)
  const score = (n: Note) => {
    const inNote = memosOfNote(s, n.id)
    const noteTags = new Set(inNote.flatMap(tagsOf))
    const title = norm(n.name ?? '')
    const hay = norm([n.name, n.body, ...inNote.map((m) => `${m.body} ${m.linkTitle ?? ''}`)].filter(Boolean).join(' '))
    return (
      tags.filter((t) => noteTags.has(t) || title.includes(t)).length * 5 +
      words(title).filter((w) => found(text, w)).length * 3 +
      memoWords.filter((w) => found(hay, w)).length
    )
  }
  return s.notes
    .filter((n) => !n.isDeleted && n.id !== ARCHIVE_NOTE_ID)
    .map((n) => ({ n, score: score(n) }))
    .sort((a, b) => b.score - a.score || parseDate(b.n.updatedAt) - parseDate(a.n.updatedAt))
    .slice(0, limit)
    .map((x) => x.n)
}
