// Armory scenery adapted from Sci-Q_ Science quests for Junior High (12).html.
// This module draws only decorative background layers.
const hz = (x: number, y: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const AW = 512,
  AK = AW / 192,
  AO = 130,
  AX = (v: number) => Math.round(v * AK),
  AY = (v: number) => Math.round(AO + v * AK)
const MON = [
  [6, 22, 18, 12],
  [26, 22, 18, 12],
  [150, 22, 18, 12],
  [170, 22, 18, 12],
]
export function mountArmory(b: HTMLCanvasElement, c: HTMLCanvasElement) {
  if (!b.getContext('2d') || !c.getContext('2d')) return () => {}
  const DU = Array.from({ length: 70 }, (_, i) => ({
    x: hz(i, 1) * 512,
    y: hz(i, 2) * 512,
    s: 0.03 + hz(i, 3) * 0.07,
    d: hz(i, 4) * 6.28,
  }))
  function armStatic() {
    const c = document.createElement('canvas')
    c.width = c.height = AW
    const g = c.getContext('2d')!,
      R = (x: number, y: number, w: number, h: number, k: string) => {
        g.fillStyle = k
        g.fillRect(AX(x), AY(y), AX(x + w) - AX(x), AY(y + h) - AY(y))
      },
      Q = (x: number, y: number, w: number, h: number, k: string) => {
        g.fillStyle = k
        g.fillRect(x, y, w, h)
      },
      y74 = AY(74),
      y8 = AY(8)
    for (let y = 0; y < y74; y++) {
      const t = Math.max(0, (y - AO) / AK) / 74
      Q(
        0,
        y,
        AW,
        1,
        `rgb(${(22 + t * 10) | 0},${(30 + t * 12) | 0},${(44 + t * 14) | 0})`,
      )
    }
    for (let x = 0; x < 192; x += 24) {
      R(x, 8, 1, 66, '#0f1620')
      R(x + 1, 8, 1, 66, '#2a3648')
    }
    for (let y = 8; y < 74; y += 22) {
      R(0, y, 192, 1, '#0f1620')
      R(0, y + 1, 192, 1, '#2a3648')
    }
    for (let x = 2; x < 192; x += 24)
      for (let y = 10; y < 74; y += 22) {
        R(x, y, 1, 1, '#4a5a70')
        R(x + 19, y, 1, 1, '#4a5a70')
      }
    for (let i = 0; i < 2800; i++)
      Q(
        (hz(i, 3) * AW) | 0,
        (y8 + hz(i, 9) * (y74 - y8)) | 0,
        1,
        1,
        hz(i, 5) > 0.5 ? '#1b2533' : '#2c394c',
      )
    Q(0, 0, AW, y8, '#0b1017')
    ;[20, 56, 92].forEach((y) => {
      Q(0, y, AW, 9, '#141d2a')
      Q(0, y, AW, 2, '#34435a')
      Q(0, y + 9, AW, 2, '#070a0f')
    })
    for (let x = 0; x < AW; x += 64) {
      Q(x, 0, 7, y8, '#101823')
      Q(x + 1, 0, 2, y8, '#26344a')
    }
    R(0, 8, 192, 1, '#3a4a60')
    ;[24, 88, 152].forEach((x) => {
      R(x, 2, 16, 4, '#2a3548')
      R(x + 1, 3, 14, 2, '#8fc4ff')
    })
    R(0, 14, 192, 3, '#2b3a50')
    R(0, 14, 192, 1, '#5c728f')
    R(0, 16, 192, 1, '#141c28')
    R(0, 20, 70, 2, '#33425a')
    R(122, 20, 70, 2, '#33425a')
    for (let y = y74; y < AW; y++) {
      const t = Math.min(1.7, (y - y74) / (34 * AK))
      Q(
        0,
        y,
        AW,
        1,
        `rgb(${(14 + t * 8) | 0},${(18 + t * 10) | 0},${(26 + t * 12) | 0})`,
      )
    }
    for (let x = -96; x <= 288; x += 24)
      for (let y = AY(76); y < AW; y++) {
        const t = (y - AY(76)) / (32 * AK)
        Q(
          Math.round(256 + (x - 96) * AK * (0.35 + t * 0.9)),
          y,
          1,
          1,
          '#222d3d',
        )
      }
    for (let y = 80; AY(y) < AW; y += 7 + (((y - 80) / 8) | 0))
      R(0, y, 192, 1, '#1c2635')
    R(0, 74, 192, 2, '#c98a2a')
    for (let x = 0; x < 192; x += 8) R(x, 74, 4, 2, '#15110a')
    MON.forEach((m) => {
      R(m[0] - 1, m[1] - 1, m[2] + 2, m[3] + 2, '#0a0e14')
      R(m[0] - 1, m[1] - 1, m[2] + 2, 1, '#4a5a70')
      R(m[0], m[1], m[2], m[3], '#04141f')
    })
    R(5, 36, 42, 36, '#0f1620')
    R(6, 37, 40, 34, '#1d2735')
    R(6, 37, 40, 1, '#3a4a60')
    ;[42, 49, 56, 63].forEach((y, i) => {
      const x = 10
      R(x - 5, y + 1, 6, 4, '#141b26')
      R(x, y, 34, 3, '#0d1118')
      R(x + 2, y, 28, 1, '#3b4a60')
      R(x + 34, y + 1, 6, 1, '#0d1118')
      R(x + 14, y + 3, 3, 5, '#121923')
      R(x + 8, y - 2, 8, 2, '#1b2330')
      R(x + 1, y - 3, 1, 1, i % 2 ? '#ff5a3c' : '#4ab8ff')
    })
    R(149, 36, 40, 38, '#0f1620')
    for (let k = 0; k < 3; k++) {
      const x = 151 + k * 12
      R(x, 38, 10, 34, '#223046')
      R(x, 38, 10, 1, '#4a5a70')
      for (let v = 0; v < 5; v++) R(x + 2, 42 + v * 2, 6, 1, '#101823')
      R(x + 3, 60, 4, 8, '#2d3b52')
      R(x + 4, 63, 2, 2, '#ff9d3c')
    }
    R(156, 31, 10, 5, '#1a2230')
    R(157, 30, 8, 3, '#2a3548')
    R(158, 30, 6, 1, '#4a5a70')
    R(4, 80, 22, 18, '#2e2a20')
    R(4, 80, 22, 2, '#4a4330')
    R(4, 88, 22, 1, '#1a170f')
    R(12, 80, 2, 18, '#1a170f')
    R(8, 84, 6, 2, '#c98a2a')
    R(8, 66, 18, 14, '#2a2d26')
    R(8, 66, 18, 2, '#454a3d')
    R(14, 70, 6, 2, '#c98a2a')
    R(168, 82, 12, 18, '#243344')
    R(168, 82, 12, 2, '#4a5a70')
    R(168, 88, 12, 2, '#a8322c')
    R(168, 94, 12, 2, '#a8322c')
    R(181, 86, 9, 14, '#243344')
    R(181, 86, 9, 2, '#4a5a70')
    R(181, 91, 9, 2, '#a8322c')
    for (let i = 0; i < 500; i++) {
      const y = (y74 + 4 + hz(i, 21) * (AW - y74 - 4)) | 0
      Q((hz(i, 22) * AW) | 0, y, 1, 1, hz(i, 23) > 0.5 ? '#2c3a4e' : '#121a26')
    }
    return c
  }

  function draw(t: number) {
    const g = c.getContext('2d')!
    g.clearRect(0, 0, AW, AW)
    const R = (
        x: number,
        y: number,
        w: number,
        h: number,
        k: string,
        a?: number,
      ) => {
        g.globalAlpha = a == null ? 1 : a
        g.fillStyle = k
        g.fillRect(AX(x), AY(y), AX(x + w) - AX(x), AY(y + h) - AY(y))
      },
      f = (t / 66) | 0
    MON.forEach((m, i) => {
      const x = m[0],
        y = m[1],
        w = m[2],
        h = m[3],
        fl = (f + i * 7) % 53 == 0 || (f + i * 13) % 97 == 3 ? 0.4 : 1
      R(x, y, w, h, '#04141f', fl)
      const sc = (f / 3 + i * 5) | 0
      for (let k = 1; k < h - 1; k += 2)
        R(
          x + 1,
          y + k,
          2 + hz(k, sc + i) * (w * 0.6),
          1,
          i % 2 ? '#ff9d3c' : '#4ab8ff',
          0.6 * fl,
        )
      for (let b = 0; b < 4; b++) {
        const bh = (1 + hz(b + i, (f / 6) | 0) * (h - 4)) | 0
        R(x + w - 9 + b * 2, y + h - 1 - bh, 1, bh, '#7dffb0', 0.85 * fl)
      }
      R(x, y + ((f * 0.5 + i * 3) % h), w, 1, '#fff', 0.14)
    })
    const p = 0.5 + 0.5 * Math.sin(t / 900),
      q = 0.5 + 0.5 * Math.sin(t / 1300 + 2)
    ;[24, 88, 152].forEach((x, i) =>
      R(x + 1, 3, 14, 2, '#cfe6ff', 0.4 + 0.6 * (i % 2 ? q : p)),
    )
    R(0, 17, 192, 1, '#3aa0ff', 0.2 + 0.3 * p)
    R(0, 22, 70, 1, '#ff9d3c', 0.12 + 0.2 * q)
    R(122, 22, 70, 1, '#ff9d3c', 0.12 + 0.2 * p)
    g.fillStyle = '#ff9d3c'
    g.globalAlpha = 0.25 + 0.35 * q
    for (let a = 0; a < 160; a++) {
      const th = (a / 160) * 6.283
      g.fillRect(
        Math.round(256 + Math.cos(th) * 36 * AK),
        Math.round(AY(93) + Math.sin(th) * 6 * AK),
        2,
        2,
      )
    }
    const rb = (x: number, o: number) => {
      const m = (t + o) % 7000,
        on = m < 350 || (m > 650 && m < 950)
      if (on) {
        R(x - 2, 2, 7, 7, '#ff2a2a', 0.18)
        R(x, 4, 3, 3, '#ff4a3a')
      } else R(x, 4, 3, 3, '#4a1410')
    }
    rb(4, 0)
    rb(185, 3500)
    ;[
      [7, 37],
      [44, 37],
      [152, 39],
      [186, 39],
      [154, 69],
      [184, 69],
    ].forEach((l, i) =>
      R(
        l[0],
        l[1],
        1,
        1,
        ['#ff4a3a', '#4ab8ff', '#7dffb0'][i % 3],
        (f + i * 9) % 44 < 22 ? 1 : 0.2,
      ),
    )
    R(174, 5, 9, 9, '#0a0e14')
    const fa = f % 4
    if (fa % 2)
      for (let k = 0; k < 9; k++) {
        R(174 + k, 5 + k, 1, 1, '#5c728f', 0.9)
        R(182 - k, 5 + k, 1, 1, '#5c728f', 0.9)
      }
    else {
      R(174, 9, 9, 1, '#5c728f', 0.9)
      R(178, 5, 1, 9, '#5c728f', 0.9)
    }
    DU.forEach((d, i) => {
      d.y -= d.s * 1.4
      d.x += Math.sin(t / 2800 + d.d) * 0.18
      if (d.y < 0) d.y = AW - 1
      if (d.x < 0) d.x = AW - 1
      if (d.x > AW - 1) d.x = 0
      g.globalAlpha = 0.2 + 0.4 * hz(i, (f / 10) | 0)
      g.fillStyle = '#cfe6ff'
      const z = i % 5 ? 2 : 3
      g.fillRect(d.x | 0, d.y | 0, z, z)
    })
    g.globalAlpha = 1
  }

  let frame = 0
  let last = -Infinity
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  b.getContext('2d')!.drawImage(armStatic(), 0, 0)
  function tick(time: number) {
    if (document.hidden) return
    if (motion.matches || time - last >= 66) {
      draw(motion.matches ? 0 : time)
      last = time
    }
    if (!motion.matches) frame = requestAnimationFrame(tick)
  }
  function restart() {
    cancelAnimationFrame(frame)
    last = -Infinity
    if (!document.hidden) frame = requestAnimationFrame(tick)
  }
  motion.addEventListener('change', restart)
  document.addEventListener('visibilitychange', restart)
  restart()
  return () => {
    cancelAnimationFrame(frame)
    motion.removeEventListener('change', restart)
    document.removeEventListener('visibilitychange', restart)
  }
}
