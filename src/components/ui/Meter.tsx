import { useEffect, useState } from 'react'
import { cx } from '../../lib/cx'

export function Meter({ value, tone, height }: { value: number; tone?: 'b'; height?: number }) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setWidth(value))
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [value])
  return (
    <div className={cx('bar', tone === 'b' && 'b')} style={height ? { height } : undefined}>
      <i style={{ width: `${width}%` }} />
    </div>
  )
}
