import type { PanelOptions } from '../domain/panel'

type Rule = PanelOptions['thresholds'][number]
export interface ThresholdBand {
  gt?: number
  gte?: number
  lt?: number
  lte?: number
  value?: number
  color: string
}

/** Legacy starting bounds were numeric-ordered; explicit operator rules use authored priority. */
export function orderedThresholdRules(rules: Rule[]): Rule[] {
  const valid = rules.filter(rule => Number.isFinite(rule.value))

  return valid.some(rule => rule.operator) ? valid : valid.sort((a, b) => a.value - b.value)
}

export function thresholdRuleMatches(value: number, rule: Rule) {
  switch (rule.operator ?? 'gte') {
    case 'gt':
      return value > rule.value
    case 'lt':
      return value < rule.value
    case 'lte':
      return value <= rule.value
    default:
      return value >= rule.value
  }
}

export function thresholdRuleColor(value: number, rules: Rule[], baseColor: string) {
  return orderedThresholdRules(rules).reduce(
    (color, rule) => (thresholdRuleMatches(value, rule) ? rule.color : color),
    baseColor
  )
}

/** Disjoint intervals and exact boundaries keep strict comparisons consistent with metric colors. */
export function thresholdRuleBands(rules: Rule[], baseColor: string): ThresholdBand[] {
  const ordered = orderedThresholdRules(rules)

  if (!ordered.length) {
    return []
  }

  const boundaries = [...new Set(ordered.map(rule => rule.value))].sort((a, b) => a - b)
  const intervalColor = (low: number, high: number) =>
    ordered.reduce((color, rule) => {
      const matches = ['gt', 'gte'].includes(rule.operator ?? 'gte')
        ? rule.value <= low
        : rule.value >= high

      return matches ? rule.color : color
    }, baseColor)
  const pieces: ThresholdBand[] = [
    {
      lt: boundaries[0]!,
      color: intervalColor(-Infinity, boundaries[0]!)
    }
  ]

  for (const [index, value] of boundaries.entries()) {
    pieces.push({
      value,
      color: thresholdRuleColor(value, ordered, baseColor)
    })
    const next = boundaries[index + 1]
    pieces.push({
      gt: value,
      ...(next === undefined ? {} : { lt: next }),
      color: intervalColor(value, next ?? Infinity)
    })
  }

  const merged: ThresholdBand[] = []

  for (const piece of pieces) {
    const previous = merged.at(-1)

    if (!previous || previous.color !== piece.color) {
      merged.push({ ...piece })
      continue
    }

    if (previous.value !== undefined) {
      previous.gte = previous.value
      delete previous.value
    }

    delete previous.lt
    delete previous.lte

    if (piece.value !== undefined) {
      previous.lte = piece.value
    } else if (piece.lt !== undefined) {
      previous.lt = piece.lt
    }
  }

  return merged
}
