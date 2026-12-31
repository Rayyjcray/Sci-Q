import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PixelIcon } from '../../components/pixel/sprites'
import { ChapterPicker, TeacherError } from './ChapterPicker'
import { useChapterData, type TeacherChapter } from './teacherApi'

interface Student {
  id: string
  name: string
  cleared: number
  started: boolean
  score: number | null
  test: boolean
}
function needsSupport({ score }: Student) {
  return score !== null && score < 40
}

function StudentRoster({ chapter }: { chapter: TeacherChapter }) {
  const [supportOnly, setSupportOnly] = useState(false)
  const roster = useChapterData<{ students: Student[]; total: number }>(
    'game_teacher_roster',
    chapter.id,
  )
  if (roster.isPending)
    return (
      <p className="lobby-panel master-message" role="status">
        Loading students…
      </p>
    )
  if (roster.error)
    return <TeacherError error={roster.error} retry={roster.refetch} />
  const { students, total } = roster.data
  const flagged = students.filter(needsSupport)
  const filtered = supportOnly && flagged.length > 0
  const rows = filtered ? flagged : students
  return (
    <div className="master-roster">
      <aside className="lobby-panel master-overview">
        <div className="master-landscape" aria-hidden="true" />
        <div className="master-summary">
          <span className="lobby-number">Enrolled</span>
          <h2>
            {students.length} {students.length === 1 ? 'student' : 'students'}
          </h2>
          <p>
            {flagged.length
              ? `${flagged.length} ${flagged.length === 1 ? 'student has' : 'students have'} an average below 40%.`
              : students.length
                ? 'No students are currently flagged for support.'
                : 'Share the chapter code to invite your class.'}
          </p>
        </div>
        {flagged.length > 0 ? (
          <button
            type="button"
            className="lobby-button primary"
            aria-controls="student-progress"
            onClick={() => setSupportOnly(!filtered)}
          >
            {filtered ? 'Show all students' : 'Review support list'}
          </button>
        ) : (
          <Link
            to={'/class/chapters?chapter=' + chapter.id}
            className="lobby-button primary"
          >
            Manage enrollment
          </Link>
        )}
      </aside>
      <section className="lobby-panel master-progress" id="student-progress">
        <h2 aria-live="polite">
          {filtered ? 'Students needing support' : 'Student progress'}
        </h2>
        <div className="master-row">
          <small>Average of scored attempts on published quests</small>
          <button
            className="lobby-picker"
            disabled={roster.isFetching}
            onClick={() => void roster.refetch()}
          >
            {roster.isFetching ? 'Updating…' : 'Refresh'}
          </button>
        </div>
        {rows.length === 0 ? (
          <p>No students have joined this chapter yet.</p>
        ) : (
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
              {rows.map((student) => (
                <tr key={student.id}>
                  <th scope="row">
                    {student.name}
                    {student.test && <small>Test account</small>}
                  </th>
                  <td className="master-cleared">
                    <div className="master-meter" aria-hidden="true">
                      {Array.from({ length: total }, (_, i) => (
                        <i key={i} data-done={i < student.cleared} />
                      ))}
                    </div>
                    <span>
                      {student.cleared} of {total}
                      <span className="sr-only"> quests cleared</span>
                    </span>
                  </td>
                  <td className="master-score">
                    {student.score === null ? (
                      'No score'
                    ) : (
                      <>
                        {student.score}%<span> avg.</span>
                      </>
                    )}
                  </td>
                  <td>
                    {needsSupport(student) ? (
                      <span className="master-tag warn">
                        <b aria-hidden="true">!</b> Needs support
                      </span>
                    ) : student.score !== null ? (
                      <span className="master-tag good">
                        <PixelIcon name="check" size={13} />
                        On track
                      </span>
                    ) : (
                      <span className="master-tag">
                        {student.started ? 'In progress' : 'Not started'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

export function RosterPage() {
  return (
    <>
      <h1>Students</h1>
      <ChapterPicker>
        {(chapter) => <StudentRoster chapter={chapter} />}
      </ChapterPicker>
    </>
  )
}
