import type { DashboardDesign, PanelSurface } from './dashboard-design'
import { defaultPanelOptions, type Panel, type PanelOptions } from './panel'

export const designPalettes = [
  {
    id: 'observed',
    name: 'Observed blue',
    colors: ['#356f9f', '#14b8a6', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4']
  },
  {
    id: 'ocean',
    name: 'Ocean',
    colors: ['#0284c7', '#06b6d4', '#2dd4bf', '#6366f1', '#38bdf8', '#0f766e']
  },
  {
    id: 'forest',
    name: 'Forest',
    colors: ['#16a34a', '#65a30d', '#0d9488', '#ca8a04', '#047857', '#84cc16']
  },
  {
    id: 'sunset',
    name: 'Sunset',
    colors: ['#f97316', '#f43f5e', '#eab308', '#a855f7', '#fb7185', '#ea580c']
  },
  {
    id: 'violet',
    name: 'Violet',
    colors: ['#7c3aed', '#a855f7', '#6366f1', '#d946ef', '#8b5cf6', '#c084fc']
  },
  {
    id: 'pastel',
    name: 'Pastel',
    colors: ['#60a5fa', '#5eead4', '#c4b5fd', '#fcd34d', '#f9a8d4', '#a3e635']
  },
  {
    id: 'signal',
    name: 'Signal',
    colors: ['#22c55e', '#eab308', '#ef4444', '#3b82f6', '#a855f7', '#06b6d4']
  },
  {
    id: 'earth',
    name: 'Earth',
    colors: ['#b45309', '#4d7c0f', '#0f766e', '#a16207', '#be123c', '#57534e']
  },
  {
    id: 'ice',
    name: 'Ice',
    colors: ['#38bdf8', '#a5f3fc', '#818cf8', '#67e8f9', '#c4b5fd', '#2dd4bf']
  },
  {
    id: 'mono',
    name: 'Blue monochrome',
    colors: ['#1e3a8a', '#1d4ed8', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd']
  },
  {
    id: 'contrast',
    name: 'High contrast',
    colors: ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#d55e00', '#56b4e9']
  },
  {
    id: 'neon',
    name: 'Night signals',
    colors: ['#22d3ee', '#a3e635', '#fb923c', '#e879f9', '#facc15', '#818cf8']
  }
] as const

export const designThemes: {
  id: NonNullable<DashboardDesign['theme']>
  name: string
  background?: string
  foreground?: string
  accent: string
  palette: string
  surface?: PanelSurface
  pattern?: DashboardDesign['pattern']
}[] = [
  {
    id: 'auto',
    name: 'Follow app',
    accent: '#356f9f',
    palette: 'observed'
  },
  {
    id: 'paper',
    name: 'Paper',
    background: '#f1f5f9',
    foreground: '#0f172a',
    accent: '#356f9f',
    palette: 'observed',
    surface: {
      style: 'elevated',
      background: '#ffffff',
      foreground: '#0f172a'
    }
  },
  {
    id: 'ocean',
    name: 'Ocean',
    background: '#ecfeff',
    foreground: '#164e63',
    accent: '#0284c7',
    palette: 'ocean',
    surface: {
      style: 'soft',
      background: '#ffffff',
      foreground: '#164e63'
    }
  },
  {
    id: 'midnight',
    name: 'Midnight',
    background: '#0b1220',
    foreground: '#e2e8f0',
    accent: '#38bdf8',
    palette: 'neon',
    surface: {
      style: 'glass',
      background: '#172334',
      foreground: '#e2e8f0'
    },
    pattern: 'dots'
  },
  {
    id: 'graphite',
    name: 'Graphite',
    background: '#171717',
    foreground: '#f5f5f5',
    accent: '#a3e635',
    palette: 'contrast',
    surface: {
      style: 'outline',
      background: '#262626',
      foreground: '#f5f5f5',
      border: '#404040'
    }
  },
  {
    id: 'frost',
    name: 'Frost',
    background: '#e0e7ff',
    foreground: '#1e1b4b',
    accent: '#6366f1',
    palette: 'ice',
    surface: {
      style: 'glass',
      background: '#ffffff',
      foreground: '#1e1b4b'
    }
  },
  {
    id: 'forest',
    name: 'Forest',
    background: '#f0fdf4',
    foreground: '#14532d',
    accent: '#16a34a',
    palette: 'forest',
    surface: {
      style: 'accent',
      background: '#ffffff',
      foreground: '#14532d'
    }
  },
  {
    id: 'sand',
    name: 'Sand',
    background: '#fffbeb',
    foreground: '#451a03',
    accent: '#b45309',
    palette: 'earth',
    surface: {
      style: 'flat',
      background: '#fffdf6',
      foreground: '#451a03'
    }
  },
  {
    id: 'indigo',
    name: 'Indigo',
    background: '#eef2ff',
    foreground: '#312e81',
    accent: '#7c3aed',
    palette: 'violet',
    surface: {
      style: 'elevated',
      background: '#ffffff',
      foreground: '#312e81'
    }
  },
  {
    id: 'sunrise',
    name: 'Sunrise',
    background: '#fff7ed',
    foreground: '#7c2d12',
    accent: '#ea580c',
    palette: 'sunset',
    surface: {
      style: 'soft',
      background: '#ffffff',
      foreground: '#7c2d12'
    }
  },
  {
    id: 'mint',
    name: 'Mint',
    background: '#f0fdfa',
    foreground: '#134e4a',
    accent: '#0d9488',
    palette: 'pastel',
    surface: {
      style: 'accent',
      background: '#ffffff',
      foreground: '#134e4a'
    }
  },
  {
    id: 'engineering',
    name: 'Blueprint',
    background: '#102b46',
    foreground: '#e0f2fe',
    accent: '#67e8f9',
    palette: 'ice',
    surface: {
      style: 'glass',
      background: '#173b5b',
      foreground: '#e0f2fe'
    },
    pattern: 'blueprint'
  }
]

export interface PanelPreset {
  id: string
  name: string
  type: Panel['type']
  options: Partial<PanelOptions>
}
export const panelPresets: PanelPreset[] = [
  {
    id: 'line-clean',
    name: 'Clean trend',
    type: 'line',
    options: {
      lineWidth: 1,
      lineInterpolation: 'linear',
      showGrid: true,
      surface: { style: 'default' }
    }
  },
  {
    id: 'line-smooth',
    name: 'Smooth trend',
    type: 'line',
    options: {
      lineWidth: 2,
      lineInterpolation: 'smooth',
      showPoints: false,
      surface: { style: 'elevated' }
    }
  },
  {
    id: 'line-points',
    name: 'Sample points',
    type: 'line',
    options: {
      showPoints: true,
      lineWidth: 1,
      surface: { style: 'outline' }
    }
  },
  {
    id: 'line-step',
    name: 'Step trend',
    type: 'line',
    options: {
      lineInterpolation: 'stepAfter',
      lineWidth: 2,
      surface: { style: 'flat' }
    }
  },
  {
    id: 'line-dash',
    name: 'Dashed trend',
    type: 'line',
    options: {
      strokeStyle: 'dashed',
      lineWidth: 2,
      surface: { style: 'soft' }
    }
  },
  {
    id: 'line-dot',
    name: 'Dotted trend',
    type: 'line',
    options: {
      strokeStyle: 'dotted',
      lineWidth: 2,
      surface: { style: 'outline' }
    }
  },
  {
    id: 'line-spark',
    name: 'Minimal sparkline',
    type: 'line',
    options: {
      showAxes: false,
      showGrid: false,
      legend: false,
      lineInterpolation: 'smooth',
      surface: { style: 'flat' }
    }
  },
  {
    id: 'area-soft',
    name: 'Soft area',
    type: 'area',
    options: {
      fill: 15,
      lineWidth: 1,
      lineInterpolation: 'smooth',
      surface: { style: 'default' }
    }
  },
  {
    id: 'area-bold',
    name: 'Bold area',
    type: 'area',
    options: {
      fill: 45,
      lineWidth: 2,
      lineInterpolation: 'smooth',
      surface: { style: 'elevated' }
    }
  },
  {
    id: 'area-stack',
    name: 'Stacked area',
    type: 'area',
    options: {
      fill: 50,
      stacking: 'normal',
      surface: { style: 'flat' }
    }
  },
  {
    id: 'area-night',
    name: 'Night area',
    type: 'area',
    options: {
      color: '#22d3ee',
      colorMode: 'palette',
      palette: ['#22d3ee', '#a3e635', '#fb923c', '#e879f9'],
      fill: 30,
      lineWidth: 2,
      surface: {
        style: 'glass',
        background: '#172334',
        foreground: '#e2e8f0',
        accent: '#22d3ee'
      }
    }
  },
  {
    id: 'bar-clean',
    name: 'Clean columns',
    type: 'bar',
    options: {
      barRadius: 0,
      surface: { style: 'default' }
    }
  },
  {
    id: 'bar-round',
    name: 'Rounded columns',
    type: 'bar',
    options: {
      barRadius: 8,
      surface: { style: 'soft' }
    }
  },
  {
    id: 'bar-stack',
    name: 'Stacked columns',
    type: 'bar',
    options: {
      stacking: 'normal',
      barRadius: 2,
      surface: { style: 'elevated' }
    }
  },
  {
    id: 'bar-minimal',
    name: 'Minimal columns',
    type: 'bar',
    options: {
      showGrid: false,
      showAxes: false,
      legend: false,
      barRadius: 5,
      surface: { style: 'flat' }
    }
  },
  {
    id: 'metric-hero',
    name: 'Hero metric',
    type: 'stat',
    options: {
      statLayout: 'center',
      statColorMode: 'value',
      statTextMode: 'value_and_name',
      statGraphMode: 'none',
      surface: { style: 'default' }
    }
  },
  {
    id: 'metric-spark',
    name: 'Metric with trend',
    type: 'stat',
    options: {
      statLayout: 'left',
      statGraphMode: 'area',
      statTextMode: 'value_and_name',
      surface: { style: 'soft' }
    }
  },
  {
    id: 'metric-inline',
    name: 'Compact metric',
    type: 'stat',
    options: {
      statLayout: 'inline',
      statTextMode: 'value_and_name',
      surface: { style: 'accent' }
    }
  },
  {
    id: 'metric-tint',
    name: 'Tinted metric',
    type: 'stat',
    options: {
      statColorMode: 'background',
      statGraphMode: 'none',
      surface: { style: 'flat' }
    }
  },
  {
    id: 'metric-night',
    name: 'Night metric',
    type: 'stat',
    options: {
      color: '#22d3ee',
      statGraphMode: 'area',
      surface: {
        style: 'glass',
        background: '#172334',
        foreground: '#e2e8f0'
      }
    }
  },
  {
    id: 'gauge-arc',
    name: 'Arc gauge',
    type: 'gauge',
    options: {
      gaugeStyle: 'arc',
      gaugeThickness: 'normal',
      surface: { style: 'default' }
    }
  },
  {
    id: 'gauge-ring',
    name: 'Ring gauge',
    type: 'gauge',
    options: {
      gaugeStyle: 'ring',
      gaugeThickness: 'thin',
      surface: { style: 'soft' }
    }
  },
  {
    id: 'gauge-segments',
    name: 'Segmented gauge',
    type: 'gauge',
    options: {
      gaugeStyle: 'segmented',
      gaugeThickness: 'bold',
      surface: { style: 'elevated' }
    }
  },
  {
    id: 'gauge-dial',
    name: 'Instrument dial',
    type: 'gauge',
    options: {
      gaugeStyle: 'dial',
      gaugeThickness: 'thin',
      surface: { style: 'outline' }
    }
  },
  {
    id: 'gauge-bold',
    name: 'Bold ring',
    type: 'gauge',
    options: {
      gaugeStyle: 'ring',
      gaugeThickness: 'bold',
      surface: { style: 'accent' }
    }
  },
  {
    id: 'bar-gauge',
    name: 'Progress bars',
    type: 'bargauge',
    options: {
      barGaugeStyle: 'solid',
      surface: { style: 'default' }
    }
  },
  {
    id: 'bar-gradient',
    name: 'Gradient bars',
    type: 'bargauge',
    options: {
      barGaugeStyle: 'gradient',
      surface: { style: 'soft' }
    }
  },
  {
    id: 'bar-led',
    name: 'Segmented bars',
    type: 'bargauge',
    options: {
      barGaugeStyle: 'segments',
      surface: { style: 'outline' }
    }
  },
  {
    id: 'table-clean',
    name: 'Clean readings',
    type: 'table',
    options: {
      tableCellHeight: 'md',
      tableStriped: false,
      surface: { style: 'default' }
    }
  },
  {
    id: 'table-striped',
    name: 'Striped readings',
    type: 'table',
    options: {
      tableStriped: true,
      tableCellHeight: 'md',
      surface: { style: 'flat' }
    }
  },
  {
    id: 'table-heat',
    name: 'Threshold readings',
    type: 'table',
    options: {
      tableCellMode: 'color-background',
      colorMode: 'thresholds',
      surface: { style: 'default' }
    }
  },
  {
    id: 'table-bars',
    name: 'Reading bars',
    type: 'table',
    options: {
      tableCellMode: 'gauge',
      surface: { style: 'elevated' }
    }
  },
  {
    id: 'text-heading',
    name: 'Section heading',
    type: 'text',
    options: {
      textSize: 'lg',
      textAlign: 'left',
      surface: {
        style: 'flat',
        hideTitle: true
      }
    }
  },
  {
    id: 'text-note',
    name: 'Site notes',
    type: 'text',
    options: {
      textSize: 'md',
      surface: {
        style: 'soft',
        accent: '#d97706'
      }
    }
  },
  {
    id: 'image-plan',
    name: 'Structure photo',
    type: 'image',
    options: {
      imageFit: 'contain',
      surface: { style: 'default' }
    }
  },
  {
    id: 'image-cover',
    name: 'Photo cover',
    type: 'image',
    options: {
      imageFit: 'cover',
      surface: {
        style: 'flat',
        hideTitle: true,
        padding: 'compact'
      }
    }
  },
  {
    id: 'sensor-plan',
    name: 'Sensor plan',
    type: 'sensor-map',
    options: {
      mapMode: 'image',
      imageFit: 'contain',
      markerLabels: true,
      surface: { style: 'default' }
    }
  },
  {
    id: 'sensor-photo',
    name: 'Photo with readings',
    type: 'sensor-map',
    options: {
      mapMode: 'image',
      imageFit: 'contain',
      markerLabels: true,
      surface: { style: 'glass' }
    }
  }
]

/** Change presentation only; sensor bindings, queries, range, thresholds and geometry are retained. */
export function applyPanelPreset(panel: Panel, preset: PanelPreset): Panel {
  const options = {
    ...defaultPanelOptions(),
    ...panel.options
  }
  const defaults: Partial<PanelOptions> = {
    showGrid: true,
    showAxes: true,
    showPoints: false,
    strokeStyle: 'solid',
    lineInterpolation: 'linear',
    lineWidth: 1,
    fill: 15,
    stacking: 'none',
    legend: true,
    barRadius: 2,
    gaugeStyle: 'arc',
    gaugeThickness: 'normal',
    barGaugeStyle: 'solid',
    statLayout: 'center',
    statGraphMode: 'none',
    statColorMode: 'value',
    statTextMode: 'auto',
    tableStriped: false,
    tableCellMode: 'auto',
    tableCellHeight: 'md',
    textSize: 'md',
    textAlign: 'left'
  }

  return {
    ...panel,
    type: preset.type,
    options: {
      ...options,
      ...defaults,
      ...structuredClone(preset.options)
    }
  }
}
