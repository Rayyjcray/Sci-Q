import { useState, type FormEvent } from 'react'
import { QUEST_TYPES } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'
import { isSupabaseConfigured } from '../../lib/env'
import slime from '../../features/landing/art/battle-slime.svg'
import wisp from './wisp.svg'

const creatures = { Slime: slime, Golem: '/landing/golem.webp', Wisp: wisp }

const TIMES = ['No limit', '5 minutes', '10 minutes', '15 minutes']
const NPCS = Object.keys(creatures) as (keyof typeof creatures)[]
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
    <>
      <h1>Create a quest</h1>
      <div className="master-builder">
        <form
          id="qf"
          noValidate
          className="lobby-panel master-form"
          onSubmit={submit}
        >
          <h2>{isSupabaseConfigured() ? 'Quest preview' : 'Quest details'}</h2>
          <div className="master-field">
            <label htmlFor="qt">Quest title</label>
            <input
              id="qt"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'title-error' : undefined}
              className={cx('in', error && 'err')}
              placeholder="Example: Physical Properties"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            {error && (
              <p id="title-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="master-field">
            <label htmlFor="ty">Quest type</label>
            <select
              id="ty"
              className="in"
              value={draft.type}
              onChange={(event) => updateDraft({ type: event.target.value })}
            >
              {QUEST_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </div>
          <div>
            <span className="lab">Difficulty</span>
            <div className="lobby-choices" role="group" aria-label="Difficulty">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={draft.diff === level}
                  className="lobby-picker"
                  onClick={() => {
                    fx('tap')
                    updateDraft({ diff: level })
                  }}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="master-pair">
            <div>
              <label htmlFor="at">Attempts</label>
              <input
                id="at"
                className="in"
                type="number"
                min={1}
                max={5}
                value={draft.att}
                onChange={(event) =>
                  updateDraft({ att: Number(event.target.value) })
                }
              />
            </div>
            <div>
              <label htmlFor="tm">Time limit</label>
              <select
                id="tm"
                className="in"
                value={draft.time}
                onChange={(event) => updateDraft({ time: event.target.value })}
              >
                {TIMES.map((time) => (
                  <option key={time}>{time}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <span className="lab">NPC sprite</span>
            <div className="lobby-choices" role="group" aria-label="NPC sprite">
              {NPCS.map((npc) => (
                <button
                  key={npc}
                  type="button"
                  aria-pressed={draft.npc === npc}
                  className="lobby-picker"
                  onClick={() => {
                    fx('tap')
                    updateDraft({ npc })
                  }}
                >
                  <img
                    className="master-creature"
                    src={creatures[npc]}
                    alt=""
                  />{' '}
                  {npc}
                </button>
              ))}
            </div>
          </div>
          <label className="master-feedback">
            <input
              type="checkbox"
              checked={draft.fb}
              onChange={(event) => updateDraft({ fb: event.target.checked })}
            />{' '}
            Show feedback after each answer
          </label>
          <button className="lobby-button primary" type="submit">
            Add quest
          </button>
        </form>
        <aside className="lobby-panel master-quests">
          <div className="master-preview">
            <img
              className="master-creature"
              src={creatures[draft.npc]}
              alt={draft.npc + ' preview'}
            />
          </div>
          <h2>Chapter 1 quests</h2>
          <p aria-live="polite">{made.length} of 10 regular quests created.</p>
          <ol>
            {made.map((quest, index) => (
              <li className="lobby-row" key={index}>
                <span className="master-index">{index + 1}</span>
                <div>
                  <b>{quest.title}</b>
                  <small>
                    {quest.type} · {quest.difficulty}
                  </small>
                </div>
              </li>
            ))}
            <li className="lobby-row">
              <img src="/landing/golem.webp" alt="" />
              <div>
                <b>Boss</b>
                <small>Added automatically as the final quest.</small>
              </div>
            </li>
          </ol>
          <small className="master-note">
            {isSupabaseConfigured()
              ? 'Only your school content administrator can publish quests to your class.'
              : 'Demo quests stay in this session.'}
          </small>
        </aside>
      </div>
    </>
  )
}
