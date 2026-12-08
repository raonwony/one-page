import type { Memo } from './types'

/** 메모 글에 적힌 #태그들 (# 없이, 소문자). 주소 속 #은 태그로 보지 않는다. */
export function tagsOf(m: Memo): string[] {
  const found = (m.body ?? '').matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)
  return [...new Set([...found].map((x) => x[1].normalize('NFC').toLowerCase()))]
}

const norm = (t: string) => t.normalize('NFC').toLowerCase()

/** 검색어를 띄어 쓰면 모든 낱말이 들어 있는 메모만 찾는다. 본문·#태그·주소·링크 제목을 본다. */
export function matchesQuery(m: Memo, query: string): boolean {
  const hay = norm([m.body, m.url, m.linkTitle, m.linkDescription].filter(Boolean).join('\n'))
  return norm(query).split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
}

/** 커서 바로 앞에서 입력 중인 태그. 태그를 쓰는 중이 아니면 null. start는 # 다음 위치. */
export function typingTag(text: string, caret: number): { start: number; word: string } | null {
  const m = /(?:^|\s)#([\p{L}\p{N}_-]*)$/u.exec(text.slice(0, caret))
  return m ? { start: caret - m[1].length, word: m[1] } : null
}

// 한글을 자모로 풀어 비교해야 '그'까지만 쳐도 '글감'이 찾아진다.
const jamo = (t: string) => t.normalize('NFD').toLowerCase()

/** 입력 중인 낱말과 비슷한 기존 태그. 앞부분이 같은 것, 그다음 많이 쓴 것 순. */
export function suggestTags(memos: Memo[], word: string, limit = 8): string[] {
  const count = new Map<string, number>()
  for (const m of memos) for (const t of tagsOf(m)) count.set(t, (count.get(t) ?? 0) + 1)
  const w = jamo(word)
  return [...count.keys()]
    .filter((t) => t !== word.toLowerCase() && (jamo(t).includes(w) || (word.length > 1 && w.includes(jamo(t)))))
    .sort((a, b) => Number(jamo(b).startsWith(w)) - Number(jamo(a).startsWith(w)) || count.get(b)! - count.get(a)!)
    .slice(0, limit)
}
