import { Avatar, PixelIcon } from '../../components/pixel/sprites'
import type { GlyphName } from '../../features/game/content'

function Ring({ tone, icon }: { tone?: string; icon: GlyphName }) {
  return (
    <span className={tone ? `ring ${tone}` : 'ring'}>
      <PixelIcon name={icon} size={18} />
    </span>
  )
}

export function AdventureLog() {
  return (
    <div className="herowin">
      <span className="fchip f1">+7.5 EXP</span>
      <span className="fchip b f2">LEVEL UP!</span>
      <div className="gp blue">
        <div className="gp-in">
          <div className="win-bar">
            <i className="wd r" />
            <i className="wd y" />
            <i className="wd g" />
            <span className="win-t">SCI-Q · ADVENTURE LOG</span>
          </div>
          <div className="win-body">
            <div>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <Avatar size={44} eq={{ hat: 1, gl: 0, cape: 0 }} label="Aria Vale" />
                <div className="grow">
                  <b>Aria Vale</b>
                  <div className="muted" style={{ fontSize: '.8rem' }}>
                    Grade 7 · Level 3
                  </div>
                </div>
                <span className="chip g">
                  <PixelIcon name="star" size={10} /> LV 3
                </span>
              </div>
              <div>
                <div className="bar" style={{ height: 18 }}>
                  <i style={{ width: '38%' }} />
                </div>
                <div className="muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', marginTop: '.2rem' }}>
                  <span>47.5 EXP</span>
                  <span>12.5 EXP to Lv 4</span>
                </div>
              </div>
              <div className="row">
                <span className="chip g">
                  <PixelIcon name="heart" size={10} /> 3 hearts
                </span>
                <span className="chip bl">
                  <PixelIcon name="podium" size={10} /> Chapter 1
                </span>
              </div>
              <div className="wq">
                <PixelIcon name="flask" size={16} /> Quest 4
                <div className="bar b" style={{ flex: 1, height: 12 }}>
                  <i style={{ width: '30%' }} />
                </div>
              </div>
            </div>
            <div>
              <div className="wq">
                <PixelIcon name="check" size={16} /> Clear Quest 4<span className="chip g">+7.5</span>
              </div>
              <div className="wq">
                <PixelIcon name="skull" size={16} /> Defeat the Boss<span className="chip g">+25</span>
              </div>
              <div className="row">
                <Ring tone="b" icon="star" />
                <Ring icon="bolt" />
                <Ring tone="p" icon="shield" />
                <Ring tone="gr" icon="heart" />
              </div>
              <div className="muted" style={{ fontSize: '.8rem' }}>
                Badges you unlock along the way.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
