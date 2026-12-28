import { useLayoutEffect, useRef } from 'react'
import explorer from '../game/characters/boy-idle.png'
import { ACCESSORIES } from '../game/content'
import hat from './art/red-cap.svg'
import gl from './art/lab-goggles.svg'
import cape from './art/gold-cape.svg'
import './explorer.css'

const overlays = { hat, gl, cape }

export function Explorer({ level, label }: { level: number; label: string }) {
  return (
    <span className="explorer" role="img" aria-label={label}>
      <img src={explorer} alt="" draggable={false} />
      {ACCESSORIES.map((item) =>
        level >= item.level ? (
          <img
            key={item.key}
            className={item.key}
            src={overlays[item.key]}
            alt=""
            draggable={false}
          />
        ) : null,
      )}
    </span>
  )
}

// Coordinates are percentages of village.webp, measured at the explorer's feet.
type Point = readonly [number, number]
const junction: Point = [34.3, 51]

function pathToJunction([x, y]: Point): Point[] {
  const corner: Point = y > junction[1] ? [junction[0], y] : [x, junction[1]]
  return [[x, y], corner, junction]
}

export function VillageExplorer({
  destination,
  level,
}: {
  destination: Point
  level: number
}) {
  const traveler = useRef<HTMLDivElement>(null)
  const position = useRef(destination)

  useLayoutEffect(() => {
    const element = traveler.current!
    function place(point: Point) {
      position.current = point
      element.style.left = point[0] + '%'
      element.style.top = point[1] + '%'
    }
    if (
      position.current === destination ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      place(destination)
      return
    }

    // Start where the last run left off, even when tabs change mid-stride.
    const route = [
      ...pathToJunction(position.current),
      ...pathToJunction(destination).reverse().slice(1),
    ]
    let frame: number
    let started: number | undefined
    element.classList.add('running')
    function run(now: number) {
      started ??= now
      while (route.length > 1) {
        const [[x, y], [nextX, nextY]] = route
        const dx = nextX - x
        const dy = nextY - y
        // Cover half the village width per second, including vertical roads.
        const duration = Math.hypot(dx, dy * (941 / 1672)) * 20
        if (duration > now - started) {
          const progress = (now - started) / duration
          place([x + dx * progress, y + dy * progress])
          frame = requestAnimationFrame(run)
          return
        }
        started += duration
        route.shift()
      }
      place(destination)
      element.classList.remove('running')
    }
    frame = requestAnimationFrame(run)
    return () => {
      cancelAnimationFrame(frame)
      element.classList.remove('running')
    }
  }, [destination])

  return (
    <div className="village">
      <div className="villageArt">
        <div className="traveler" ref={traveler}>
          <Explorer level={level} label="Explorer" />
        </div>
      </div>
    </div>
  )
}
