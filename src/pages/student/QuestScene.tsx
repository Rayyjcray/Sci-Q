import { Hearts, PixelIcon } from '../../components/pixel/sprites'
import { POWERS } from '../../features/game/content'
import type { PlayState } from '../../features/game/types'
import { useGame } from '../../features/game/useGame'
import { ChapterScene } from './ChapterScene'
import { useHero } from './useHero'

function QuestionTrail({ current, total }: { current: number; total: number }) {
  // Keep the active question in view even on long, teacher-authored quests.
  const start = Math.max(0, Math.min(current - 4, total - 8))
  return (
    <div className="quest-trail" aria-hidden="true">
      {Array.from({ length: Math.min(total, 8) }, (_, i) => {
        const index = start + i
        return (
          <span
            className="lobby-step"
            key={index}
            data-status={
              index < current ? 'done' : index === current ? 'now' : 'lock'
            }
          >
            {index < current ? <PixelIcon name="check" size={14} /> : index + 1}
          </span>
        )
      })}
    </div>
  )
}

export function QuestScene({
  play,
  boss,
  canHint,
}: {
  play: PlayState
  boss: boolean
  canHint: boolean
}) {
  const { dashboard, busy, usePower } = useGame()
  const { character } = useHero()
  const chapterIndex = Math.max(
    0,
    dashboard?.chapters.findIndex((c) => c.id === dashboard.chapterId) ?? 0,
  )
  const maxHearts = play.maxHearts ?? 3
  return (
    <div className="quest-journey">
      <div className="quest-art">
        <ChapterScene
          title={dashboard?.chapters[chapterIndex]?.title ?? 'Matter'}
          index={chapterIndex}
          character={character}
          boss={boss}
          npc={play.npc}
        />
        <div className="quest-hud">
          <div className="quest-health">
            <Hearts filled={play.h} maximum={maxHearts} shake={play.hit} />
            {play.sh && (
              <span>
                <PixelIcon name="shield" size={14} />
                Shield on
              </span>
            )}
          </div>
          {play.pu ? (
            <button
              type="button"
              className="quest-power"
              disabled={
                play.ans !== null ||
                busy ||
                (play.pu === 'hint' && !canHint) ||
                (play.pu === 'heal' && play.h >= maxHearts)
              }
              onClick={usePower}
              title={POWERS[play.pu][1]}
            >
              <PixelIcon name="bolt" /> Use {POWERS[play.pu][0]}
            </button>
          ) : (
            <span
              className="quest-streak"
              role="img"
              aria-label={`${play.pick ? 2 : play.st} of 2 correct in a row`}
              title="Answer two in a row correctly to earn a Power-Up"
            >
              <PixelIcon name="bolt" /> Power-Up
              {[1, 2].map((n) => (
                <i key={n} data-lit={play.pick || play.st >= n} />
              ))}
            </span>
          )}
        </div>
      </div>
      <QuestionTrail current={play.i} total={play.qs.length} />
    </div>
  )
}
