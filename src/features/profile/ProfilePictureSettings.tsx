import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { ProfilePicture } from './ProfilePicture'
import { useProfilePicture } from './useProfilePicture'
import { cropRect, drawCrop, exportCrop } from './cropImage'
import type { Crop } from './cropImage'
import './ProfilePictureSettings.css'

function CropEditor({
  image,
  busy,
  onSave,
  onClose,
}: {
  image: ImageBitmap
  busy: boolean
  onSave: (crop: Crop) => Promise<void>
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null)
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 50, y: 50 })
  const [error, setError] = useState('')
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  useEffect(() => {
    if (canvas.current) drawCrop(canvas.current, image, crop)
  }, [crop, image])

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current || busy) return
    const start = drag.current
    const rect = cropRect(image.width, image.height, start.crop)
    const scale = rect.size / event.currentTarget.getBoundingClientRect().width
    setCrop({
      ...start.crop,
      x:
        image.width === rect.size
          ? 50
          : Math.max(
              0,
              Math.min(
                100,
                start.crop.x -
                  (((event.clientX - start.x) * scale) /
                    (image.width - rect.size)) *
                    100,
              ),
            ),
      y:
        image.height === rect.size
          ? 50
          : Math.max(
              0,
              Math.min(
                100,
                start.crop.y -
                  (((event.clientY - start.y) * scale) /
                    (image.height - rect.size)) *
                    100,
              ),
            ),
    })
  }
  return (
    <dialog
      ref={dialog}
      className="picture-crop-dialog"
      aria-labelledby="crop-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form
        className="gap"
        onSubmit={(event) => {
          event.preventDefault()
          setError('')
          void onSave(crop).catch((reason: unknown) =>
            setError(
              reason instanceof Error
                ? reason.message
                : 'Unable to save picture.',
            ),
          )
        }}
      >
        <h2 id="crop-title">Crop profile picture</h2>
        <p className="muted">
          Drag to reposition, or use the sliders. Your saved picture will be
          square.
        </p>
        <canvas
          ref={canvas}
          width={256}
          height={256}
          className="picture-crop-preview"
          aria-label="Profile picture crop preview"
          onPointerDown={(event) => {
            if (busy) return
            drag.current = { x: event.clientX, y: event.clientY, crop }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={move}
          onPointerUp={() => {
            drag.current = null
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
        />
        <fieldset disabled={busy} className="gap">
          <label>
            Zoom ({crop.zoom.toFixed(1)}×)
            <input
              aria-label="Crop zoom"
              type="range"
              min="1"
              max="4"
              step="0.05"
              value={crop.zoom}
              onChange={(event) =>
                setCrop({ ...crop, zoom: +event.target.value })
              }
            />
          </label>
          <label>
            Horizontal position
            <input
              aria-label="Horizontal crop position"
              type="range"
              min="0"
              max="100"
              value={crop.x}
              onChange={(event) => setCrop({ ...crop, x: +event.target.value })}
            />
          </label>
          <label>
            Vertical position
            <input
              aria-label="Vertical crop position"
              type="range"
              min="0"
              max="100"
              value={crop.y}
              onChange={(event) => setCrop({ ...crop, y: +event.target.value })}
            />
          </label>
          <button
            className="btn sm"
            type="button"
            onClick={() => setCrop({ zoom: 1, x: 50, y: 50 })}
          >
            Reset crop
          </button>
        </fieldset>
        {error && (
          <p role="alert" className="fb bad">
            {error}
          </p>
        )}
        <div className="picture-actions">
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="btn pri" disabled={busy}>
            {busy ? 'Saving…' : 'Save picture'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export function ProfilePictureSettings({ preview }: { preview?: ReactNode }) {
  const { picture, change, canEdit } = useProfilePicture()
  const input = useRef<HTMLInputElement>(null)
  const currentImage = useRef<ImageBitmap | null>(null)
  const generation = useRef(0)
  const [image, setImage] = useState<ImageBitmap | null>(null)
  const [decoding, setDecoding] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(
    () => () => {
      generation.current++
      currentImage.current?.close()
    },
    [],
  )
  function close() {
    currentImage.current?.close()
    currentImage.current = null
    setImage(null)
  }
  async function choose(file?: File) {
    if (!file) return
    setError('')
    setMessage('')
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError('Choose a PNG, JPEG, or WebP image smaller than 10 MB.')
      return
    }
    const request = ++generation.current
    setDecoding(true)
    try {
      const decoded = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      })
      if (request !== generation.current) {
        decoded.close()
        return
      }
      if (decoded.width * decoded.height > 32_000_000) {
        decoded.close()
        throw new Error('Choose an image smaller than 32 megapixels.')
      }
      currentImage.current = decoded
      setImage(decoded)
    } catch (reason) {
      if (request === generation.current)
        setError(
          reason instanceof Error
            ? reason.message
            : 'This image could not be opened.',
        )
    } finally {
      if (request === generation.current) setDecoding(false)
    }
  }
  const busy = change.isPending || decoding
  return (
    <section
      className={preview ? 'picture-settings' : 'card gap'}
      aria-label="Profile picture"
    >
      {!preview && (
        <>
          <h2>Profile picture</h2>
          <p className="muted">
            Choose and crop a photo for your profile. Your game character and
            accessories stay separate.
          </p>
        </>
      )}
      <div className="picture-settings-row">
        {preview ?? <ProfilePicture size={96} />}
        <div className="gap">
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(event) => {
              void choose(event.target.files?.[0])
              event.target.value = ''
            }}
          />
          <div className="picture-actions">
            <button
              className="btn pri"
              type="button"
              disabled={!canEdit || busy || picture.isLoading}
              onClick={() => input.current?.click()}
            >
              {decoding
                ? 'Opening…'
                : picture.data?.path
                  ? 'Replace picture'
                  : 'Upload picture'}
            </button>
            {picture.data?.url && (
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError('')
                  setMessage('')
                  setDecoding(true)
                  const url = picture.data!.url!
                  void (async () => {
                    try {
                      const response = await fetch(url)
                      if (!response.ok)
                        throw new Error(
                          'Unable to open this picture. Try uploading the original image.',
                        )
                      const blob = await response.blob()
                      await choose(
                        new File([blob], 'profile.png', { type: blob.type }),
                      )
                    } catch {
                      setError(
                        'Unable to open this picture. Try uploading the original image.',
                      )
                    } finally {
                      setDecoding(false)
                    }
                  })()
                }}
              >
                Adjust crop
              </button>
            )}
            {picture.data?.path && (
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError('')
                  setMessage('')
                  void change
                    .mutateAsync(null)
                    .then(() => setMessage('Profile picture removed.'))
                    .catch((reason: unknown) =>
                      setError(
                        reason instanceof Error
                          ? reason.message
                          : 'Unable to remove picture.',
                      ),
                    )
                }}
              >
                Remove picture
              </button>
            )}
          </div>
          <p className="muted">
            PNG, JPEG or WebP · Up to 10 MB
            {!preview && ' · Saved as a 256 × 256 square'}
          </p>
        </div>
      </div>
      {!canEdit && <p className="muted">Sign in to save a profile picture.</p>}
      {picture.error && (
        <div role="alert">
          <p>{picture.error.message}</p>
          <button
            className="btn sm"
            type="button"
            onClick={() => void picture.refetch()}
          >
            Retry picture
          </button>
        </div>
      )}
      {error && (
        <p className="fb bad" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {image && (
        <CropEditor
          image={image}
          busy={change.isPending}
          onClose={close}
          onSave={async (crop) => {
            const blob = await exportCrop(image, crop)
            await change.mutateAsync(blob)
            close()
            setMessage('Profile picture saved.')
          }}
        />
      )}
    </section>
  )
}
