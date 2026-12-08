import type { DashboardDesign, PanelSurface } from '#shared/domain/dashboard-design'
import type { PanelOptions } from '#shared/domain/panel'
import { designPalettes, designThemes } from '#shared/domain/design-catalog'
import { panelImageSourceSchema } from '#shared/domain/panel-image'

export function resolveDashboardDesign(design?: DashboardDesign) {
  const theme = designThemes.find(item => item.id === design?.theme) ?? designThemes[0]!

  const surface = {
    ...theme.surface,
    ...design?.surface
  }

  if (design?.surface?.background && !design.surface.foreground) {
    surface.foreground = contrastColor(design.surface.background)
  }

  if (design?.surface?.style === 'filled' && !design.surface.foreground) {
    surface.foreground = contrastColor(design.surface.accent ?? design.accent ?? theme.accent)
  }

  return {
    ...theme,
    ...design,
    surface,
    palette: design?.palette ?? [...designPalettes.find(item => item.id === theme.palette)!.colors]
  }
}

export function panelDesignOptions(options: PanelOptions, design?: DashboardDesign): PanelOptions {
  if (!design) {
    return options
  }

  const resolved = resolveDashboardDesign(design)

  const surface = {
    accent: resolved.accent,
    ...resolved.surface,
    ...options.surface
  }

  if (options.surface?.background && !options.surface.foreground) {
    surface.foreground = contrastColor(options.surface.background)
  }

  if (options.surface?.style === 'filled' && !options.surface.foreground) {
    surface.foreground = contrastColor(surface.accent)
  }

  return {
    ...options,
    palette: options.palette ?? resolved.palette,
    surface
  }
}

export function contrastColor(background: string) {
  const values = [1, 3, 5].map(
    start => Number.parseInt(background.slice(start, start + 2), 16) / 255
  )

  return values[0]! * 0.299 + values[1]! * 0.587 + values[2]! * 0.114 > 0.6 ? '#0f172a' : '#f8fafc'
}

export function panelSurfaceStyle(surface?: PanelSurface): Record<string, string> {
  if (!surface || !Object.values(surface).some(value => value !== undefined)) {
    return {}
  }

  const background = surface.background ?? 'var(--ui-bg)'
  const accent = surface.accent ?? 'var(--ui-primary)'
  const foreground =
    surface.foreground
    ?? (surface.style === 'filled'
      ? contrastColor(surface.accent ?? '#356f9f')
      : surface.background
        ? contrastColor(surface.background)
        : undefined)
  const style: Record<string, string> = {
    backgroundColor: background,
    ...(surface.padding
      ? {
          '--panel-padding': {
            compact: 'var(--spacing-space-sm)',
            normal: 'var(--spacing-space-xs) var(--spacing-space-md) var(--spacing-space-md)',
            spacious: 'var(--spacing-space-xl)'
          }[surface.padding]
        }
      : {}),
    backgroundImage: 'none',
    border: 'none',
    boxShadow: 'var(--shadow-card)'
  }

  if (surface.style === 'soft') {
    style.backgroundColor = `color-mix(in srgb, ${accent} 9%, ${background})`
  }

  if (surface.style === 'glass') {
    style.backgroundColor =
      surface.opacity === undefined
        ? `color-mix(in srgb, ${background} 78%, transparent)`
        : background
    style.backdropFilter = 'blur(var(--blur-2xl))'
    style.border = `1px solid color-mix(in srgb, ${foreground ?? 'var(--ui-text)'} 12%, transparent)`
  }

  if (surface.style === 'outline') {
    style.border = `1px solid ${surface.border ?? accent}`
  }

  if (surface.style === 'accent') {
    style.borderTop = `3px solid ${accent}`
  }

  if (surface.style === 'filled') {
    style.backgroundColor = accent
  }

  if (surface.style === 'gradient') {
    style.backgroundImage = `linear-gradient(135deg, ${surface.background ?? accent}, ${surface.secondary ?? background})`
  }

  if (surface.opacity !== undefined) {
    style.backgroundColor = `color-mix(in srgb, ${style.backgroundColor} ${surface.opacity}%, transparent)`

    if (surface.style === 'gradient') {
      style.backgroundImage = `linear-gradient(135deg, color-mix(in srgb, ${surface.background ?? accent} ${surface.opacity}%, transparent), color-mix(in srgb, ${surface.secondary ?? background} ${surface.opacity}%, transparent))`
    }
  }

  if (surface.style === 'flat') {
    style.boxShadow = 'none'
  }

  if (surface.style === 'elevated') {
    style.boxShadow = 'var(--shadow-popover)'
  }

  if (surface.border) {
    style.border = `1px solid ${surface.border}`
  }

  if (surface.radius) {
    style.borderRadius = {
      square: '0',
      subtle: 'var(--radius-sm)',
      rounded: 'var(--radius-card)',
      pill: 'var(--radius-panel-pill)'
    }[surface.radius]
  }

  if (surface.shadow) {
    style.boxShadow = {
      none: 'none',
      soft: 'var(--shadow-card)',
      raised: 'var(--shadow-popover)'
    }[surface.shadow]
  }

  const color =
    foreground
    ?? (surface.style === 'filled' ? contrastColor(surface.accent ?? '#356f9f') : undefined)

  if (color) {
    Object.assign(style, {
      color,
      '--ui-text': color,
      '--ui-text-highlighted': color,
      '--ui-text-toned': color,
      '--ui-text-muted': `color-mix(in srgb, ${color} 72%, transparent)`,
      '--ui-text-dimmed': `color-mix(in srgb, ${color} 58%, transparent)`
    })
  }

  if (surface.background) {
    Object.assign(style, {
      '--ui-bg': surface.background,
      '--ui-bg-elevated': `color-mix(in srgb, ${surface.background} 90%, ${color ?? 'var(--ui-text)'})`,
      '--ui-bg-muted': `color-mix(in srgb, ${surface.background} 95%, ${color ?? 'var(--ui-text)'})`
    })
  }

  return style
}

