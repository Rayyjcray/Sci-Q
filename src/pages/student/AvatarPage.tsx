import { ACCESSORIES, levelOf } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { Avatar, PixelIcon } from '../../components/pixel/sprites'
import { ProfilePictureSettings } from '../../features/profile/ProfilePictureSettings'

export function AvatarPage() {
  const { profile, toggleEquip, dashboard, busy } = useGame()
  const level = levelOf(profile.exp)
  const items =
    dashboard?.inventory ??
    ACCESSORIES.map((item) => ({
      ...item,
      owned: level >= item.level,
      equipped: Boolean(profile.eq[item.key]),
    }))
  return (
    <div className="gap">
      <ProfilePictureSettings />
      <div className="grid2">
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="pop">
            <Avatar size={150} eq={profile.eq} />
          </div>
          <h2 style={{ marginTop: '.6rem' }}>{profile.name}</h2>
          <div className="muted">Level {level}</div>
        </div>
        <div className="card">
          <h2>Avatar inventory</h2>
          <p className="muted" style={{ marginBottom: '.8rem' }}>
            Reach new levels to unlock more. They are cosmetic only and never
            change your score.
          </p>
          {items.map((item) => {
            const unlocked = item.owned
            const equipped = item.equipped
            return (
              <div className="lb" key={item.key}>
                <span className="grow">
                  <b>{item.name}</b>
                  <div className="muted" style={{ fontSize: '.8rem' }}>
                    {unlocked ? 'Unlocked' : `Unlocks at Level ${item.level}`}
                  </div>
                </span>
                {unlocked ? (
                  <button
                    className={equipped ? 'btn sm gold' : 'btn sm'}
                    type="button"
                    disabled={busy}
                    aria-pressed={equipped}
                    onClick={() => toggleEquip(item.key)}
                  >
                    {equipped ? 'Equipped' : 'Equip'}
                  </button>
                ) : (
                  <span className="chip">
                    <PixelIcon name="lock" size={12} /> Locked
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
