import { ProfilePicture } from '../../features/profile/ProfilePicture'
import hat from '../admin/art/hat.svg'

export function MasterPortrait() {
  return (
    <span className="lobby-portrait">
      <ProfilePicture
        size={82}
        fallback={<img className="master-hat" src={hat} alt="" />}
      />
    </span>
  )
}
