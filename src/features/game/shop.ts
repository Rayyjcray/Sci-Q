export const goods = [
  {
    id: 'potion',
    name: 'Healing draught',
    price: 80,
    currency: 'gold',
    effect: 'Restores a heart during a quest.',
  },
  {
    id: 'leaf',
    name: 'Moonleaf',
    price: 30,
    currency: 'gold',
    effect: 'Gives a clue for short answers or multiple choice.',
  },
  {
    id: 'blade',
    name: 'Azure blade',
    price: 150,
    currency: 'gems',
    effect: 'Equip for 12 extra attack and a bonus heart in boss battles.',
  },
] as const

export type Goods = (typeof goods)[number]
export type Currency = Goods['currency']

export type ShopAction = Goods['id'] | 'equip' | 'unequip'
export interface Bag {
  gold: number
  gems: number
  potion: number
  leaf: number
  blade: 0 | 1
  equipped: boolean
  version: number
}
