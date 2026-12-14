import boyIdle from './boy-idle.png'
import girlIdle from './girl-idle.png'

export const CHARACTERS = [
  { id: 'girl', label: 'Girl', sprite: girlIdle },
  { id: 'boy', label: 'Boy', sprite: boyIdle },
] as const

export type Character = (typeof CHARACTERS)[number]

export function getCharacter(value: unknown) {
  return CHARACTERS.find(({ id }) => id === value)
}
