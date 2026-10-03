import { useState, type FormEvent } from 'react'
import { QUEST_TYPES } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'
import { PixelIcon } from '../../components/pixel/sprites'

const TIMES = ['No limit', '5 minutes', '10 minutes', '15 minutes']
const NPCS = ['Slime', 'Golem', 'Wisp'] as const
const LEVELS = ['Easy', 'Medium', 'Hard'] as const

export function CreateQuestPage() {
  const { made, draft, updateDraft, addQuest, fx } = useGame()
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = title.trim()
    if (next.length < 3) {
      setError('Give the quest a title of at least 3 characters.')
      document.getElementById('qt')?.focus()
      return
    }
    setError('')
    if (addQuest(next)) setTitle('')
  }

  return (
    <div className="grid2">
      <form id="qf" noValidate className="card gap" onSubmit={submit}>
        <h1 style={{ fontSize: '1.4rem' }}>Create a quest</h1>
        <div>
          <label htmlFor="qt">Quest title</label>
          <input id="qt" className={cx('in', error && 'err')} placeholder="Example: Physical Properties" value={title} onChange={(event) => setTitle(event.target.value)} />
          <div className="er">{error}</div>
        </div>
        <div>
          <label htmlFor="ty">Quest type</label>
          <select id="ty" className="in" value={draft.type} onChange={(event) => updateDraft({ type: event.target.value })}>
            {QUEST_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </div>
        <div>
          <span className="lab">Difficulty</span>
          <div className="seg" role="group" aria-label="Difficulty">
            {LEVELS.map((level) => (
              <button key={level} type="button" aria-pressed={draft.diff === level} className={draft.diff === level ? 'on' : undefined} onClick={() => { fx('tap'); updateDraft({ diff: level }) }}>
                {level}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <div className="grow">
            <label htmlFor="at">Attempts</label>
            <input id="at" className="in" type="number" min={1} max={5} value={draft.att} onChange={(event) => updateDraft({ att: Number(event.target.value) })} />
          </div>
          <div className="grow">
            <label htmlFor="tm">Time limit</label>
            <select id="tm" className="in" value={draft.time} onChange={(event) => updateDraft({ time: event.target.value })}>
              {TIMES.map((time) => (
                <option key={time}>{time}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <span className="lab">NPC sprite</span>
          <div className="seg" role="group" aria-label="NPC sprite">
            {NPCS.map((npc) => (
              <button key={npc} type="button" aria-pressed={draft.npc === npc} className={draft.npc === npc ? 'on' : undefined} onClick={() => { fx('tap'); updateDraft({ npc }) }}>
                {npc}
              </button>
            ))}
          </div>
        </div>
        <label className="row" style={{ fontWeight: 600 }}>
          <input type="checkbox" checked={draft.fb} style={{ width: 20, height: 20 }} onChange={(event) => updateDraft({ fb: event.target.checked })} /> Show feedback after each answer
        </label>
        <button className="btn gold" type="submit">
          Add quest
        </button>
      </form>
      <aside className="gap">
        <div className="card">
          <h2>Chapter 1 quests</h2>
          {made.map((quest, index) => (
            <div className="lb" key={`${quest.title}-${index}`}>
              <b>{index + 1}</b>
              <span className="grow">
                <b>{quest.title}</b>
                <div className="muted" style={{ fontSize: '.8rem' }}>
                  {quest.type} · {quest.difficulty}
                </div>
              </span>
            </div>
          ))}
          <div className="lb" style={{ borderStyle: 'dashed' }}>
            <span style={{ color: 'var(--bad)' }}>
              <PixelIcon name="skull" size={18} />
            </span>
            <span className="grow">
              <b>Boss</b>
              <div className="muted" style={{ fontSize: '.8rem' }}>
                Added automatically as the final quest.
              </div>
            </span>
          </div>
          <p className="muted">{made.length} of 10 regular quests created.</p>
        </div>
      </aside>
    </div>
  )
}
