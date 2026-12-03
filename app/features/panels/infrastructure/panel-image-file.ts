import {
  maxPanelImageBytes,
  panelImageTypes,
  panelImageSourceSchema
} from '#shared/domain/panel-image'

/** Read and validate a browser-selected image before embedding it in dashboard JSON. */
export async function readPanelImage(file: File): Promise<string> {
  if (!panelImageTypes.includes(file.type as (typeof panelImageTypes)[number])) {
    throw new Error('Choose a PNG, JPEG, WebP, or GIF image.')
  }

  if (file.size > maxPanelImageBytes) {
    throw new Error('Choose an image of 512 KB or smaller. Use an image URL for larger files.')
  }

  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('The image could not be read. Choose the file again.'))
    reader.readAsDataURL(file)
  })
  const parsed = panelImageSourceSchema.safeParse(source)

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]!.message)
  }

  const image = new Image()
  image.src = source

  try {
    await image.decode()
  } catch {
    throw new Error('This file is not a readable image. Choose another file.')
  }

  if (image.naturalWidth * image.naturalHeight > 16000000) {
    throw new Error('Choose an image with at most 16 million pixels.')
  }

  return source
}
