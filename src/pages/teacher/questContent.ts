import type { QuestNpc } from '../../features/game/questNpcs'

export const questTypes = {
  multiple_choice: 'Multiple choice',
  true_false: 'True or false',
  short_answer: 'Short answer',
  image_based: 'Image identification',
  drawing_submit: 'Drawing activity',
}
export type QuestType = keyof typeof questTypes
export interface QuestionInput {
  prompt: string
  choices: string[]
  correct: number
  answer: string
  explanation: string
}
export interface QuestContent {
  title: string
  type: QuestType
  difficulty: number
  maxAttempts: number
  timeLimit: number
  npc: QuestNpc
  feedback: boolean
  boss: boolean
  questions: QuestionInput[]
}
export interface Draft {
  id: string
  revision: number
  content: QuestContent
}
export interface Library {
  drafts: Draft[]
  published: {
    id: string
    title: string
    type: QuestType
    questionCount: number
    boss: boolean
  }[]
}

export function blankQuestion(): QuestionInput {
  return {
    prompt: '',
    choices: ['', ''],
    correct: -1,
    answer: '',
    explanation: '',
  }
}
export function newDraft(): Draft {
  return {
    id: crypto.randomUUID(),
    revision: 0,
    content: {
      title: '',
      type: 'multiple_choice',
      difficulty: 1,
      maxAttempts: 3,
      timeLimit: 300,
      npc: 'Slime',
      feedback: true,
      boss: false,
      questions: [blankQuestion()],
    },
  }
}
export function checkQuestions(quest: QuestContent) {
  for (const [i, q] of quest.questions.entries()) {
    const prefix = 'Question ' + (i + 1)
    if (!q.prompt.trim()) return prefix + ' needs a prompt.'
    if (quest.type === 'short_answer') {
      if (!q.answer.trim()) return prefix + ' needs an answer.'
    } else {
      if (quest.type === 'multiple_choice') {
        const options = q.choices.map((value) => value.trim().toLowerCase())
        if (options.includes('') || new Set(options).size !== options.length)
          return prefix + ' needs a different answer in each choice.'
      }
      if (q.correct < 0)
        return 'Select the correct answer for question ' + (i + 1) + '.'
    }
  }
}
