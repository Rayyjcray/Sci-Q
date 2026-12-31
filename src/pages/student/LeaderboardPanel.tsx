import { useRef } from 'react'
import { ChapterControls } from '../../features/game/ChapterControls'
import { fmt } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { DashboardIcon } from './DashboardIcon'
import './LeaderboardPanel.css'

function Rank({ rank }: { rank: number }) {
  return (
    <span className="student-rank" data-rank={rank}>
      {rank <= 3 && (
        <svg viewBox="0 0 32 38" aria-hidden="true">
          <path fill="#593329" d="M6 19h20v18h-4v-2h-3v-2h-6v2h-3v2H6z" />
          <path fill="#c34a3d" d="M8 23h16v11h-2v-2h-4v-2h-4v2h-4v2H8z" />
          <path
            fill="#593329"
            d="M10 0h12v2h4v3h3v4h2v12h-2v4h-3v3h-4v2H10v-2H6v-3H3v-4H1V9h2V5h3V2h4z"
          />
          <path
            fill="currentColor"
            d="M10 2h12v2h3v3h2v3h2v10h-2v3h-2v3h-3v2H10v-2H7v-3H5v-3H3V10h2V7h2V4h3z"
          />
          <path
            fill="#fff"
            opacity=".65"
            d="M10 3h12v2H10v2H8v3H6v7H4v-7h2V7h2V5h2z"
          />
          <path
            fill="#522b1c"
            opacity=".28"
            d="M26 14h3v6h-2v3h-2v3h-3v2H10v-2h10v-2h3v-3h3z"
          />
        </svg>
      )}
      <b>
        <span className="sr-only">Rank </span>
        {rank}
      </b>
    </span>
  )
}

export function LeaderboardPanel() {
  const { profile, boardTab, setBoardTab, fx, dashboard } = useGame()
  const currentRow = useRef<HTMLLIElement>(null)
  const overall = boardTab === 'o'
  const chapter = dashboard?.chapters.find((c) => c.id === dashboard.chapterId)
  const rows = dashboard
    ? overall
      ? dashboard.overall
      : dashboard.leaderboard
    : [
        {
          id: 'demo',
          name: profile.name,
          score: profile.exp,
          rank: 1,
          you: true,
        },
      ]
  const student = rows.find((row) => row.you)
  const title = overall
    ? 'All chapters'
    : (chapter?.title ?? (dashboard ? 'Start your journey' : 'Matter'))

  return (
    <>
      <div className="lobby-banner ranking-banner" aria-hidden="true">
        <span className="lobby-portrait">
          <DashboardIcon name="ranks" />
        </span>
      </div>
      <div
        className="lobby-choices ranking-scope"
        role="group"
        aria-label="Leaderboard scope"
      >
        {(['c', 'o'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className="lobby-picker"
            aria-pressed={boardTab === tab}
            onClick={() => {
              fx('tap')
              setBoardTab(tab)
            }}
          >
            {tab === 'c' ? 'This chapter' : 'Overall'}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <div className="ranking-heading">
          <h3>{title}</h3>
          {student && (
            <button
              type="button"
              title="Go to your score"
              onClick={() => {
                currentRow.current?.focus({ preventScroll: true })
                currentRow.current?.scrollIntoView({ block: 'center' })
              }}
            >
              Your rank #{student.rank}
            </button>
          )}
        </div>
        {overall && (
          <small>
            Cumulative EXP among students who share your enrolled chapters.
          </small>
        )}
      </div>
      {rows.length ? (
        <ol
          key={boardTab}
          className="ranking-list"
          tabIndex={0}
          aria-label={title + ' rankings'}
        >
          {rows.map((row, index) => (
            <li
              key={row.id}
              ref={row.you ? currentRow : undefined}
              tabIndex={row.you ? -1 : undefined}
              aria-current={row.you ? 'true' : undefined}
              className="fi"
              style={{ animationDelay: `${Math.min(index, 5) * 40}ms` }}
            >
              <Rank rank={row.rank} />
              <strong>
                {row.name}
                {row.you ? ' (you)' : ''}
              </strong>
              <span className="ranking-score">{fmt(row.score)} EXP</span>
            </li>
          ))}
        </ol>
      ) : !chapter ? (
        <>
          <p>Join a chapter to see its leaderboard.</p>
          <ChapterControls />
        </>
      ) : (
        <p>No scores yet. Complete a quest to earn EXP.</p>
      )}
    </>
  )
}
