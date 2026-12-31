import { Avatar } from '../../components/pixel/sprites'
import { useGame } from '../game/useGame'
import { useProfilePicture } from './useProfilePicture'
import { useState, type ReactNode } from 'react'

export function ProfilePicture({
  size = 84,
  fallback,
}: {
  size?: number
  fallback?: ReactNode
}) {
  const { profile } = useGame()
  const { picture } = useProfilePicture()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const url = picture.data?.url
  if (!url || failedUrl === url)
    return fallback ?? <Avatar size={size} eq={profile.eq} />
  return (
    <img
      src={url}
      alt={`${profile.name || 'Your'} profile picture`}
      width={size}
      height={size}
      onError={() => setFailedUrl(url)}
      style={{ objectFit: 'cover', borderRadius: 12, display: 'inline-block' }}
    />
  )
}
