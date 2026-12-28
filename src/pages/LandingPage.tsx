import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ThemeControls } from '../components/ui/ThemeControls'
import { PixelIcon, Avatar } from '../components/pixel/sprites'
import { BattleDemo } from '../features/landing/BattleDemo'
import type { Eq, GlyphName } from '../features/game/content'
import { homeFor } from '../features/game/content'
import { useGame } from '../features/game/useGame'
import { useAuth } from '../features/auth/hooks/useAuth'
import { isSchoolEmail } from '../features/auth/emailPolicy'
import { isSupabaseConfigured } from '../lib/env'

import '@fontsource/pixelify-sans/latin-700.css'
import '@fontsource/nunito-sans/latin-400.css'
import '@fontsource/nunito-sans/latin-800.css'
import './landing.css'

const FEATURES: [GlyphName, string, string][] = [
  [
    'star',
    'Quests and a map',
    'Each chapter is a trail of 10 quests. You always see what is done, what is next, and what is locked.',
  ],
  [
    'heart',
    'Hearts and attempts',
    'Three hearts per quest and a limited number of attempts keep every answer meaningful.',
  ],
  [
    'bolt',
    'Power-Ups',
    'Answer two in a row correctly, then choose one of three Power-Ups to use when you need it.',
  ],
  [
    'check',
    'EXP and levels',
    'Every chapter is worth 100 EXP. Regular quests give 75 and the Boss gives 25.',
  ],
  [
    'shield',
    'Avatar accessories',
    'Level up to unlock caps, goggles and capes. They are cosmetic and never change your score.',
  ],
  [
    'skull',
    'Boss fights',
    'The last quest of each chapter is a Boss, created automatically for you.',
  ],
]

const TRAIL: [string, string][] = [
  ['done', 'Meet the Matter'],
  ['done', 'States of Matter'],
  ['now', 'Physical Properties'],
  ['lock', 'Chemical Properties'],
  ['boss', 'The Matter Master'],
]

const LOOKS: [string, Eq][] = [
  ['Red cap', { hat: 1, gl: 0, cape: 0 }],
  ['Lab goggles', { hat: 1, gl: 1, cape: 0 }],
  ['Gold cape', { hat: 1, gl: 1, cape: 1 }],
]

const RULES = [
  [
    'Prerequisites:',
    'a quest stays locked until the one before it is cleared.',
  ],
  ['Attempts:', 'each quest can only be tried a set number of times.'],
  [
    'Hearts:',
    'three wrong answers end the attempt, so students review before retrying.',
  ],
  ['Boss:', 'unlocks only after all ten regular quests are done.'],
]

const TEACHER_POINTS = [
  'Create quests with five activity types',
  'Set difficulty, attempts, time limits and feedback',
  'Choose an NPC sprite for each quest',
  'The chapter Boss is added for you',
]

const FAQS = [
  [
    'What is Sci-Q?',
    'Sci-Q turns Junior High Science lessons into short quests. Clear each trail to face a chapter Boss.',
  ],
  [
    'Who can use Sci-Q?',
    'Students in Grades 7 to 10 and their teachers at AUP High School Academy can join with an @aup.edu.ph account.',
  ],
  [
    'How do students complete quests?',
    'Enter the enrollment code from your teacher, open an unlocked quest and answer its questions. If you lose all your hearts, review the lesson before your next attempt.',
  ],
  [
    'How does the reward system work?',
    'Earn EXP by clearing quests and defeating bosses. Level up to unlock accessories that change your look without changing your score.',
  ],
  [
    'Can teachers create their own quizzes?',
    'Yes. Quest Masters can create questions, set time limits and attempts, and give feedback. Sci-Q supplements the school LMS.',
  ],
]

const stops = [
  'Features',
  'The trail',
  'Quest types',
  'Rewards',
  'For teachers',
]

