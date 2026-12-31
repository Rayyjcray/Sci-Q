import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTeacherChapters, type TeacherChapter } from './teacherApi'

export function TeacherError({
  error,
  retry,
}: {
  error: Error
  retry: () => void
}) {
  return (
    <div className="lobby-panel master-message" role="alert">
      {error.message}
      <button className="lobby-button primary" onClick={retry}>
        Try again
      </button>
    </div>
  )
}

export function ChapterPicker({
  children,
}: {
  children: (chapter: TeacherChapter) => ReactNode
}) {
  const { user, chapters } = useTeacherChapters()
  const [params, setParams] = useSearchParams()
  if (!user)
    return (
      <p className="lobby-panel master-message">
        Sign in with a Quest Master account to see your students.
      </p>
    )
  if (chapters.isPending)
    return (
      <p role="status" className="lobby-panel master-message">
        Loading chapters…
      </p>
    )
  if (chapters.error)
    return <TeacherError error={chapters.error} retry={chapters.refetch} />
  const selected = params.get('chapter')
  const active = selected
    ? chapters.data.find((ch) => ch.id === selected)
    : chapters.data[0]
  if (!active)
    return (
      <div className="lobby-panel master-message">
        <h2>
          {chapters.data.length
            ? 'Chapter unavailable'
            : 'Start your first chapter'}
        </h2>
        <p>
          {chapters.data.length
            ? 'Choose another chapter to continue.'
            : 'Create a chapter to publish quests and invite your students.'}
        </p>
        <Link className="lobby-button primary" to="/class/chapters">
          Open chapter access
        </Link>
      </div>
    )
  return (
    <>
      <label className="master-selector">
        Chapter
        <select
          value={active.id}
          onChange={(event) => setParams({ chapter: event.target.value })}
        >
          {chapters.data.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.campaign} · {ch.title}
              {ch.published ? '' : ' (Unpublished)'}
            </option>
          ))}
        </select>
      </label>
      <div key={user + active.id}>{children(active)}</div>
    </>
  )
}
