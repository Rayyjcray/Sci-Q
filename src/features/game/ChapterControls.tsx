import { useState, type FormEvent } from 'react'
import { useGame } from './useGame'
import { isSupabaseConfigured } from '../../lib/env'

export function ChapterControls({ onSuccess }: { onSuccess?: () => void }) {
  const { dashboard, busy, joinChapter, selectChapter } = useGame()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await joinChapter(code)
      setCode('')
      onSuccess?.()
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to join chapter.',
      )
    }
  }
  if (!isSupabaseConfigured())
    return (
      <p className="muted">
        Demo chapter: Matter. Connect Supabase to save your progress online.
      </p>
    )
  return (
    <div className="gap">
      {dashboard && dashboard.chapters.length > 0 && (
        <label>
          Chapter
          <select
            className="in"
            value={dashboard.chapterId ?? ''}
            disabled={busy}
            onChange={(event) => {
              setError('')
              void selectChapter(event.target.value)
                .then(onSuccess)
                .catch((reason: unknown) =>
                  setError(
                    reason instanceof Error
                      ? reason.message
                      : 'Unable to select chapter.',
                  ),
                )
            }}
          >
            {dashboard.chapters.map((chapter) => (
              <option value={chapter.id} key={chapter.id}>
                {chapter.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <form className="gap" onSubmit={(event) => void submit(event)}>
        <label htmlFor="chapter-enrollment-code">Enrollment code</label>
        <input
          id="chapter-enrollment-code"
          className="in"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="Code from your Quest Master"
          required
          minLength={6}
          maxLength={64}
          autoComplete="off"
          disabled={busy}
          aria-describedby={error ? 'chapter-error' : undefined}
        />
        <button className="btn gold" disabled={busy || code.trim().length < 6}>
          {busy ? 'Please wait...' : 'Join chapter'}
        </button>
        {error && (
          <p id="chapter-error" className="fb bad" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}
