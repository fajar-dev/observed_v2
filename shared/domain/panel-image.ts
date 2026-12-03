import { z } from 'zod'

export const maxPanelImageBytes = 512 * 1024
export const panelImageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const

/** Embedded images travel with dashboard JSON; remote images are loaded only by the browser. */
export function panelImageSourceIssue(value: string): string | undefined {
  if (!value) {
    return undefined
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value)

      if (value.length <= 2048 && !url.username && !url.password) {
        return undefined
      }
    } catch {
      /* Return the same validation message for invalid URLs. */
    }

    return 'Enter an HTTP or HTTPS image URL without credentials (up to 2,048 characters).'
  }

  const embedded = value.match(
    /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/
  )

  if (embedded) {
    const encoded = embedded[2]!

    if (encoded.length > Math.ceil(maxPanelImageBytes / 3) * 4) {
      return 'Uploaded images must be 512 KB or smaller.'
    }

    try {
      const bytes = atob(encoded)

      if (encoded.length % 4 || bytes.length > maxPanelImageBytes) {
        return 'Uploaded images must be valid base64 and 512 KB or smaller.'
      }

      const matches =
        embedded[1] === 'image/png'
          ? bytes.startsWith('\x89PNG\r\n\x1a\n')
          : embedded[1] === 'image/jpeg'
            ? bytes.startsWith('\xff\xd8\xff')
            : embedded[1] === 'image/gif'
              ? /^GIF8[79]a/.test(bytes)
              : bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP'

      if (matches) {
        return undefined
      }
    } catch {
      /* Invalid base64 is reported below. */
    }
  }

  return 'Use an HTTP/HTTPS image URL or upload a PNG, JPEG, WebP, or GIF image.'
}

export const panelImageSourceSchema = z
  .string()
  .trim()
  .max(Math.ceil(maxPanelImageBytes / 3) * 4 + 64)
  .superRefine((value, context) => {
    const message = panelImageSourceIssue(value)

    if (message) {
      context.addIssue({
        code: 'custom',
        message
      })
    }
  })
