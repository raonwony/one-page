import { useEffect, useState, type ReactNode } from 'react'
import { relativeTime, hostOf } from './format'
import { Icon } from './Icons'
import { getImageBlob } from './store'
import type { Memo } from './types'

function MemoImage({ id, full }: { id: string; full?: boolean }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let url: string | null = null
    let alive = true
    getImageBlob(id).then((b) => {
      if (!alive || !b) return
      url = URL.createObjectURL(b)
      setSrc(url)
    })
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  return src ? <img className={'memo-img' + (full ? ' full' : '')} src={src} alt="" /> : <div className="memo-img placeholder"><Icon name="image" /></div>
}

export function MemoCard(props: {
  memo: Memo
  /** 앞쪽 체크 칸의 상태. null/생략이면 체크 칸을 보이지 않는다. */
  selected?: boolean | null
  /** 체크 칸을 눌렀을 때 (메모 선택은 여기서만 된다) */
  onSelect?: () => void
  onEdit?: () => void
  onDelete?: () => void
  trailing?: ReactNode
  /** 처음부터 전문을 펼쳐 둔다 */
  defaultOpen?: boolean
}) {
  const { memo, selected, onSelect, onEdit, onDelete, trailing } = props
  const [open, setOpen] = useState(!!props.defaultOpen)
  const canEdit = !!onEdit
  // 메모를 누르면 전문이 펼쳐지고, 다시 누르면 접힌다. 글을 꾹 눌러 범위를 잡거나 드래그한 직후에는 펼침이 바뀌지 않게 한다.
  const handleClick = () => {
    if (window.getSelection()?.toString()) return
    setOpen((o) => !o)
  }

  return (
    <div
      className={'card memo' + (selected ? ' selected' : '') + (open ? ' open' : '')}
      onClick={handleClick}
    >
      {selected !== null && selected !== undefined && (
        <button className="dot-hit" aria-label={selected ? '선택 해제' : '선택'} aria-pressed={selected}
          onClick={(e) => { e.stopPropagation(); onSelect?.() }}>
          <span className={'dot' + (selected ? ' on' : '')}>{selected && <Icon name="check" size={14} />}</span>
        </button>
      )}
      <div className="memo-body">
        {memo.type === 'link' && (
          <>
            <div className="memo-host"><Icon name="link" size={14} /> {hostOf(memo.url ?? '')}</div>
            <div className="memo-text">{memo.linkTitle ?? memo.url}</div>
          </>
        )}
        {memo.type === 'text' && <div className={'memo-text clamp' + (open ? ' open' : '')}>{memo.body || '(빈 메모)'}</div>}
        {memo.type === 'image' && (
          <>
            {memo.body && <div className={'memo-text clamp caption' + (open ? ' open' : '')}>{memo.body}</div>}
            <MemoImage id={memo.id} full={open} />
          </>
        )}
        <div className="memo-meta">
          <span>{relativeTime(memo.createdAt)}</span>
          {memo.type === 'link' && memo.url && (
            <a href={memo.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} aria-label="링크 열기">
              <Icon name="external" size={17} />
            </a>
          )}
        </div>
      </div>
      {canEdit && (
        <button className="icon-btn" aria-label="수정" onClick={(e) => { e.stopPropagation(); onEdit?.() }}>
          <Icon name="edit" size={18} />
        </button>
      )}
      {onDelete && (
        <button className="icon-btn" aria-label="삭제" onClick={(e) => { e.stopPropagation(); onDelete() }}>
          <Icon name="trash" size={18} />
        </button>
      )}
      {trailing}
    </div>
  )
}
