import { prepareChartData } from '../application/chart-data'
import type { ChartDataInput } from '../application/chart-data'

self.onmessage = (event: MessageEvent<ChartDataInput>) => {
  try {
    const series = prepareChartData(event.data)
    self.postMessage({ series }, { transfer: series.map(item => item.coordinates.buffer) })
  } catch {
    self.postMessage({ error: true })
  }
}
