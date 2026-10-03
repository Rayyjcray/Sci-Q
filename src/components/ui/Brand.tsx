import { Link } from 'react-router-dom'
import { PixelIcon } from '../pixel/sprites'

export function Brand({ icon = 24 }: { icon?: number }) {
  return (
    <Link className="brand" to="/">
      <PixelIcon name="flask" size={icon} />
      Sci-Q
    </Link>
  )
}
