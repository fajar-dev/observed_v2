import { defaultPanelOptions } from '#shared/domain/panel'
import type { Panel, PanelOptions } from '#shared/domain/panel'

export const calculationItems = [
  {
    label: 'Latest value',
    value: 'last'
  },
  {
    label: 'Latest non-null value',
    value: 'lastNotNull'
  },
  {
    label: 'Average',
    value: 'mean'
  },
  {
    label: 'Minimum',
    value: 'min'
  },
  {
    label: 'Maximum',
    value: 'max'
  },
  {
    label: 'Total',
    value: 'sum'
  },
  {
    label: 'Count',
    value: 'count'
  }
] satisfies {
  label: string
  value: PanelOptions['reducer']
}[]

export const unitItems = [
  {
    label: 'None',
    value: 'none'
  },
  {
    label: 'Short number',
    value: 'short'
  },
  {
    label: 'Percent (0–100)',
    value: 'percent'
  },
  {
    label: 'Percent (0–1)',
    value: 'percentRatio'
  },
  {
    label: 'Bytes (IEC)',
    value: 'bytes'
  },
  {
    label: 'Bytes (decimal)',
    value: 'decimalBytes'
  },
  {
    label: 'Bytes / second',
    value: 'bytesPerSecond'
  },
  {
    label: 'Bits / second',
    value: 'bps'
  },
  {
    label: 'Seconds',
    value: 'seconds'
  },
  {
    label: 'Milliseconds',
    value: 'milliseconds'
  },
  {
    label: 'Duration',
    value: 'dtdhms'
  },
  {
    label: 'Celsius',
    value: 'celsius'
  },
  {
    label: 'Fahrenheit',
    value: 'fahrenheit'
  },
  {
    label: 'Kelvin',
    value: 'kelvin'
  },
  {
    label: 'Hertz',
    value: 'hertz'
  },
  {
    label: 'Watts',
    value: 'watt'
  },
  {
    label: 'Volts',
    value: 'volt'
  },
  {
    label: 'Amperes',
    value: 'amp'
  },
  {
    label: 'Requests / second',
    value: 'requests'
  },
  {
    label: 'Date and time',
    value: 'dateTimeAsSystem'
  },
  {
    label: 'Custom unit',
    value: '@custom'
  }
]

export function panelFieldNames(
  columns: string[],
  rows: Record<string, unknown>[],
  options: PanelOptions
): string[] {
  return [
    ...new Set([
      ...columns,
      ...rows.flatMap(row => (typeof row._field === 'string' ? [row._field] : [])),
      ...Object.keys(options.fieldOptions ?? {}),
      ...Object.keys(options.renameFields)
    ])
  ].filter(Boolean)
}

/** Keep query display names attached to their query when list indices change. */
export function reindexQueryAliases(
  aliases: PanelOptions['queryAliases'],
  retainedIndices: number[]
) {
  if (!aliases) {
    return undefined
  }

  return Object.fromEntries(
    retainedIndices.flatMap((original, index) =>
      aliases[String(original)] === undefined ? [] : [[String(index), aliases[String(original)]!]]
    )
  )
}

/** Persist only the settings used by the selected visualization. */
export function optionsForVisualization(type: Panel['type'], options: PanelOptions): PanelOptions {
  if (type === 'image') {
    return {
      ...defaultPanelOptions(),
      imageSource: options.imageSource,
      imageAlt: options.imageAlt,
      imageFit: options.imageFit
    }
  }

  if (type === 'text') {
    return {
      ...defaultPanelOptions(),
      text: options.text
    }
  }

  return {
    ...options,
    imageSource: undefined,
    imageAlt: undefined,
    imageFit: undefined
  }
}

/** User-facing validation hides schema paths while keeping field override context. */
export function panelValidationMessage(
  issues: readonly {
    path: PropertyKey[]
    message: string
  }[]
): string {
  return issues
    .map((issue) => {
      const field =
        issue.path[0] === 'options' && issue.path[1] === 'fieldOptions' ? issue.path[2] : undefined

      return field === undefined ? issue.message : `${String(field)} · ${issue.message}`
    })
    .join(' · ')
}
