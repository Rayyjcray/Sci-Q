import { fmt } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'

const CHAPTER = [
  ['Maya K.', 88],
  ['Leo P.', 74],
  ['Noor S.', 61],
  ['Ken T.', 52],
  ['Ivy R.', 40],
] as const

const OVERALL = [
  ['Maya K.', 310],
  ['Leo P.', 285],
  ['Noor S.', 250],
  ['Ken T.', 190],
  ['Ivy R.', 160],
] as const

export function LeaderboardPage() {
  const { profile, boardTab, setBoardTab, fx } = useGame()
  const peers = boardTab === 'c' ? CHAPTER : OVERALL
  const mine = boardTab === 'c' ? profile.exp : profile.exp + 120
  const rows = [
    ...peers.map(([name, score]) => ({ name: String(name), score: Number(score), you: false })),
    { name: `${profile.name} (you)`, score: mine, you: true },
  ].sort((a, b) => b.score - a.score)
  return (
    <>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <h1 style={{ fontSize: '1.6rem' }} className="grow">
          Leaderboard
        </h1>
        <div className="seg" style={{ minWidth: 240 }}>
          <button type="button" className={boardTab === 'c' ? 'on' : undefined} onClick={() => { fx('tap'); setBoardTab('c') }}>
            This chapter
          </button>
          <button type="button" className={boardTab === 'o' ? 'on' : undefined} onClick={() => { fx('tap'); setBoardTab('o') }}>
            Overall
          </button>
        </div>
      </div>
      <div className="card">
        {rows.map((row, index) => (
          <div key={row.name} style={{ animationDelay: `${index * 50}ms` }} className={cx('lb fi', row.you && 'me')}>
            <b style={{ width: 28 }}>{index + 1}</b>
            <span className="grow">
              <b>{row.name}</b>
            </span>
            <span className="chip g">{fmt(row.score)} EXP</span>
          </div>
        ))}
      </div>
    </>
  )
}
