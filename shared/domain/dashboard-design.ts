import { z } from 'zod'
import { thresholdSettingsSchema } from './threshold'
import { mapLatitudeSchema, mapLongitudeSchema } from './sensor-map'
import { panelImageSourceSchema } from './panel-image'

export const designColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)
export const surfaceStyles = [
  'default',
  'flat',
  'soft',
  'outline',
  'elevated',
  'glass',
  'accent',
  'filled',
  'gradient'
] as const
export const surfaceSchema = z.object({
  style: z.enum(surfaceStyles).optional(),
  opacity: z.number().min(0).max(100).optional(),
  background: designColorSchema.optional(),
  secondary: designColorSchema.optional(),
  foreground: designColorSchema.optional(),
  accent: designColorSchema.optional(),
  border: designColorSchema.optional(),
  radius: z.enum(['square', 'subtle', 'rounded', 'pill']).optional(),
  shadow: z.enum(['none', 'soft', 'raised']).optional(),
  padding: z.enum(['compact', 'normal', 'spacious']).optional(),
  titleSize: z.enum(['small', 'normal', 'large']).optional(),
  titleAlign: z.enum(['left', 'center', 'right']).optional(),
  hideTitle: z.boolean().optional()
})
export const dashboardThemes = [
  'auto',
  'paper',
  'ocean',
  'midnight',
  'graphite',
  'frost',
  'forest',
  'sand',
  'indigo',
  'sunrise',
  'mint',
  'engineering'
] as const
export const dashboardDesignSchema = z.object({
  theme: z.enum(dashboardThemes).optional(),
  background: designColorSchema.optional(),
  foreground: designColorSchema.optional(),
  accent: designColorSchema.optional(),
  pattern: z.enum(['none', 'grid', 'dots', 'blueprint']).optional(),
  image: panelImageSourceSchema.optional(),
  imageOpacity: z.number().min(0).max(100).optional(),
  palette: z.array(designColorSchema).min(1).max(30).optional(),
  surface: surfaceSchema.optional()
})
export const sensorMarkerSchema = z
  .object({
    id: z.uuid(),
    series: z.string().min(1, 'Select a sensor series for every marker.').max(1000),
    label: z.string().max(120),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    latitude: mapLatitudeSchema.optional(),
    longitude: mapLongitudeSchema.optional(),
    thresholdOverride: thresholdSettingsSchema.optional(),
    shape: z.enum(['circle', 'square', 'diamond', 'triangle']).optional()
  })
  .refine(marker => (marker.latitude === undefined) === (marker.longitude === undefined), {
    message: 'Provide both latitude and longitude together.',
    path: ['latitude']
  })
export type PanelSurface = z.infer<typeof surfaceSchema>
export type DashboardDesign = z.infer<typeof dashboardDesignSchema>
export type SensorMarker = z.infer<typeof sensorMarkerSchema>
