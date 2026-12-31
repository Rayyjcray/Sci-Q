import { useState } from 'react'
import { Link } from 'react-router-dom'
import { gameRpc } from '../../features/game/backend'
import { useAdminQuery, useRefreshAdmin } from './adminApi'
import { Icon, QueryState } from './Controls'

type Content = { id: string; title: string; published: boolean }
type Campaign = Content & {
  owner: string
  chapters: (Content & { quests: number })[]
}

export function Campaigns() {
  const query = useAdminQuery<Campaign[]>('admin_campaigns')
  const refresh = useRefreshAdmin()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function control(item: Content, kind: 'chapter' | 'campaign') {
    const action = item.published ? 'Unpublish' : 'Publish'
    async function toggle() {
      if (
        busy ||
        !window.confirm(action + ' ' + kind + ' “' + item.title + '”?')
      )
        return
      setBusy(true)
      setError('')
      try {
        await gameRpc('admin_publish', {
          p_kind: kind,
          p_id: item.id,
          p_publish: !item.published,
        })
        await refresh('admin_campaigns')
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : 'Could not change publication.',
        )
      } finally {
        setBusy(false)
      }
    }
    return (
      <button
        className={item.published ? undefined : 'sa-primary'}
        disabled={busy}
        onClick={toggle}
      >
        {action} {kind}
      </button>
    )
  }
  return (
    <>
      <div className="sa-line">
        <h2>Campaigns</h2>
        <Link className="sa-link" to="/class/chapters">
          Chapter access <Icon name="arrow" />
        </Link>
      </div>
      <QueryState query={query} />
      {error && <p role="alert">{error}</p>}
      {query.data?.length === 0 && <p>No campaigns yet.</p>}
      {!query.error &&
        query.data?.map((campaign) => (
          <section className="sa-panel" key={campaign.id}>
            <div className="sa-line">
              <div>
                <h3>{campaign.title}</h3>
                <p>
                  {campaign.owner} ·{' '}
                  <span
                    className="sa-publish"
                    data-published={campaign.published}
                  >
                    {campaign.published ? 'Published' : 'Unpublished'}
                  </span>
                </p>
              </div>
              {control(campaign, 'campaign')}
            </div>
            <ul className="sa-list">
              {campaign.chapters.map((chapter) => (
                <li key={chapter.id}>
                  <div>
                    <strong>{chapter.title}</strong>
                    <p>
                      {chapter.quests} quest{chapter.quests === 1 ? '' : 's'} ·{' '}
                      <span
                        className="sa-publish"
                        data-published={chapter.published}
                      >
                        {chapter.published ? 'Published' : 'Unpublished'}
                      </span>
                    </p>
                  </div>
                  {control(chapter, 'chapter')}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  )
}
