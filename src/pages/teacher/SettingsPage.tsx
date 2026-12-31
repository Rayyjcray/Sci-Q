import { AppVersion } from '../../components/ui/AppVersion'
import { useGame } from '../../features/game/useGame'
import { ProfilePanel } from '../student/ProfilePanel'
import { MasterPortrait } from './MasterPortrait'

export function SettingsPage() {
  const { profile } = useGame()
  return (
    <>
      <h1>Settings</h1>
      <section
        className="lobby-panel master-settings"
        aria-label="School account"
      >
        <ProfilePanel
          portrait={<MasterPortrait />}
          badge={
            profile.role === 'super_admin' ? 'Super Admin' : 'Quest Master'
          }
        />
        <AppVersion placement="dashboard" />
      </section>
    </>
  )
}
