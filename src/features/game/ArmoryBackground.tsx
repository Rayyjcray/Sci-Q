import { useEffect, useRef } from 'react'
import { mountArmory } from './armoryScene'
import './ArmoryBackground.css'

export function ArmoryBackground() {
  const background = useRef<HTMLCanvasElement>(null)
  const foreground = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (background.current && foreground.current) {
      return mountArmory(background.current, foreground.current)
    }
  }, [])

  return (
    <div className="armory-background" aria-hidden="true">
      <canvas ref={background} width={512} height={512} />
      <canvas ref={foreground} width={512} height={512} />
      <div className="armory-smoke">
        <i />
      </div>
      <div className="armory-smoke armory-smoke-reverse">
        <i />
      </div>
      <div className="armory-lights">
        <i className="armory-cone" />
        <i className="armory-cone" />
        <i className="armory-cone" />
        <i className="armory-warm" />
        <i className="armory-warm" />
        <i className="armory-alert" />
      </div>
      <div className="armory-shade" />
    </div>
  )
}