function QuestGuide({ teacherAction }: { teacherAction: React.ReactNode }) {
  const [stop, setStop] = useState(0)
  const [feature, setFeature] = useState(0)
  const [look, setLook] = useState(0)
  const [all, setAll] = useState(false)
  return (
    <section id="feat" className="guide">
      <div className="guideTitle">
        <h2>Everything a chapter needs</h2>
        <button onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? 'Show map' : 'View as list'}
        </button>
      </div>
      <div className={all ? 'guideList' : 'questMap'}>
        {!all && (
          <div className="stops">
            {stops.map((label, i) => (
              <button
                key={label}
                aria-pressed={stop === i}
                onClick={() => setStop(i)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {!all && (
          <div
            className="traveler"
            style={{
              left: [26, 46, 51, 22, 40][stop] + '%',
              top: [53, 38, 25, 42, 79][stop] + '%',
            }}
          >
            <Avatar size={62} eq={LOOKS[look][1]} label="Explorer" />
          </div>
        )}
        {stops.map(
          (label, i) =>
            (all || i === stop) && (
              <article key={label}>
                <small>{label}</small>
                {i === 0 && (
                  <>
                    <h3>Everything a chapter needs</h3>
                    <div className="badges">
                      {FEATURES.map(([icon, title], j) => (
                        <button
                          key={title}
                          aria-label={title}
                          title={title}
                          aria-pressed={feature === j}
                          onClick={() => setFeature(j)}
                        >
                          <PixelIcon name={icon} size={22} />
                        </button>
                      ))}
                    </div>
                    {FEATURES.map(
                      ([, title, description], j) =>
                        (all || j === feature) && (
                          <div key={title}>
                            <b>{title}</b>
                            <p>{description}</p>
                          </div>
                        ),
                    )}
                  </>
                )}
                {i === 1 && (
                  <>
                    <h3>See the quest map</h3>
                    {TRAIL.map(([state, name]) => (
                      <p key={name}>
                        <b>
                          {
                            {
                              done: '✓',
                              now: '▶',
                              lock: 'Locked ·',
                              boss: 'Boss ·',
                            }[state]
                          }
                        </b>{' '}
                        {name}
                      </p>
                    ))}
                    {RULES.map(([title, text]) => (
                      <p key={title}>
                        <b>{title}</b> {text}
                      </p>
                    ))}
                  </>
                )}
                {i === 2 && (
                  <>
                    <h3>Five ways to answer</h3>
                    {[
                      'Multiple choice',
                      'True or false',
                      'Short answer',
                      'Image identification',
                      'Drawing activity',
                    ].map((t) => (
                      <p key={t}>✦ {t}</p>
                    ))}
                    <a href="#try">Try a multiple choice battle ↑</a>
                  </>
                )}
                {i === 3 && (
                  <>
                    <h3>Make it yours</h3>
                    <p>
                      Level up to unlock accessories. Choose a look to try it
                      on.
                    </p>
                    <div className="badges">
                      {LOOKS.map(([title, eq], j) => (
                        <button
                          key={title}
                          aria-pressed={look === j}
                          onClick={() => setLook(j)}
                        >
                          <Avatar size={42} eq={eq} label={title} />
                          Lv. {j + 1}
                        </button>
                      ))}
                    </div>
                    <b>{LOOKS[look][0]}</b>
                  </>
                )}
                {i === 4 && (
                  <>
                    <h3>For Quest Masters</h3>
                    {TEACHER_POINTS.map((t) => (
                      <p key={t}>✓ {t}</p>
                    ))}
                    {teacherAction}
                  </>
                )}
              </article>
            ),
        )}
      </div>
    </section>
  )
}

export function LandingPage() {
  const { fx, profile, logout } = useGame()
  const { session, loading } = useAuth()
  const configured = isSupabaseConfigured()
  const authPending = configured && loading
  const authenticated = configured
    ? Boolean(session)
    : Boolean(profile.role) && isSchoolEmail(profile.email)
  const dashboardPath = homeFor(profile.role)
  const dashboardLink = (
    <Link className="btn pri" to={dashboardPath}>
      Go to dashboard
    </Link>
  )

  const teacherAction = authenticated
    ? dashboardLink
    : !authPending && (
        <Link className="btn" to="/login?role=master&mode=signup">
          Create teacher account
        </Link>
      )
  return (
    <main className="questLanding" id="main">
      <section className="questSky">
        <header>
          <nav aria-label="Page sections">
            {[
              ['why', 'Why Sci-Q'],
              ['feat', 'Features'],
              ['tea', 'For Teachers'],
              ['faq', 'FAQ'],
            ].map(([id, name]) => (
              <a key={id} href={'#' + id} onClick={() => fx('tap')}>
                {name}
              </a>
            ))}
          </nav>
          <div>
            <ThemeControls />
          </div>
        </header>
        <img className="crest" src="/landing/crest.svg" alt="Sci-Q" />
        <h1>Turn Science into an Adventure.</h1>
        <p>
          Sci-Q turns Junior High Science lessons into a trail of quests. Answer
          questions, protect your hearts, unlock the next quest, and beat the
          Boss at the end of every chapter.
        </p>
        <div className="questActions">
          {authenticated ? (
            <>
              {dashboardLink}
              <button className="btn" onClick={() => void logout()}>
                Log out
              </button>
            </>
          ) : (
            !authPending && (
              <>
                <Link className="btn" to="/login?role=student&mode=signup">
                  Start your Quest
                </Link>
                <Link className="btn" to="/login">
                  Log In
                </Link>
              </>
            )
          )}
        </div>
        <strong>Made for Grades 7 to 10 at AUP High School Academy.</strong>
      </section>
      <section id="try" aria-label="Practice battle">
        <BattleDemo
          dashboardPath={authenticated ? dashboardPath : undefined}
          authPending={authPending}
        />
      </section>
      <section id="why">
        <h2>Why Sci-Q exists</h2>
        <p>
          In PISA 2022, Filipino students scored 356 in science, compared with
          the OECD average of 485.
        </p>
        <div className="notes">
          {[
            [
              'The challenge',
              'When everyone moves at the same pace, a student can miss a key concept and still move on.',
            ],
            [
              'The quest',
              'Students practice one topic at a time. A cleared quest opens the next part of the trail.',
            ],
            [
              'The classroom',
              'Teachers track progress and can give a remedial quest when a student needs another try.',
            ],
          ].map(([title, text]) => (
            <article key={title}>
              <h3>{title}</h3>
              {text}
            </article>
          ))}
        </div>
      </section>
      <QuestGuide teacherAction={teacherAction} />
      <section id="tea">
        <h2>For Teachers</h2>
        <p>
          Build a chapter, share an enrollment code and follow your students’
          progress.
        </p>
        {teacherAction}
      </section>
      <section id="faq">
        <small>Adventure manual · FAQ</small>
        <h2>Frequently asked questions</h2>
        {FAQS.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <footer>
        <a href="#main">
          <img
            className="crest"
            src="/landing/crest.svg"
            alt="Sci-Q — back to top"
          />
        </a>
        <p>
          A Junior High Science adventure for AUP High School Academy in Silang,
          Cavite.
        </p>
        <small>© 2026 Sci-Q · AUP High School Academy Science Department</small>
      </footer>
    </main>
  )
}
