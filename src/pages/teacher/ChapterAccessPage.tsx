import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { gameRpc } from '../../features/game/backend'
import { ChapterScene } from '../student/ChapterScene'
import key from '../admin/art/key.svg'
import { TeacherError } from './ChapterPicker'
import { useTeacherChapters, type TeacherChapter } from './teacherApi'

function CreateChapter({
  chapters,
  created,
}: {
  chapters: TeacherChapter[]
  created: (id: string) => Promise<void>
}) {
  const campaigns = new Map(
    chapters
      .filter((ch) => ch.owned && ch.campaignPublished)
      .map((ch) => [ch.campaignId, ch.campaign]),
  )
  const [campaign, setCampaign] = useState('')
  const create = useMutation({
    mutationFn: (args: Record<string, unknown>) =>
      gameRpc<string>('game_create_chapter', args),
    onSuccess: created,
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    create.mutate({
      p_id: crypto.randomUUID(),
      p_campaign: campaign || null,
      p_campaign_title: fields.get('campaignTitle') || null,
      p_title: fields.get('chapterTitle'),
    })
  }
  return (
    <form className="lobby-panel master-form master-create" onSubmit={submit}>
      <h2>{chapters.length ? 'New chapter' : 'Create your first chapter'}</h2>
      {campaigns.size > 0 && (
        <label>
          Campaign
          <select
            className="in"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
          >
            <option value="">New campaign</option>
            {[...campaigns].map(([id, title]) => (
              <option value={id} key={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      )}
      {!campaign && (
        <label>
          Campaign title
          <input
            className="in"
            name="campaignTitle"
            required
            minLength={2}
            maxLength={120}
            placeholder="Grade 7 Science"
          />
        </label>
      )}
      <label>
        Chapter title
        <input
          className="in"
          name="chapterTitle"
          required
          minLength={2}
          maxLength={120}
          placeholder="States of Matter"
        />
      </label>
      <small>
        Your chapter will go live immediately. Students join with its enrollment
        code.
      </small>
      {create.error && <p role="alert">{create.error.message}</p>}
      <button className="lobby-button primary" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create and publish chapter'}
      </button>
    </form>
  )
}

function ChapterCard({
  chapter,
  index,
  refresh,
}: {
  chapter: TeacherChapter
  index: number
  refresh: () => Promise<void>
}) {
  const code = useMutation({
    mutationFn: () =>
      gameRpc<string>('game_chapter_code', { p_chapter: chapter.id }),
    gcTime: 0,
  })
  const publish = useMutation({
    mutationFn: () =>
      gameRpc<void>('game_publish_chapter', { p_chapter: chapter.id }),
    onSuccess: refresh,
  })
  return (
    <section className="lobby-panel master-chapter">
      <ChapterScene title={chapter.title} index={index} />
      <span className="lobby-number">{chapter.campaign}</span>
      <h2>{chapter.title}</h2>
      <p>
        {chapter.questCount} published{' '}
        {chapter.questCount === 1 ? 'quest' : 'quests'}
      </p>
      {chapter.published ? (
        <>
          <span className="master-tag good">Published</span>
          {code.error && <p role="alert">{code.error.message}</p>}
          {code.data && (
            <output aria-live="polite" aria-label="Enrollment code">
              {code.data}
            </output>
          )}
          <button
            type="button"
            className="lobby-button primary"
            aria-disabled={code.isPending}
            aria-expanded={Boolean(code.data)}
            onClick={() => {
              if (code.data) code.reset()
              else if (!code.isPending) code.mutate()
            }}
          >
            <img className="master-key" src={key} alt="" />
            {code.isPending
              ? 'Loading…'
              : code.data
                ? 'Hide enrollment code'
                : 'Show enrollment code'}
          </button>
        </>
      ) : (
        <>
          <span className="master-tag">Not published yet</span>
          {publish.error && <p role="alert">{publish.error.message}</p>}
          {chapter.owned && chapter.campaignPublished ? (
            <button
              className="lobby-button primary"
              disabled={publish.isPending}
              onClick={() => publish.mutate()}
            >
              Publish chapter
            </button>
          ) : (
            <small>
              Ask your administrator to publish the campaign and chapter.
            </small>
          )}
        </>
      )}
      <div className="lobby-links">
        <Link to={'/class?chapter=' + chapter.id}>View students</Link>
        <Link to={'/class/new?chapter=' + chapter.id}>Add a quest</Link>
      </div>
    </section>
  )
}

export function ChapterAccessPage() {
  const { user, chapters } = useTeacherChapters()
  const [adding, setAdding] = useState(false)
  const [params, setParams] = useSearchParams()
  const selected = params.get('chapter')
  const data = chapters.data ?? []
  async function refresh() {
    await chapters.refetch()
  }
  return (
    <>
      <h1>Chapter access</h1>
      {!user ? (
        <p className="lobby-panel master-message">
          Sign in with a Quest Master account to manage enrollment codes.
        </p>
      ) : chapters.isPending ? (
        <p className="lobby-panel master-message" role="status">
          Loading chapters…
        </p>
      ) : chapters.error ? (
        <TeacherError error={chapters.error} retry={refresh} />
      ) : (
        <>
          {data.length > 0 && (
            <button
              className="lobby-balance master-toggle"
              aria-expanded={adding}
              onClick={() => setAdding(!adding)}
            >
              {adding ? 'Cancel' : '+ New chapter'}
            </button>
          )}
          {(adding || !data.length) && (
            <CreateChapter
              chapters={data}
              created={async (id) => {
                setParams({ chapter: id })
                await refresh()
                setAdding(false)
              }}
            />
          )}
          <div className="master-chapters">
            {[...data]
              .sort(
                (a, b) => Number(b.id === selected) - Number(a.id === selected),
              )
              .map((ch, i) => (
                <ChapterCard
                  key={user + ch.id}
                  chapter={ch}
                  index={i}
                  refresh={refresh}
                />
              ))}
          </div>
        </>
      )}
    </>
  )
}
