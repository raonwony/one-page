import { INK } from './inkPaths'

// inkPaths 의 앞 글자: '*' = 오렌지 포인트, '~' = 형광펜 칠 (색은 index.css 의 --point, --marker)
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg className="ink" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {INK[name]?.map((d, i) =>
        d[0] === '*' ? <path key={i} className="point" d={d.slice(1)} />
          : d[0] === '~' ? <path key={i} className="marker" d={d.slice(1)} />
            : <path key={i} d={d} />)}
    </svg>
  )
}
