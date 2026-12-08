import { Icon } from './Icons'
import { DEFAULT_NOTE_ICON, NOTE_ICONS, type Note } from './types'

/** 노트 목록·선택 화면에서 쓰는 노트 그림. 날짜 노트는 달력. */
export function NoteIcon({ note, size = 36 }: { note: Note; size?: number }) {
  const key = note.icon && note.icon in NOTE_ICONS ? note.icon : DEFAULT_NOTE_ICON
  return <Icon name={note.kind === 'date' ? 'calendar' : key} size={size} />
}