export function dashboardDesignStyle(design?: DashboardDesign): Record<string, string> {
  if (!design) {
    return {}
  }

  const resolved = resolveDashboardDesign(design)
  const style: Record<string, string> = {}

  if (resolved.background) {
    style.backgroundColor = resolved.background
    style['--ui-bg'] = resolved.background
    style['--ui-bg-muted'] =
      `color-mix(in srgb, ${resolved.background} 94%, ${resolved.foreground ?? resolved.accent})`
    style['--ui-bg-elevated'] =
      `color-mix(in srgb, ${resolved.background} 88%, ${resolved.foreground ?? resolved.accent})`
    style['--ui-border'] =
      `color-mix(in srgb, ${resolved.foreground ?? resolved.accent} 16%, ${resolved.background})`
  }

  if (resolved.foreground) {
    Object.assign(style, {
      'color': resolved.foreground,
      '--ui-text': resolved.foreground,
      '--ui-text-toned': resolved.foreground,
      '--ui-text-dimmed': `color-mix(in srgb, ${resolved.foreground} 58%, transparent)`,
      '--ui-text-highlighted': resolved.foreground,
      '--ui-text-muted': `color-mix(in srgb, ${resolved.foreground} 70%, transparent)`
    })
  }

  const line = `color-mix(in srgb, ${resolved.accent} 10%, transparent)`
  const backgrounds: string[] = []
  const sizes: string[] = []

  if (resolved.pattern === 'dots') {
    backgrounds.push(`radial-gradient(${line} 1px, transparent 1px)`)
    sizes.push('var(--spacing-space-xl) var(--spacing-space-xl)')
  }

  if (resolved.pattern === 'grid' || resolved.pattern === 'blueprint') {
    backgrounds.push(
      `linear-gradient(${line} 1px, transparent 1px)`,
      `linear-gradient(90deg, ${line} 1px, transparent 1px)`
    )
    sizes.push(
      'var(--spacing-space-xxl) var(--spacing-space-xxl)',
      'var(--spacing-space-xxl) var(--spacing-space-xxl)'
    )
  }

  if (design.image && panelImageSourceSchema.safeParse(design.image).success) {
    const background = resolved.background ?? 'var(--ui-bg)'
    const cover = 100 - (design.imageOpacity ?? 15)
    backgrounds.push(
      `linear-gradient(color-mix(in srgb, ${background} ${cover}%, transparent),color-mix(in srgb, ${background} ${cover}%, transparent))`,
      `url(${JSON.stringify(design.image)})`
    )
    sizes.push('cover', 'cover')
  }

  if (backgrounds.length) {
    Object.assign(style, {
      backgroundImage: backgrounds.join(','),
      backgroundSize: sizes.join(','),
      backgroundPosition: 'center'
    })
  }

  return style
}

export function panelPadding(surface?: PanelSurface) {
  return surface?.padding === 'compact'
    ? 'p-space-sm sm:p-space-sm'
    : surface?.padding === 'spacious'
      ? 'p-space-xl sm:p-space-xl'
      : 'px-space-md pt-space-xs pb-space-md sm:px-space-md sm:pt-space-xs sm:pb-space-md'
}

export function panelTitleClass(surface?: PanelSurface) {
  return [
    surface?.titleSize === 'large'
      ? 'text-heading'
      : surface?.titleSize === 'small'
        ? 'text-xs'
        : 'text-sm',
    surface?.titleAlign === 'center'
      ? 'text-center'
      : surface?.titleAlign === 'right'
        ? 'text-right'
        : 'text-left'
  ].join(' ')
}
