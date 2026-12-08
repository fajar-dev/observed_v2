import { z } from 'zod'

export const openStreetMapTiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const mapLatitudeSchema = z.number().finite().min(-85).max(85)
export const mapLongitudeSchema = z.number().finite().min(-180).max(180)
export const mapViewportSchema = z.object({
  latitude: mapLatitudeSchema,
  longitude: mapLongitudeSchema,
  zoom: z.number().int().min(2).max(19)
})
export type MapViewport = z.infer<typeof mapViewportSchema>
export const defaultMapViewport: MapViewport = {
  latitude: -2.5489,
  longitude: 118.0149,
  zoom: 5
}
export const mapTileUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value)

      return (
        ['https:', 'http:'].includes(url.protocol)
        && !url.username
        && !url.password
        && !url.hash
        && ['{z}', '{x}', '{y}'].every(token => value.includes(token))
      )
    } catch {
      return false
    }
  }, 'Enter an HTTP/HTTPS tile URL with zoom, column and row placeholders, without credentials.')

/** Existing image plans retain their coordinate system; empty new maps start with OpenStreetMap. */
export function sensorMapMode(options: {
  mapMode?: 'image' | 'openstreetmap'
  imageSource?: string
  sensorMarkers?: {
    latitude?: number
    longitude?: number
  }[]
}) {
  return (
    options.mapMode
    ?? (options.imageSource || options.sensorMarkers?.some(marker => marker.latitude === undefined)
      ? 'image'
      : 'openstreetmap')
  )
}

export function mapCoordinate(latitude: number, longitude: number) {
  return {
    latitude: Math.max(-85, Math.min(85, latitude)),
    longitude: ((((longitude + 180) % 360) + 360) % 360) - 180
  }
}

/** Leaflet attribution accepts HTML; provider credit entered in the form is plain text. */
export function mapAttribution(credit = '') {
  const escaped = credit.replace(
    /[&<>"']/g,
    value =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        '\'': '&#39;'
      })[value]!
  )

  return (
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
    + (escaped ? ' · ' + escaped : '')
  )
}
