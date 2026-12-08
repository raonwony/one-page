// 아이콘 전체 미리보기 HTML: node scripts/preview-icons.mjs 저장할파일.html
import { readFileSync, writeFileSync } from 'node:fs'
const src = readFileSync(new URL('../src/inkPaths.ts', import.meta.url), 'utf8')
const INK = JSON.parse('{' + src.slice(src.indexOf('= {') + 3).replace(/^  (\w+):/gm, '"$1":').replace(/,\s*}\s*$/, '}'))
const cls = (d) => d[0] === '*' ? `<path fill="#F26A2E" d="${d.slice(1)}"/>` : d[0] === '~' ? `<path class="marker" d="${d.slice(1)}"/>` : `<path d="${d}"/>`
const svg = (k, s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" overflow="visible">${INK[k].map(cls).join('')}</svg>`
const C = { work: '일', idea: '아이디어', travel: '여행', book: '독서', heart: '마음', star: '중요', home: '일상', money: '돈', health: '건강', code: '성장' }
const groups = [['A. 하단 탭 · 핵심 기능', { inbox: '받은함', note: '노트', settings: '설정', plus: '새 메모(+)', review: '정리 타임', search: '검색' }],
  ['B. 편집 · 연결', { connect: '노트 연결', permanent: '영구 노트', link: '링크', image: '이미지', edit: '수정', pin: '노트에 붙이기', trash: '삭제' }],
  ['C. 노트 종류 — 형광펜 Ripple Blue #7FB6DD 40%', C],
  ['보조', { add: '추가', check: '체크', x: '닫기', up: '위로', down: '아래로', back: '뒤로', external: '바로 열기', refresh: '새로고침', calendar: '날짜', paste: '붙여넣기', download: '내려받기', upload: '올리기' }]]
const html = `<!DOCTYPE html><html lang="ko"><meta charset="UTF-8"><title>One.Page 손그림 아이콘 — 포인트 색</title><style>
body{margin:0;padding:28px 32px;background:#F7F5F0;color:#151515;font-family:Pretendard,-apple-system,sans-serif;width:860px}
h2{font-size:15px;margin:18px 0 10px}.g{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.c{background:#fff;border:1.5px solid #E4DFD5;border-radius:16px;padding:14px 12px 12px;display:flex;flex-direction:column;align-items:center;gap:10px}
.s{display:flex;gap:10px;align-items:flex-end}.n{font-size:12px;font-weight:700}
.marker{fill:#7FB6DD;opacity:.4}</style><body>
${groups.map(([t, m]) => `<h2>${t}</h2><div class="g">${Object.entries(m).map(([k, label]) => `<div class="c">${svg(k, 84)}<div class="s">${svg(k, 32)}${svg(k, 24)}${svg(k, 18)}</div><div class="n">${label}</div></div>`).join('')}</div>`).join('')}</body></html>`
writeFileSync(process.argv[2], html)
