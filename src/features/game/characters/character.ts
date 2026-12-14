import boyIdle from './boy-idle.png'
import boyBreath from './boy-idle-breath.png'
import girlIdle from './girl-idle.png'
import girlBreath from './girl-idle-breath.png'

export const CHARACTERS = [
  { id: 'girl', label: 'Girl', idleFrames: [girlIdle, girlBreath] },
  { id: 'boy', label: 'Boy', idleFrames: [boyIdle, boyBreath] },
] as const

export type Character = (typeof CHARACTERS)[number]

export function getCharacter(value: unknown) {
  return CHARACTERS.find(({ id }) => id === value)
}
