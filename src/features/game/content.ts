export type Role = 'student' | 'master'
export type EqKey = 'hat' | 'gl' | 'cape'
export type Eq = Record<EqKey, 0 | 1>
export type PowerName = 'shield' | 'heal' | 'hint'
export type GlyphName =
  | 'podium'
  | 'heart'
  | 'star'
  | 'lock'
  | 'check'
  | 'bolt'
  | 'skull'
  | 'shield'
  | 'flask'

export type Question =
  | { t: 'mc' | 'tf'; q: string; o: string[]; a: number; f: string }
  | { t: 'sa'; q: string; a: string; f: string }

export const GLYPHS: Record<GlyphName, readonly string[]> = {
  podium: [
    '...11...',
    '...11...',
    '...11...',
    '...11.11',
    '.1111.11',
    '.1111.11',
    '.1111.11',
    '11111111',
  ],
  heart: [
    '........',
    '.11..11.',
    '11111111',
    '11111111',
    '11111111',
    '.111111.',
    '..1111..',
    '...11...',
  ],
  star: [
    '...11...',
    '...11...',
    '11111111',
    '.111111.',
    '..1111..',
    '..1111..',
    '.11..11.',
    '.1....1.',
  ],
  lock: [
    '..1111..',
    '.11..11.',
    '.11..11.',
    '11111111',
    '11111111',
    '111..111',
    '111..111',
    '11111111',
  ],
  check: [
    '.......1',
    '......11',
    '.....11.',
    '1...11..',
    '11.11...',
    '.111....',
    '..1.....',
    '........',
  ],
  bolt: [
    '....111.',
    '...111..',
    '..1111..',
    '.1111111',
    '...111..',
    '..111...',
    '.11.....',
    '11......',
  ],
  skull: [
    '.111111.',
    '11111111',
    '11.11.11',
    '11111111',
    '.111111.',
    '.1.11.1.',
    '.1.11.1.',
    '........',
  ],
  shield: [
    '11111111',
    '11111111',
    '11111111',
    '11111111',
    '.111111.',
    '..1111..',
    '...11...',
    '........',
  ],
  flask: [
    '...11...',
    '...11...',
    '..1111..',
    '.111111.',
    '11111111',
    '11111111',
    '11111111',
    '.111111.',
  ],
}

export const QUEST_TITLES = [
  'Meet the Matter',
  'States of Matter',
  'Physical Properties',
  'Chemical Properties',
  'Mixtures',
  'Solutions',
  'Separating Mixtures',
  'Density',
  'Elements',
  'Compounds',
  'The Matter Master',
]

export const QUESTIONS: Question[] = [
  {
    t: 'mc',
    q: 'Which state of matter has a definite volume but no definite shape?',
    o: ['Solid', 'Liquid', 'Gas', 'Plasma'],
    a: 1,
    f: 'Liquids take the shape of their container but keep their volume.',
  },
  {
    t: 'tf',
    q: 'Water boiling is a chemical change.',
    o: ['True', 'False'],
    a: 1,
    f: 'Boiling is a physical change. The molecules stay H2O.',
  },
  {
    t: 'sa',
    q: 'What is it called when a gas turns into a liquid?',
    a: 'condensation',
    f: 'Gas particles lose energy and clump together.',
  },
  {
    t: 'mc',
    q: 'Which of these is a mixture?',
    o: ['Salt', 'Saltwater', 'Oxygen', 'Gold'],
    a: 1,
    f: 'Saltwater is salt dissolved in water.',
  },
  {
    t: 'tf',
    q: 'Density equals mass divided by volume.',
    o: ['True', 'False'],
    a: 0,
    f: 'd = m / V',
  },
  {
    t: 'sa',
    q: 'What do we call a substance made of only one kind of atom?',
    a: 'element',
    f: 'Elements cannot be broken down by chemical means.',
  },
]

export const QUESTION_LABEL = {
  mc: 'Multiple choice',
  tf: 'True or false',
  sa: 'Short answer',
} as const

export const POWERS: Record<PowerName, [string, string]> = {
  shield: ['Shield', 'Your next wrong answer costs no heart.'],
  heal: ['Heal', 'Restore one heart.'],
  hint: ['Hint', 'Removes two wrong options, or shows the first letter.'],
}

export const ACCESSORIES: { key: EqKey; name: string; level: number }[] = [
  { key: 'hat', name: 'Red cap', level: 1 },
  { key: 'gl', name: 'Lab goggles', level: 2 },
  { key: 'cape', name: 'Gold cape', level: 3 },
]

export const QUEST_TYPES = [
  'Multiple choice',
  'True or false',
  'Short answer',
  'Image identification',
  'Drawing activity',
]

export const ROSTER = [
  ['Maya K.', 10, 92, 0],
  ['Leo P.', 8, 81, 0],
  ['Noor S.', 6, 64, 0],
  ['Ken T.', 4, 38, 1],
  ['Ivy R.', 3, 35, 1],
  ['Omar D.', 1, 0, 0],
] as const

export function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function levelOf(exp: number) {
  return 1 + Math.floor(exp / 20)
}

export function levelPct(exp: number) {
  return (exp % 20) * 5
}

export function expToNext(exp: number) {
  return Math.round((20 - (exp % 20)) * 10) / 10
}

export function homeFor(role: Role | null) {
  return role === 'master' ? '/class' : '/dashboard'
}
