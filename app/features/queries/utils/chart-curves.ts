import type { ChartCurve } from '@tanstack/charts'

type Points = readonly (readonly [number, number])[]

/** Stepped lines change value before or after the next sample rather than at its midpoint. */
export function stepCurve(mode: 'stepBefore' | 'stepAfter'): ChartCurve {
  function line(points: Points, reverse = false) {
    const first = points[0]

    if (!first) {
      return ''
    }

    const before = (mode === 'stepBefore') !== reverse

    return (
      `M${first[0]},${first[1]}`
      + points
        .slice(1)
        .map(([x, y], index) => {
          const previous = points[index]!

          return before ? `L${previous[0]},${y}L${x},${y}` : `L${x},${previous[1]}L${x},${y}`
        })
        .join('')
    )
  }

  return {
    line,
    area: (top, bottom) => {
      if (!top.length || !bottom.length) {
        return ''
      }

      return line(top) + line([...bottom].reverse(), true).replace(/^M/, 'L') + 'Z'
    }
  }
}
