import { SkyClouds } from '../../features/landing/Sky'

export function DashboardSky() {
  return (
    <div className="lobby-sky" aria-hidden="true">
      <div className="lobby-stars">
        {Array.from({ length: 70 }, (_, i) => (
          <i
            key={i}
            style={{
              top: ((i * 17.583 + 1) % 68) + '%',
              left: ((i * 37.787 + 2) % 100) + '%',
              animationDelay: -(i % 7) * 0.93 + 's',
            }}
          />
        ))}
      </div>
      <SkyClouds />
      <div className="lobby-trees" />
      <div className="lobby-leaves">
        {[0.6, 1.1, 5.5, 8, 12.6, 13.2, 14.8, 15.5].map((delay, i) => (
          <i
            key={delay}
            style={{
              top: (i % 3) * 17,
              animationDelay: -delay + 's',
              scale: 0.78 + (i % 4) * 0.1,
            }}
          />
        ))}
      </div>
    </div>
  )
}
