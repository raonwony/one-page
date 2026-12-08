import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'

const HOLD_MS = 400
const GAP = 10 // .stack의 간격

interface Drag { from: number; to: number; dy: number; height: number }

/**
 * 길게 눌러 끌어서 순서를 바꾸는 세로 목록.
 * 버튼·링크 위와 펼친 메모(글 선택·복사용)에서는 끌기가 시작되지 않는다.
 * 끄는 동안 화면의 요소 순서는 그대로 두고 위치만 밀어서, 터치가 끊기지 않게 한다.
 */
export function Sortable({ ids, onReorder, children }: {
  ids: string[]; onReorder: (ids: string[]) => Promise<void>; children: (id: string, index: number) => ReactNode
}) {
  const list = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragging = useRef(false)
  const swallowClick = useRef(false)
  const cleanup = useRef<() => void>(() => {})

  useEffect(() => {
    const el = list.current!
    // 끄는 중에는 화면이 같이 스크롤되지 않게 한다. (passive가 아니어야 막을 수 있다)
    const block = (e: TouchEvent) => { if (dragging.current) e.preventDefault() }
    el.addEventListener('touchmove', block, { passive: false })
    return () => { el.removeEventListener('touchmove', block); cleanup.current() }
  }, [])

  function down(e: ReactPointerEvent, from: number) {
    swallowClick.current = false
    const target = e.target as HTMLElement
    if (e.button !== 0 || target.closest('button, a, .memo.open')) return
    cleanup.current()
    const items = [...list.current!.children] as HTMLElement[]
    const scroller = list.current!.closest('.screen') as HTMLElement | null
    const scrollStart = scroller?.scrollTop ?? 0
    const startY = e.clientY, startX = e.clientX
    const mids = items.map((i) => i.offsetTop + i.offsetHeight / 2)
    const height = items[from].offsetHeight
    let y = startY
    let to = from
    let frame = 0

    const update = () => {
      const dy = y - startY + ((scroller?.scrollTop ?? 0) - scrollStart)
      const center = mids[from] + dy
      to = mids.filter((m, i) => i !== from && m < center).length
      setDrag({ from, to, dy, height })
    }
    // 화면 위아래 끝으로 가져가면 저절로 스크롤한다.
    const autoScroll = () => {
      const step = y < 90 ? -8 : y > window.innerHeight - 140 ? 8 : 0
      if (step && scroller) { scroller.scrollTop += step; update() }
      frame = requestAnimationFrame(autoScroll)
    }
    const timer = window.setTimeout(() => {
      dragging.current = true
      window.getSelection()?.removeAllRanges()
      navigator.vibrate?.(15)
      update()
      frame = requestAnimationFrame(autoScroll)
    }, HOLD_MS)

    const move = (ev: PointerEvent) => {
      y = ev.clientY
      if (dragging.current) update()
      // 누르자마자 움직이면 끌기가 아니라 스크롤이다.
      else if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 8) stop()
    }
    const stop = () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
    const cancel = () => { stop(); dragging.current = false; setDrag(null) }
    const up = async () => {
      const wasDragging = dragging.current
      stop()
      dragging.current = false
      if (!wasDragging) return
      swallowClick.current = true // 놓는 순간 메모가 펼쳐지지 않게
      if (to !== from) {
        const next = [...ids]
        next.splice(to, 0, ...next.splice(from, 1))
        await onReorder(next)
      }
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    cleanup.current = cancel
  }

  const shift = (i: number) => {
    if (!drag) return 0
    if (i === drag.from) return drag.dy
    if (i > drag.from && i <= drag.to) return -(drag.height + GAP)
    if (i < drag.from && i >= drag.to) return drag.height + GAP
    return 0
  }

  return (
    <div ref={list} className={'stack sortable' + (drag ? ' sorting' : '')}
      onClickCapture={(e) => { if (swallowClick.current) { swallowClick.current = false; e.stopPropagation() } }}
      onContextMenu={(e) => { if (!(e.target as HTMLElement).closest('.memo.open, a')) e.preventDefault() }}>
      {ids.map((id, i) => (
        <div key={id} className={'sort-item' + (drag?.from === i ? ' lifted' : '')}
          style={drag ? { transform: `translateY(${shift(i)}px)` } : undefined}
          onPointerDown={(e) => down(e, i)}>
          {children(id, i)}
        </div>
      ))}
    </div>
  )
}
