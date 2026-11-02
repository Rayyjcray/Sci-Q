import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/hooks/useAuth'

const BUCKET = 'profile-pictures'

export function useProfilePicture() {
  const { session } = useAuth()
  const userId = session?.user.id
  const queryClient = useQueryClient()
  const key = ['profile-picture', userId]
  const picture = useQuery({
    queryKey: key,
    enabled: Boolean(userId && supabase),
    staleTime: 20 * 60 * 1000,
    refetchInterval: 20 * 60 * 1000,
    retry: 1,
    queryFn: async () => {
      const client = supabase!
      const { data, error } = await client
        .from('profiles')
        .select('avatar_url')
        .eq('id', userId!)
        .single()
      if (error)
        throw new Error('Unable to load your profile picture. Please retry.')
      const path = data.avatar_url as string | null
      if (!path) return { path: null, url: null }
      // Retain existing externally hosted pictures, when present.
      if (path.startsWith('https://')) return { path, url: path }
      const signed = await client.storage
        .from(BUCKET)
        .createSignedUrl(path, 3600)
      if (signed.error)
        throw new Error('Unable to load your profile picture. Please retry.')
      return { path, url: signed.data.signedUrl }
    },
  })

  const change = useMutation({
    mutationFn: async (blob: Blob | null) => {
      if (!supabase || !userId)
        throw new Error('Sign in to save your profile picture.')
      if (blob && (blob.type !== 'image/png' || blob.size > 1048576)) {
        throw new Error('Choose a cropped PNG smaller than 1 MB.')
      }
      const client = supabase
      const { data: current, error: readError } = await client
        .from('profiles')
        .select('avatar_url')
        .eq('id', userId)
        .single()
      if (readError)
        throw new Error(
          'Your profile is unavailable. Please retry after signing in.',
        )
      const path = blob ? `${userId}/${crypto.randomUUID()}.png` : null
      if (blob && path) {
        const upload = await client.storage
          .from(BUCKET)
          .upload(path, blob, { contentType: 'image/png', upsert: false })
        if (upload.error)
          throw new Error(
            'Upload failed. Check your connection and the profile-picture database setup.',
          )
      }
      const updated = await client
        .from('profiles')
        .update({ avatar_url: path })
        .eq('id', userId)
        .select('id')
        .single()
      if (updated.error) {
        if (path) await client.storage.from(BUCKET).remove([path])
        throw new Error('Unable to save your picture. Please try again.')
      }
      // The profile update succeeds before removing the previous managed image.
      if (
        typeof current.avatar_url === 'string' &&
        current.avatar_url.startsWith(`${userId}/`)
      ) {
        await client.storage
          .from(BUCKET)
          .remove([current.avatar_url])
          .catch(() => {})
      }
      await queryClient.invalidateQueries({
        queryKey: ['profile-picture', userId],
      })
    },
  })

  return { picture, change, canEdit: Boolean(userId && supabase) }
}
