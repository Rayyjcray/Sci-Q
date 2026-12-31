import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { CharacterIdleSprite } from '../../features/game/characters/CharacterIdleSprite'
import type { Character } from '../../features/game/characters/character'
import { accessoryArt } from '../../features/landing/art/accessories'
import { ACCESSORIES, QUEST_TITLES } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { DashboardIcon } from './DashboardIcon'

const scenes = [
  ['matter', /matter|chemic|mixture|atom|element|density/i],
  ['motion', /motion|force|speed|gravity|mechanic/i],
  ['ecosystems', /ecosystem|life|plant|animal|cell|biolog/i],
  ['earth', /earth|volcan|climate|weather|rock|geolog/i],
  ['waves', /light|sound|wave|space|astronom/i],
] as const

// Teachers can name chapters freely. Give other subjects a scene by position.
function sceneFor(title: string, index: number) {
  return (scenes.find(([, topic]) => topic.test(title)) ??
    scenes[index % scenes.length])[0]
}

function CurrentQuest() {
  const { profile, dashboard, play, busy, openQuest } = useGame()
  const total = dashboard ? dashboard.quests.length : QUEST_TITLES.length
  const done = profile.done
  const next = dashboard
    ? dashboard.quests.findIndex(
        (q) => q.status === 'now' && q.supported && q.attempts < q.maxAttempts,
      )
    : done
  const nextTitle = dashboard
    ? dashboard.quests[next]?.title
    : QUEST_TITLES[next]
  const resume = play && !play.end
  const cleared = total > 0 && done === total
  const segments = Math.min(total, 12)
  let objective = 'No published quests yet.'
  if (resume) objective = play.title ?? QUEST_TITLES[play.n - 1]
  else if (nextTitle) objective = 'Next · ' + nextTitle
  else if (cleared) objective = 'Chapter cleared!'
  else if (total) objective = 'Check the quest map for details.'
  return (
    <>
      <div className="lobby-progress">
        {total > 0 && (
          <span aria-hidden="true">
            {Array.from({ length: segments }, (_, i) => (
              <i
                key={i}
                data-cleared={i < Math.floor((done * segments) / total)}
              />
            ))}
          </span>
        )}
        {done} of {total} quests
      </div>
      <p className="lobby-next" title={objective}>
        {objective}
      </p>
      {resume ? (
        <Link className="lobby-button" to="/play">
          <DashboardIcon name="play" />
          Resume quest
        </Link>
      ) : nextTitle ? (
        <button
          className="lobby-button"
          disabled={busy}
          onClick={() => openQuest(next + 1)}
        >
          <DashboardIcon name="play" />
          {done ? 'Continue' : 'Play'}
        </button>
      ) : (
        <Link className="lobby-button" to="/quests">
          {cleared ? 'Review quests' : 'View quests'}
        </Link>
      )}
    </>
  )
}

function Explorer({ character }: { character: Character }) {
  const { profile } = useGame()
  return (
    <span className="lobby-sprite">
      <CharacterIdleSprite
        character={character}
        className="lobby-character"
        label={`${character.label} character`}
      />
      {ACCESSORIES.map(({ key }) =>
        profile.eq[key] ? (
          <img
            key={key}
            data-item={key}
            className="lobby-overlay"
            alt=""
            src={accessoryArt[key]}
          />
        ) : null,
      )}
    </span>
  )
}

const demoChapter = { id: 'demo', title: 'Matter' }

