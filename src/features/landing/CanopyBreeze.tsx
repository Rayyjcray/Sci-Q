import { useId } from 'react'
import leaf from './art/leaf.svg'
import './breeze.css'

function Gust({ curve }: { curve: string }) {
  const id = useId()
  const path = '#' + id
  const ride = { offsetPath: `url(${path})` }
  return (
    <svg viewBox="0 0 720 160" fill="none" strokeLinecap="round">
      <defs>
        <path id={id} pathLength="100" d={curve} />
      </defs>
      {/* Shorter, brighter strokes at the front taper into the trailing air. */}
      <use href={path} className="windTail" />
      <use href={path} className="windBody" />
      <use href={path} className="windCrest" />
      <use href={path} className="windWisp" />
      <use href={path} className="windFlecks" />
      <g style={ride}>
        <image href={leaf} x="-11" y="-7" width="22" height="14" />
      </g>
      <g style={ride} className="goldLeaf">
        <image href={leaf} x="-9" y="-6" width="18" height="12" />
      </g>
    </svg>
  )
}

export function CanopyBreeze() {
  return (
    <div className="canopyBreeze" aria-hidden="true">
      <Gust curve="M718 63 C595 22 482 119 364 80 C258 45 355 -5 377 43 C397 88 239 112 151 72 Q73 37 2 77" />
      <Gust curve="M718 86 C581 134 487 23 331 60 C207 89 290 156 325 110 C357 68 227 38 152 64 Q52 99 2 66" />
    </div>
  )
}
