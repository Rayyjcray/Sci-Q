import { ROSTER } from '../../features/game/content'

export function RosterPage() {
  const need = ROSTER.filter((student) => student[3]).length
  return (
    <>
      <h1 style={{ fontSize: '1.6rem', marginBottom: '.2rem' }}>Chapter 1 students</h1>
      <p className="muted" style={{ marginBottom: '1rem' }}>
        {need ? `${need} students may need support. Their average score is below 40%.` : 'Everyone is on track.'}
      </p>
      <div className="card tw">
        <table>
          <caption className="sr-only">Student progress</caption>
          <thead>
            <tr>
              <th>Student</th>
              <th>Quests cleared</th>
              <th>Average score</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {ROSTER.map(([name, cleared, score, support]) => (
              <tr key={name}>
                <td>
                  <b>{name}</b>
                </td>
                <td style={{ minWidth: 150 }}>
                  <div className="bar b">
                    <i style={{ width: `${(cleared / 11) * 100}%` }} />
                  </div>
                  <span className="muted" style={{ fontSize: '.8rem' }}>
                    {cleared} of 11
                  </span>
                </td>
                <td>{cleared ? `${score}%` : 'Not started'}</td>
                <td>
                  {support ? (
                    <span className="chip bad">Needs support</span>
                  ) : cleared ? (
                    <span className="chip ok">On track</span>
                  ) : (
                    <span className="chip">Not started</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
