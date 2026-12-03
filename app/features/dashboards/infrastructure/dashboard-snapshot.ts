export type SnapshotFormat = 'png' | 'svg'

const excluded =
  '[data-snapshot-ignore], .ui-resizable-handle, script, iframe, object, embed, video, audio'
const maxPixels = 32_000_000

/** Copy the rendered state synchronously so refreshes cannot change an export in progress. */
function freeze(node: Node): Node | null {
  if (!(node instanceof Element)) {
    return node.cloneNode()
  }

  if (node.matches(excluded)) {
    return null
  }

  const style = getComputedStyle(node)

  if (style.display === 'none' || style.visibility === 'hidden') {
    return null
  }

  const copy =
    node instanceof HTMLCanvasElement
      ? document.createElement('img')
      : (node.cloneNode(false) as Element)

  if (node instanceof HTMLCanvasElement) {
    ;(copy as HTMLImageElement).src = node.toDataURL()
  }

  for (const attribute of [...copy.attributes]) {
    if (attribute.name.startsWith('on')) {
      copy.removeAttribute(attribute.name)
    }
  }

  if (copy instanceof HTMLElement || copy instanceof SVGElement) {
    for (const property of style) {
      copy.style.setProperty(property, style.getPropertyValue(property))
    }

    copy.style.animation = 'none'
    copy.style.transition = 'none'
  }

  if (node instanceof HTMLInputElement && copy instanceof HTMLInputElement) {
    copy.value = node.value
    copy.setAttribute('value', node.value)
  }

  if (node instanceof HTMLTextAreaElement) {
    copy.textContent = node.value
  } else if (!(node instanceof HTMLCanvasElement)) {
    for (const child of node.childNodes) {
      const frozen = freeze(child)

      if (frozen) {
        copy.appendChild(frozen)
      }
    }
  }

  // Bake scroll offsets into the clone: SVG/foreignObject does not retain scroll state.
  if (node instanceof HTMLElement && (node.scrollTop || node.scrollLeft)) {
    for (const child of copy.children) {
      if (child instanceof HTMLElement || child instanceof SVGElement) {
        child.style.transform =
          'translate('
          + -node.scrollLeft
          + 'px, '
          + -node.scrollTop
          + 'px) '
          + (child.style.transform === 'none' ? '' : child.style.transform)
      }
    }
  }

  if (node instanceof HTMLImageElement && copy instanceof HTMLImageElement) {
    copy.srcset = ''
    copy.src = node.currentSrc || node.src
  }

  return copy
}

async function embedImages(root: HTMLElement) {
  await Promise.all(
    [...root.querySelectorAll('img')].map(async (image) => {
      if (image.src.startsWith('data:')) {
        return
      }

      try {
        const response = await fetch(image.currentSrc || image.src, {
          credentials:
            new URL(image.src, location.href).origin === location.origin ? 'same-origin' : 'omit',
          signal: AbortSignal.timeout(10000)
        })

        if (!response.ok) {
          throw new Error('Image unavailable')
        }

        const reader = response.body?.getReader()
        const chunks: ArrayBuffer[] = []
        let size = 0

        if (!reader) {
          throw new Error('Image response is empty')
        }

        while (true) {
          const { done, value } = await reader.read()

          if (done) {
            break
          }

          size += value.byteLength

          if (size > 8 * 1024 * 1024) {
            await reader.cancel()

            throw new Error('Image exceeds snapshot limit')
          }

          chunks.push(new Uint8Array(value).buffer)
        }

        const blob = new Blob(chunks, { type: response.headers.get('content-type') || '' })

        if (!blob.type.startsWith('image/') || blob.size > 8 * 1024 * 1024) {
          throw new Error('Unsupported snapshot image')
        }

        image.srcset = ''
        image.src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = reject
          reader.readAsDataURL(blob)
        })
      } catch {
        throw new Error(
          'An image could not be included. Upload it to the panel or use an image URL that allows cross-origin access, then try again.'
        )
      }
    })
  )
}

export function snapshotFilename(name: string, format: SnapshotFormat, time: Date) {
  const safe =
    [...name]
      .filter(character => character.charCodeAt(0) >= 32 && !'<>:"/\\|?*'.includes(character))
      .join('')
      .trim()
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 100) || 'snapshot'

  return safe + '-' + time.toISOString().replaceAll(':', '-') + '.' + format
}

export async function renderDashboardSnapshot(
  source: HTMLElement,
  format: SnapshotFormat
): Promise<Blob> {
  if (
    source.matches('[data-snapshot-loading="true"]')
    || source.querySelector('[data-snapshot-loading="true"]')
  ) {
    throw new Error(
      'Panel data is still loading. Wait for the current queries to finish, then try again.'
    )
  }

  const width = Math.ceil(source.getBoundingClientRect().width)
  const height = Math.ceil(Math.max(source.scrollHeight, source.getBoundingClientRect().height))

  if (!width || !height || width > 32760 || height > 32760 || width * height > maxPixels) {
    throw new Error(
      'This snapshot is too large. Export individual panels or use a smaller dashboard layout.'
    )
  }

  const backgroundColor = getComputedStyle(source).backgroundColor
  const copy = freeze(source) as HTMLElement
  copy.inert = true
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  Object.assign(host.style, {
    position: 'fixed',
    left: '-100000px',
    top: '0',
    pointerEvents: 'none'
  })
  Object.assign(copy.style, {
    width: width + 'px',
    height: height + 'px',
    minHeight: '0',
    maxHeight: 'none',
    margin: '0',
    position: 'relative',
    inset: 'auto',
    transform: 'none'
  })
  host.appendChild(copy)
  document.body.appendChild(host)

  try {
    await document.fonts.ready
    await embedImages(copy)
    const { toSvg, toBlob } = await import('html-to-image')
    const options = {
      width,
      height,
      pixelRatio: Math.min(2, Math.sqrt(maxPixels / (width * height))),
      backgroundColor,
      preferredFontFormat: 'woff2',
      includeQueryParams: true
    }

    if (format === 'svg') {
      return await (await fetch(await toSvg(copy, options))).blob()
    }

    const blob = await toBlob(copy, options)

    if (!blob) {
      throw new Error('The browser could not create the PNG. Try exporting a smaller panel.')
    }

    return blob
  } finally {
    host.remove()
  }
}
