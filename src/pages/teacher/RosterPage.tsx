import { useState } from 'react'
import { PixelIcon } from '../../components/pixel/sprites'
import { ROSTER, QUEST_TITLES } from '../../features/game/content'

const needingSupport = ROSTER.filter((student) => student[3])
const quests = QUEST_TITLES.length

export function RosterPage() {
  const [supportOnly, setSupportOnly] = useState(false)
  const students = supportOnly ? needingSupport : ROSTER
  return (
    <>
      <h1>Chapter 1 students</h1>
      <div className="master-roster">
        <aside className="lobby-panel master-overview">
          <div className="master-landscape" aria-hidden="true" />
          <div className="master-summary">
            <span className="lobby-number">Sample roster</span>
            <h2>{ROSTER.length} students</h2>
            <p>
              {needingSupport.length
                ? `${needingSupport.length} students are flagged for support with average scores below 40%.`
                : 'Everyone is on track.'}
            </p>
          </div>
          {needingSupport.length > 0 && (
            <button
              type="button"
              className="lobby-button primary"
              aria-controls="student-progress"
              onClick={() => setSupportOnly(!supportOnly)}
            >
              {supportOnly ? 'Show all students' : 'Review support list'}
            </button>
          )}
        </aside>
        <section className="lobby-panel master-progress" id="student-progress">
          <h2 aria-live="polite">
            {supportOnly ? 'Students needing support' : 'Student progress'}
          </h2>
          <table>
            <caption className="sr-only">Student progress</caption>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Quests cleared</th>
                <th scope="col">Average score</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map(([name, cleared, score, support]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td className="master-cleared">
                    <div className="master-meter" aria-hidden="true">
                      {Array.from({ length: quests }, (_, i) => (
                        <i key={i} data-done={i < cleared} />
                      ))}
                    </div>
                    <span>
                      {cleared} of {quests}
                      <span className="sr-only"> quests cleared</span>
                    </span>
                  </td>
                  <td className="master-score">
                    {cleared ? (
                      <>
                        {score}%<span> avg.</span>
                      </>
                    ) : (
                      'Not started'
                    )}
                  </td>
                  <td>
                    {support ? (
                      <span className="master-tag warn">
                        <b aria-hidden="true">!</b> Needs support
                      </span>
                    ) : cleared ? (
                      <span className="master-tag good">
                        <PixelIcon name="check" size={13} />
                        On track
                      </span>
                    ) : (
                      <span className="master-tag">Not started</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  )
}
