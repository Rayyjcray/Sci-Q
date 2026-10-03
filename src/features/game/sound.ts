export type SoundName = 'tap' | 'ok' | 'bad' | 'pu' | 'up' | 'win' | 'lose'

const NOTES: Record<SoundName, [number, number][]> = {
  tap: [[520, 0.05]],
  ok: [
    [660, 0.08],
    [880, 0.12],
  ],
  bad: [[220, 0.16]],
  pu: [
    [523, 0.07],
    [659, 0.07],
    [784, 0.12],
  ],
  up: [
    [523, 0.09],
    [659, 0.09],
    [784, 0.09],
    [1047, 0.2],
  ],
  win: [
    [523, 0.09],
    [784, 0.15],
  ],
  lose: [
    [330, 0.12],
    [247, 0.2],
  ],
}

let audio: AudioContext | null = null

export function playSound(kind: SoundName, muted: boolean) {
  if (muted) return
  try {
    const Ctx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    audio = audio || new Ctx()
    let time = audio.currentTime
    NOTES[kind].forEach(([freq, dur]) => {
      const osc = audio!.createOscillator()
      const gain = audio!.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.04, time)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur)
      osc.connect(gain)
      gain.connect(audio!.destination)
      osc.start(time)
      osc.stop(time + dur)
      time += dur * 0.9
    })
  } catch {
    /* browsers can block audio until a gesture */
  }
}
