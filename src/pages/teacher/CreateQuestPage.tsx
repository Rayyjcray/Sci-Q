import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useBeforeUnload, useBlocker } from 'react-router-dom'
import { gameRpc } from '../../features/game/backend'
import { useGame } from '../../features/game/useGame'
import { questNpcs, type QuestNpc } from '../../features/game/questNpcs'
import { isSupabaseConfigured } from '../../lib/env'
import { ChapterPicker, TeacherError } from './ChapterPicker'
import { type TeacherChapter, useChapterData } from './teacherApi'
import { QuestionEditor } from './QuestionEditor'
import {
  checkQuestions,
  newDraft,
  questTypes,
  type QuestType,
  type QuestContent,
  type Draft,
  type Library,
} from './questContent'

const LEVELS = ['Easy', 'Medium', 'Hard']
const NPCS = Object.keys(questNpcs) as QuestNpc[]
const confirmDiscard = () =>
  window.confirm('Discard unsaved changes to this quest?')

function Editor({
  chapter,
  library,
}: {
  chapter?: TeacherChapter
  library?: Library
}) {
  const { made, addDemoQuest, fx, toast, dashboard } = useGame()
  const client = useQueryClient()
  const [draft, setDraft] = useState(newDraft)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const quest = draft.content
  const invalidTitle = Boolean(error) && quest.title.trim().length < 3
  const unsaved = Boolean(chapter) && dirty
  useBeforeUnload((event) => {
    if (unsaved) event.preventDefault()
  })
  // Auth redirects and explicit sign-out replace the current history entry.
  useBlocker(
    ({ historyAction, currentLocation, nextLocation }) =>
      unsaved &&
      historyAction !== 'REPLACE' &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search) &&
      !confirmDiscard(),
  )
  const regular =
    library?.published.filter((q) => !q.boss).length ?? made.length
  const hasBoss = library?.published.some((q) => q.boss)
  const limit = quest.boss ? hasBoss : regular >= 10
  const save = useMutation({
    gcTime: 0,
    mutationFn: (publish: boolean) =>
      gameRpc<number>('game_save_quest', {
        p_chapter: chapter!.id,
        p_id: draft.id,
        p_revision: draft.revision,
        p_content: { ...quest, title: quest.title.trim() },
        p_publish: publish,
      }),
    onSuccess: async (revision, publish) => {
      setDirty(false)
      setDraft(publish ? newDraft() : { ...draft, revision })
      toast(publish ? 'Quest published.' : 'Draft saved.', 'ok')
      await Promise.all([
        client.invalidateQueries({
          queryKey: ['game_teacher_quests', dashboard?.userId, chapter?.id],
        }),
        client.invalidateQueries({
          queryKey: ['teacher-chapters', dashboard?.userId],
        }),
      ])
    },
    onError: (reason) => setError(reason.message),
  })
  function update(patch: Partial<QuestContent>) {
    setError('')
    setDirty(true)
    setDraft({ ...draft, content: { ...quest, ...patch } })
  }
  function openDraft(value: Draft) {
    if (dirty && !confirmDiscard()) return
    setDraft(value)
    setDirty(false)
    setError('')
    document.getElementById('qt')?.focus()
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (save.isPending) return
    const title = quest.title.trim()
    if (title.length < 3) {
      setError('Give the quest a title of at least 3 characters.')
      document.getElementById('qt')?.focus()
      return
    }
    setError('')
    if (!chapter) {
      if (
        addDemoQuest({
          title,
          type: questTypes[quest.type],
          difficulty: LEVELS[quest.difficulty - 1],
        })
      )
        update({ title: '' })
      return
    }
    const publish =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
      'publish'
    if (publish) {
      const problem = checkQuestions(quest)
      if (problem) {
        setError(problem)
        return
      }
    }
    save.mutate(publish)
  }

  return (
    <div className="master-builder">
      <form className="lobby-panel master-form" onSubmit={submit}>
        <fieldset className="master-fields" disabled={save.isPending}>
          <h2>{draft.revision ? 'Edit draft' : 'Quest details'}</h2>
          <div className="master-field">
            <label htmlFor="qt">Quest title</label>
            <input
              id="qt"
              className={invalidTitle ? 'in err' : 'in'}
              aria-invalid={invalidTitle}
              aria-describedby={invalidTitle ? 'title-error' : undefined}
              placeholder="Example: Physical Properties"
              maxLength={120}
              value={quest.title}
              onChange={(e) => update({ title: e.target.value })}
            />
            {invalidTitle && (
              <p role="alert" id="title-error">
                {error}
              </p>
            )}
          </div>
          <div className="master-field">
            <label htmlFor="ty">Quest type</label>
            <select
              id="ty"
              className="in"
              value={quest.type}
              onChange={(e) =>
                update({
                  type: e.target.value as QuestType,
                  questions: quest.questions.map((q) => ({
                    ...q,
                    correct: -1,
                  })),
                })
              }
            >
              {Object.entries(questTypes).map(([type, label]) => {
                const demoOnly =
                  Boolean(chapter) &&
                  (type === 'image_based' || type === 'drawing_submit')
                return (
                  <option key={type} value={type} disabled={demoOnly}>
                    {label}
                    {demoOnly ? ' (demo only)' : ''}
                  </option>
                )
              })}
            </select>
          </div>
          {chapter && (
            <label className="master-feedback">
              <input
                type="checkbox"
                checked={quest.boss}
                onChange={(e) => update({ boss: e.target.checked })}
              />
              Final boss quest · 25 EXP
            </label>
          )}
          <div>
            <span className="lab">Difficulty</span>
            <div className="lobby-choices" role="group" aria-label="Difficulty">
              {LEVELS.map((level, i) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={quest.difficulty === i + 1}
                  className="lobby-picker"
                  onClick={() => {
                    fx('tap')
                    update({ difficulty: i + 1 })
                  }}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="master-pair">
            <label>
              Attempts
              <input
                className="in"
                type="number"
                min={1}
                max={5}
                required
                value={quest.maxAttempts || ''}
                onChange={(e) =>
                  update({ maxAttempts: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Time limit
              <select
                className="in"
                value={quest.timeLimit}
                onChange={(e) => update({ timeLimit: Number(e.target.value) })}
              >
                {[0, 5, 10, 15].map((minutes) => (
                  <option key={minutes} value={minutes * 60}>
                    {minutes ? minutes + ' minutes' : 'No limit'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <span className="lab">NPC sprite</span>
            <div className="lobby-choices" role="group" aria-label="NPC sprite">
              {NPCS.map((npc) => (
                <button
                  key={npc}
                  type="button"
                  aria-pressed={quest.npc === npc}
                  className="lobby-picker"
                  onClick={() => {
                    fx('tap')
                    update({ npc })
                  }}
                >
                  <img
                    className="master-creature"
                    src={questNpcs[npc]}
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
              checked={quest.feedback}
              onChange={(e) => update({ feedback: e.target.checked })}
            />
            Show feedback after each answer
          </label>
          {chapter && (
            <QuestionEditor
              quest={quest}
              onChange={(questions) => update({ questions })}
            />
          )}
          {error && !invalidTitle && <p role="alert">{error}</p>}
          {chapter ? (
            <>
              <small>
                {!chapter.published
                  ? 'You can save drafts until this campaign and chapter are live.'
                  : limit
                    ? quest.boss
                      ? 'This chapter already has a final boss.'
                      : 'All 10 regular quest slots are filled.'
                    : `Publishing adds this quest to ${chapter.title} for all enrolled students. Pass at 70% to earn ${quest.boss ? 25 : 7.5} EXP.`}
              </small>
              <div className="master-row">
                <button type="submit" className="lobby-button" value="draft">
                  {save.isPending && !save.variables ? 'Saving…' : 'Save draft'}
                </button>
                <button
                  type="submit"
                  className="lobby-button primary"
                  value="publish"
                  disabled={!chapter.published || limit}
                >
                  {save.isPending && save.variables
                    ? 'Publishing…'
                    : 'Publish quest'}
                </button>
              </div>
            </>
          ) : (
            <button className="lobby-button primary" type="submit">
              Add quest
            </button>
          )}
        </fieldset>
      </form>
      <aside className="lobby-panel master-quests">
        <div className="master-preview">
          <img
            className="master-creature"
            src={questNpcs[quest.npc]}
            alt={quest.npc + ' preview'}
          />
        </div>
        {library && chapter ? (
          <>
            <h2>{chapter.title}</h2>
            <div className="master-row">
              <h3>My drafts</h3>
              <button
                type="button"
                className="lobby-picker"
                disabled={save.isPending}
                onClick={() => openDraft(newDraft())}
              >
                + New quest
              </button>
            </div>
            {!library.drafts.length && (
              <small>
                Save unfinished work here. Only you can see your drafts.
              </small>
            )}
            {library.drafts.map((d) => (
              <div key={d.id} className="master-row">
                <b>{d.content.title}</b>
                <button
                  type="button"
                  className="lobby-picker"
                  disabled={save.isPending}
                  onClick={() => openDraft(d)}
                  aria-label={'Edit ' + d.content.title}
                >
                  Edit
                </button>
              </div>
            ))}
            <h3 className="master-note">Published quests</h3>
            <small aria-live="polite">
              {regular} of 10 regular quests ·{' '}
              {hasBoss ? 'Boss published' : 'No boss yet'}
            </small>
            <ol>
              {library.published.map((q, i) => (
                <li key={q.id} className="lobby-row">
                  <span className="master-index">{i + 1}</span>
                  <div>
                    <b>
                      {q.boss ? 'Boss · ' : ''}
                      {q.title}
                    </b>
                    <small>
                      {questTypes[q.type]} · {q.questionCount}{' '}
                      {q.questionCount === 1 ? 'question' : 'questions'}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
            <Link
              className="master-link"
              to={'/class/chapters?chapter=' + chapter.id}
            >
              Manage enrollment
            </Link>
          </>
        ) : (
          <>
            <h2>Chapter 1 quests</h2>
            <p aria-live="polite">
              {made.length} of 10 regular quests created.
            </p>
            <ol>
              {made.map((q, i) => (
                <li className="lobby-row" key={i}>
                  <span className="master-index">{i + 1}</span>
                  <div>
                    <b>{q.title}</b>
                    <small>
                      {q.type} · {q.difficulty}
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
              Demo quests stay in this session.
            </small>
          </>
        )}
      </aside>
    </div>
  )
}

function ChapterEditor({ chapter }: { chapter: TeacherChapter }) {
  const query = useChapterData<Library>('game_teacher_quests', chapter.id)
  if (query.isPending)
    return (
      <p role="status" className="lobby-panel master-message">
        Loading quests…
      </p>
    )
  if (query.error)
    return <TeacherError error={query.error} retry={query.refetch} />
  return <Editor chapter={chapter} library={query.data} />
}
export function CreateQuestPage() {
  return (
    <>
      <h1>Create a quest</h1>
      {isSupabaseConfigured() ? (
        <ChapterPicker>
          {(chapter) => <ChapterEditor chapter={chapter} />}
        </ChapterPicker>
      ) : (
        <Editor />
      )}
    </>
  )
}
