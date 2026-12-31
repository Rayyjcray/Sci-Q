import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gameRpc } from '../../features/game/backend'
import { ChapterScene } from '../student/ChapterScene'
import key from '../admin/art/key.svg'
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
  const [codeError, setCodeError] = useState<{
    id: string
    message: string
  } | null>(null)
  async function getCode(id: string) {
    setBusy(id)
    setCodeError(null)
    try {
      const code = await gameRpc<string>('game_chapter_code', { p_chapter: id })
      setCodes((current) => ({ ...current, [id]: code }))
    } catch (reason) {
      setCodeError({
        id,
        message:
          reason instanceof Error
            ? reason.message
            : 'Unable to get enrollment code.',
      })
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <h1>Chapter access</h1>
      <p className="master-intro">
        Share an enrollment code so students can join your published chapter.
      </p>
      {!session ? (
        <p className="lobby-panel master-message">
          Sign in with a Quest Master account to manage enrollment codes.
        </p>
      ) : isPending ? (
        <p className="lobby-panel master-message" role="status">
          Loading chapters...
        </p>
      ) : error ? (
        <div className="lobby-panel master-message" role="alert">
          {error.message}
          <button
            className="lobby-button primary"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </div>
      ) : data.length === 0 ? (
        <p className="lobby-panel master-message">
          No chapters are assigned to your account. Ask your school
          administrator to assign a campaign.
        </p>
      ) : (
        <div className="master-chapters">
          {data.map((chapter, index) => (
            <section className="lobby-panel master-chapter" key={chapter.id}>
              <ChapterScene title={chapter.title} index={index} />
              <span className="lobby-number">
                Chapter {String(index + 1).padStart(2, '0')}
              </span>
              <h2>{chapter.title}</h2>
              <p>
                {chapter.questCount} published{' '}
                {chapter.questCount === 1 ? 'quest' : 'quests'}
              </p>
              {chapter.published ? (
                <>
                  <span className="master-tag good">Published</span>
                  {codeError?.id === chapter.id && (
                    <p role="alert">{codeError.message}</p>
                  )}
                  {codes[chapter.id] && (
                    <output aria-live="polite" aria-label="Enrollment code">
                      {codes[chapter.id]}
                    </output>
                  )}
                  <button
                    className="lobby-button primary"
                    aria-disabled={busy !== null && !codes[chapter.id]}
                    aria-expanded={Boolean(codes[chapter.id])}
                    onClick={() => {
                      if (codes[chapter.id]) {
                        setCodes((current) => ({
                          ...current,
                          [chapter.id]: '',
                        }))
                      } else if (busy === null) {
                        // Keep keyboard focus on this button while the code loads.
                        void getCode(chapter.id)
                      }
                    }}
                  >
                    <img className="master-key" src={key} alt="" />
                    {busy === chapter.id
                      ? 'Loading...'
                      : codes[chapter.id]
                        ? 'Hide enrollment code'
                        : 'Show enrollment code'}
                  </button>
                </>
              ) : (
                <span className="master-tag">Not published yet</span>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  )
}
