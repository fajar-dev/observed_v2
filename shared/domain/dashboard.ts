import { z } from 'zod'
import { dashboardDesignSchema } from './dashboard-design'
import { name } from './common'
import { rangeSchema } from './query'
import { dashboardRefreshSchema } from './dashboard-refresh'
import { panelSchema } from './panel'
import { variableSchema } from './variable'
import type { VariableResolution } from './variable'

export const dashboardRepairSchema = z.strictObject({
  dataSourceId: z.uuid().nullable(),
  restorePanelOptions: z.boolean().optional()
})
export type DashboardRepairInput = z.infer<typeof dashboardRepairSchema>

export const rowWidths = [
  'full',
  'half',
  'third',
  'two-thirds',
  'quarter',
  'three-quarters'
] as const
export const rowWidthItems = [
  {
    label: 'Full width',
    value: 'full'
  },
  {
    label: 'Half width',
    value: 'half'
  },
  {
    label: 'One third',
    value: 'third'
  },
  {
    label: 'Two thirds',
    value: 'two-thirds'
  },
  {
    label: 'One quarter',
    value: 'quarter'
  },
  {
    label: 'Three quarters',
    value: 'three-quarters'
  }
]
export const rowWidthColumns: Record<(typeof rowWidths)[number], number> = {
  'full': 12,
  'half': 6,
  'third': 4,
  'two-thirds': 8,
  'quarter': 3,
  'three-quarters': 9
}

export const dashboardSectionSchema = z.object({
  id: z.uuid(),
  title: name,
  y: z.number().int().min(0).max(10000),
  collapsed: z.boolean().optional(),
  width: z.enum(rowWidths).optional()
})
export type DashboardSection = z.infer<typeof dashboardSectionSchema>

export const dashboardSchema = z.object({
  appearance: dashboardDesignSchema.optional(),
  name,
  description: z.string().max(1000),
  range: rangeSchema,
  refresh: dashboardRefreshSchema,
  panels: z
    .array(panelSchema)
    .max(100)
    .refine(
      items => new Set(items.map(item => item.id)).size === items.length,
      'Panel IDs must be unique.'
    ),
  columns: z.union([z.literal(12), z.literal(24)]).optional(),
  sections: z
    .array(dashboardSectionSchema)
    .max(100)
    .refine(
      items => new Set(items.map(item => item.id)).size === items.length,
      'Row IDs must be unique.'
    )
    .optional(),
  folder: z.string().trim().max(120).optional(),
  variables: z
    .array(variableSchema)
    .max(20)
    .refine(
      items => new Set(items.map(item => item.name)).size === items.length,
      'Variable names must be unique'
    )
    .optional(),
  revision: z.number().int().min(1).optional(),
  importMetadata: z
    .object({
      sourceDocument: z.string().max(1500000),
      warnings: z.array(z.string().max(1000)).max(200)
    })
    .optional()
})

export type DashboardDefinition = z.infer<typeof dashboardSchema>

export type Dashboard = DashboardDefinition & {
  id: string
  updatedAt: string
}

export const folderSchema = z.object({ name })

export type Folder = {
  id: string
  name: string
}

export const importSchema = z.strictObject({
  document: z.unknown().refine(value => value !== undefined, 'Provide dashboard JSON.'),
  dataSourceId: z.uuid().nullable()
})

export type PanelDiagnostic = {
  id: string
  title: string
  status: 'ready' | 'empty' | 'error' | 'unconfigured'
  rows: number
  message?: string
}

export type DashboardDiagnostic = {
  variables: VariableResolution
  panels: PanelDiagnostic[]
}