type Props = { showChapters: () => void; character: Character }
export function ChapterCarousel({ showChapters, character }: Props) {
  const { dashboard, busy, selectChapter } = useGame()
  const chapters = dashboard ? dashboard.chapters : [demoChapter]
  const count = chapters.length
  const active = Math.max(
    0,
    chapters.findIndex((item) => item.id === dashboard?.chapterId),
  )
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const swiped = useRef(false)

  function choose(index: number) {
    if (busy || count < 2) return
    const target = (index + count) % count
    if (target === active) return
    // The game provider reports errors and keeps the old chapter until the RPC succeeds.
    void selectChapter(chapters[target].id).catch(() => {})
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        count < 2 ||
        document.querySelector('dialog[open], [role="dialog"]')
      )
        return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      choose(active + (event.key === 'ArrowLeft' ? -1 : 1))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  function finishSwipe(event: PointerEvent) {
    const start = drag.current
    drag.current = null
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.25) return
    swiped.current = true
    choose(active + (dx > 0 ? -1 : 1))
  }

  const firstDot = Math.max(0, Math.min(active - 2, count - 5))
  return (
    <>
      <section
        className="lobby-rail"
        aria-label="Science chapters"
        aria-roledescription="carousel"
        onPointerDown={(e) => {
          swiped.current = false
          if (count > 1 && e.isPrimary && e.button === 0) {
            drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
          }
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onPointerUp={finishSwipe}
        onClickCapture={(event) => {
          if (event.detail && swiped.current) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
      >
        <div className="lobby-cards">
          {count === 0 && (
            <article className="lobby-card" data-pos="0">
              <div className="lobby-scene" data-scene="matter">
                <Explorer character={character} />
              </div>
              <div className="lobby-details">
                <span className="lobby-number">Chapter access</span>
                <h2>Start your journey</h2>
                <p>Use your Quest Master’s enrollment code.</p>
                <button className="lobby-button" onClick={showChapters}>
                  Join chapter
                </button>
              </div>
            </article>
          )}
          {chapters.map((item, index) => {
            let offset = index - active
            if (offset > count / 2) offset -= count
            if (offset < -count / 2) offset += count
            if (Math.abs(offset) > 2) return null
            const current = offset === 0
            return (
              <article
                key={item.id}
                className="lobby-card"
                data-pos={offset}
                style={{ '--direction': Math.sign(offset) } as CSSProperties}
                inert={Math.abs(offset) > 1}
              >
                <div
                  className="lobby-scene"
                  data-scene={sceneFor(item.title, index)}
                >
                  {current && <Explorer character={character} />}
                </div>
                <div className="lobby-details">
                  <span className="lobby-number">
                    Chapter {String(index + 1).padStart(2, '0')}
                  </span>
                  <h2 title={item.title} data-long={item.title.length > 18}>
                    {item.title}
                  </h2>
                  {current ? (
                    <CurrentQuest />
                  ) : (
                    <button
                      className="lobby-select"
                      aria-label={'Select ' + item.title}
                      onClick={() => choose(index)}
                      disabled={busy}
                    >
                      Select chapter
                    </button>
                  )}
                </div>
              </article>
            )
          })}
          {/* Keep the illustrated side cards useful for a small roster without inventing chapter locks. */}
          {count > 0 && count < 3 && (
            <button
              className="lobby-card lobby-shortcut"
              data-pos={count === 2 && active === 1 ? 1 : -1}
              onClick={showChapters}
            >
              <span className="lobby-scene" data-scene="waves">
                <DashboardIcon name={dashboard ? 'lock' : 'hero'} />
              </span>
              <span className="lobby-details">
                <span className="lobby-number">
                  {dashboard ? 'Enrollment' : 'Demo'}
                </span>
                <strong>{dashboard ? 'Join a chapter' : 'My chapters'}</strong>
                <span>
                  {dashboard ? 'Enter a chapter code' : 'About this demo'}
                </span>
              </span>
            </button>
          )}
          {count === 1 && (
            <Link
              to="/quests"
              className="lobby-card lobby-shortcut"
              data-pos="1"
            >
              <span className="lobby-scene" data-scene="motion">
                <DashboardIcon name="journey" />
              </span>
              <span className="lobby-details">
                <span className="lobby-number">Adventure</span>
                <strong>Quest map</strong>
                <span>Explore your quests</span>
              </span>
            </Link>
          )}
        </div>
        {count > 1 && (
          <>
            <button
              className="lobby-arrow prev"
              aria-label="Previous chapter"
              onClick={() => choose(active - 1)}
              disabled={busy}
            >
              <DashboardIcon name="arrow" />
            </button>
            <button
              className="lobby-arrow next"
              aria-label="Next chapter"
              onClick={() => choose(active + 1)}
              disabled={busy}
            >
              <DashboardIcon name="arrow" />
            </button>
          </>
        )}
      </section>
      <div className="lobby-pages">
        {count > 1 &&
          chapters
            .slice(firstDot, firstDot + 5)
            .map((item, i) => (
              <button
                className="lobby-dot"
                key={item.id}
                aria-label={`Chapter ${firstDot + i + 1}, ${item.title}`}
                aria-current={firstDot + i === active}
                onClick={() => choose(firstDot + i)}
                disabled={busy}
              />
            ))}
        {dashboard && count > 0 && (
          <button
            className="lobby-join"
            onClick={showChapters}
            aria-label="Join chapter"
            title="Join chapter"
          >
            <span>+{count === 1 && ' Join chapter'}</span>
          </button>
        )}
        <span className="sr-only" aria-live="polite">
          {chapters[active]?.title}
        </span>
      </div>
    </>
  )
}
