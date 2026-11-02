import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gameRpc } from '../../features/game/backend'
import { useAuth } from '../../features/auth/hooks/useAuth'

interface TeacherChapter {
  id: string
  title: string
  published: boolean
  questCount: number
}

export function ChapterAccessPage() {
  const { session } = useAuth()
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['teacher-chapters', session?.user.id],
    queryFn: () => gameRpc<TeacherChapter[]>('game_teacher_chapters'),
    enabled: Boolean(session),
  })
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  async function getCode(id: string) {
    setBusy(id)
    setMessage('')
    try {
      const code = await gameRpc<string>('game_chapter_code', { p_chapter: id })
      setCodes((current) => ({ ...current, [id]: code }))
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : 'Unable to get enrollment code.',
      )
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="gap">
      <h1>Chapter access</h1>
      <p className="muted">
        Share an enrollment code with students so they can join your published
        chapter.
      </p>
      {isPending && <p>Loading chapters...</p>}
      {error && (
        <div className="fb bad" role="alert">
          {error.message}{' '}
          <button className="btn sm" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      )}
      {message && (
        <p className="fb bad" role="alert">
          {message}
        </p>
      )}
      {data?.length === 0 && (
        <p>
          No chapters are assigned to your account. Ask your school
          administrator to assign a campaign.
        </p>
      )}
      {data?.map((chapter) => (
        <section className="card gap" key={chapter.id}>
          <h2>{chapter.title}</h2>
          <p className="muted">
            {chapter.questCount} published quests ·{' '}
            {chapter.published ? 'Published' : 'Not published yet'}
          </p>
          {chapter.published && (
            <div className="row">
              <button
                className="btn pri"
                disabled={busy !== null}
                onClick={() => void getCode(chapter.id)}
              >
                {busy === chapter.id ? 'Loading...' : 'Show enrollment code'}
              </button>
              {codes[chapter.id] && (
                <output
                  aria-live="polite"
                  style={{
                    fontSize: '1.4rem',
                    fontWeight: 800,
                    letterSpacing: '.12em',
                    userSelect: 'all',
                  }}
                >
                  {codes[chapter.id]}
                </output>
              )}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
