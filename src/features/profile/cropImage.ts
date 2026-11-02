export interface Crop {
  zoom: number
  x: number
  y: number
}

export function cropRect(width: number, height: number, crop: Crop) {
  const size = Math.min(width, height) / Math.max(1, crop.zoom)
  return {
    x: ((width - size) * Math.min(100, Math.max(0, crop.x))) / 100,
    y: ((height - size) * Math.min(100, Math.max(0, crop.y))) / 100,
    size,
  }
}

export function drawCrop(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  crop: Crop,
) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Your browser cannot crop this image.')
  const rect = cropRect(image.width, image.height, crop)
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.drawImage(
    image,
    rect.x,
    rect.y,
    rect.size,
    rect.size,
    0,
    0,
    canvas.width,
    canvas.height,
  )
}

export function exportCrop(image: ImageBitmap, crop: Crop): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  drawCrop(canvas, image, crop)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(
              new Error('Unable to crop this picture. Try another image.'),
            ),
      'image/png',
    ),
  )
}
