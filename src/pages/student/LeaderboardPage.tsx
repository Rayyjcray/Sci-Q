import { fmt } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'

export function LeaderboardPage() {
  const { profile, boardTab, setBoardTab, fx, dashboard } = useGame()
  const rows = dashboard
    ? boardTab === 'c'
      ? dashboard.leaderboard
      : dashboard.overall
    : [
        {
          id: 'demo',
          name: profile.name,
          score: profile.exp,
          rank: 1,
          you: true,
        },
      ]
  return (
    <>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <h1 style={{ fontSize: '1.6rem' }} className="grow">
          Leaderboard
        </h1>
        <div className="seg" style={{ minWidth: 240 }}>
          <button
            type="button"
            className={boardTab === 'c' ? 'on' : undefined}
            onClick={() => {
              fx('tap')
              setBoardTab('c')
            }}
          >
            This chapter
          </button>
          <button
            type="button"
            className={boardTab === 'o' ? 'on' : undefined}
            onClick={() => {
              fx('tap')
              setBoardTab('o')
            }}
          >
            Overall
          </button>
        </div>
      </div>
      <div className="card">
        {boardTab === 'o' && (
          <p className="muted" style={{ marginBottom: 16 }}>
            Cumulative EXP among students who share your enrolled chapters.
          </p>
        )}
        {rows.length === 0 && (
          <p className="muted">Join a chapter to see its leaderboard.</p>
        )}
        {rows.map((row, index) => (
          <div
            key={row.id}
            style={{ animationDelay: `${index * 50}ms` }}
            className={cx('lb fi', row.you && 'me')}
          >
            <b style={{ width: 28 }}>{row.rank}</b>
            <span className="grow">
              <b>
                {row.name}
                {row.you ? ' (you)' : ''}
              </b>
            </span>
            <span className="chip g">{fmt(row.score)} EXP</span>
          </div>
        ))}
      </div>
    </>
  )
}
