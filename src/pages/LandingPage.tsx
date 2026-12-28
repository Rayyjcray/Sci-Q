import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PixelIcon, Avatar } from '../components/pixel/sprites'
import explorer from '../features/game/characters/boy-idle.png'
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

const questionTypes = [
  [
    'Multiple choice',
    'Which state of matter fills its container?',
    'A gas spreads to fill the available space.',
  ],
  [
    'True or false',
    'Ice and liquid water are made of the same molecules.',
    'True. Changing state does not change the identity of the molecules.',
  ],
  [
    'Short answer',
    'What is the change from a liquid to a gas called?',
    'Vaporization. Evaporation and boiling are two examples.',
  ],
  [
    'Image identification',
    'Identify a change of state in a photo of droplets on a cold glass.',
    'Condensation. Water vapor in the air turns into liquid droplets.',
  ],
  [
    'Drawing activity',
    'Draw the particles in a solid, a liquid and a gas.',
    'Show ordered, tightly packed particles in a solid, close but mobile particles in a liquid, and widely spaced particles in a gas.',
  ],
]

function QuestionExamples() {
  const [selected, setSelected] = useState(0)
  const [type, question, answer] = questionTypes[selected]
  return (
    <>
      <h3>Five ways to answer</h3>
      <p>Explore sample questions about states of matter.</p>
      <div className="badges">
        {questionTypes.map(([label], index) => (
          <button
            key={label}
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="featureNote">
        <b>{type}</b>
        <p>{question}</p>
        <details key={type}>
          <summary>Show sample answer</summary>
          <p>{answer}</p>
        </details>
      </div>
      <a href="#try">Try a multiple choice battle ↑</a>
    </>
  )
}

function QuestGuide({
  teacherAction,
  stop,
  setStop,
  all,
  setAll,
}: {
  teacherAction: React.ReactNode
  all: boolean
  setAll: (show: boolean) => void
  stop: number
  setStop: (i: number) => void
}) {
  const [feature, setFeature] = useState(0)
  const [look, setLook] = useState(0)
  return (
    <>
      <div className="guideTitle">
        <div>
          <p>
            Six systems work together so progress feels like play and reflects
            real understanding.
          </p>
        </div>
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
              left: [23, 34, 20, 45, 34][stop] + '%',
              top: [84, 50, 38, 44, 28][stop] + '%',
            }}
          >
            {stop === 3 ? (
              <Avatar size={60} eq={LOOKS[look][1]} label="Explorer" />
            ) : (
              <img src={explorer} alt="Explorer" width="82" height="82" />
            )}
          </div>
        )}
        {stops.map(
          (label, i) =>
            (all || i === stop) && (
              <article key={label} id={i === 4 ? 'tea' : undefined}>
                <small>{label}</small>
                {i === 0 && (
                  <>
                    <h3>Everything a chapter needs</h3>
                    {!all && (
                      <>
                        {' '}
                        <p>Choose a symbol to explore the chapter.</p>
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
                      </>
                    )}{' '}
                    {FEATURES.map(
                      ([, title, description], j) =>
                        (all || j === feature) && (
                          <div key={title} className="featureNote">
                            <b>{title}</b>
                            <p>{description}</p>
                            {j === 0 && (
                              <div className="trailDots" aria-hidden="true">
                                {Array.from({ length: 11 }, (_, n) => (
                                  <span key={n}>{n === 10 ? '◆' : n + 1}</span>
                                ))}
                              </div>
                            )}
                          </div>
                        ),
                    )}
                  </>
                )}
                {i === 1 && (
                  <>
                    <h3>See the quest map</h3>
                    {TRAIL.map(([state, name]) => (
                      <p className={'questStep ' + state} key={name}>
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
                {i === 2 && <QuestionExamples />}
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
                    <div className="featureNote">
                      <b>{LOOKS[look][0]}</b>
                      <p>Unlocked at level {look + 1}</p>
                      <Avatar
                        size={92}
                        eq={LOOKS[look][1]}
                        label="Selected look"
                      />
                    </div>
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
    </>
  )
}

export function LandingPage() {
  const { fx, profile, logout, toggleMute, theme, toggleTheme, busy } =
    useGame()
  const [stop, setStop] = useState(0)
  const [all, setAll] = useState(false)
  const [whyOpen, setWhyOpen] = useState(true)
  const [guideOpen, setGuideOpen] = useState(true)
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
              <a
                key={id}
                href={'#' + (id === 'tea' ? 'feat' : id)}
                onClick={() => {
                  fx('tap')
                  if (id === 'why') setWhyOpen(true)
                  if (id === 'tea' || id === 'feat') {
                    setGuideOpen(true)
                    setAll(false)
                    setStop(id === 'tea' ? 4 : 0)
                  }
                }}
              >
                {name}
              </a>
            ))}
          </nav>
          <div>
            <button
              aria-label="Sound effects"
              title={profile.mute ? 'Enable sound' : 'Mute sound'}
              aria-pressed={!profile.mute}
              onClick={toggleMute}
              disabled={busy}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 9h4l5-5v16l-5-5H3z" />
                <path
                  d={
                    profile.mute
                      ? 'M16 10l5 5m0-5-5 5'
                      : 'M16 8q4 4 0 8m3-11q7 7 0 14'
                  }
                />
              </svg>
            </button>
            <button
              aria-label="Switch light or dark theme"
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              onClick={toggleTheme}
              disabled={busy}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {theme === 'dark' ? (
                  <path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z" />
                ) : (
                  <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </header>
        <img
          className="crest"
          width="820"
          height="547"
          src="/landing/crest.webp"
          alt="Sci-Q"
        />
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
        <h2>
          <button aria-expanded={whyOpen} onClick={() => setWhyOpen(!whyOpen)}>
            Why Sci-Q exists
          </button>
        </h2>
        {whyOpen && (
          <>
            <p>
              Filipino students’ science scores are improving, but the gap to
              the international average is still wide.
            </p>
            <div className="notes">
              {[
                ['356 → 373', 'Philippine science score in PISA, 2022 to 2025'],
                ['109', 'points below the OECD average of 482'],
                [
                  '32%',
                  'of students reached the PISA baseline in science (OECD average 74%)',
                ],
              ].map(([title, text]) => (
                <article className="paper" key={title}>
                  <h3>{title}</h3>
                  {text}
                </article>
              ))}
            </div>
            <div className="whyCopy">
              <div>
                <h3>The problem</h3>
                <p>
                  When everyone moves at the same pace, a student can miss a key
                  concept and still move on.
                </p>
              </div>
              <div>
                <h3>What Sci-Q does</h3>
                <p>
                  Each quest checks what you understand. Master a topic to
                  unlock the next part of the trail.
                </p>
              </div>
            </div>
          </>
        )}
      </section>
      <section className="guide" id="feat">
        <h2>
          <button
            aria-expanded={guideOpen}
            onClick={() => setGuideOpen(!guideOpen)}
          >
            Everything a chapter needs
          </button>
        </h2>
        {guideOpen && (
          <QuestGuide
            teacherAction={teacherAction}
            stop={stop}
            setStop={setStop}
            all={all}
            setAll={setAll}
          />
        )}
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
            src="/landing/crest.webp"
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
