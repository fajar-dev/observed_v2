/** Observe native drawing operations without exposing application internals to tests. */
export async function observeCanvasCharts(context) {
  await context.addInitScript(() => {
    const readings = new WeakMap()
    const get = (canvas) => {
      if (!readings.has(canvas)) {
        readings.set(canvas, {
          strokes: [],
          texts: [],
          clips: 0,
          rects: [],
          path: []
        })
      }

      return readings.get(canvas)
    }

    for (const method of [
      'stroke',
      'fillText',
      'clip',
      'rect',
      'clearRect',
      'beginPath',
      'moveTo',
      'lineTo',
      'quadraticCurveTo',
      'bezierCurveTo',
      'fill'
    ]) {
      const original = CanvasRenderingContext2D.prototype[method]
      CanvasRenderingContext2D.prototype[method] = function (...args) {
        const reading = get(this.canvas)

        if (method === 'clearRect' && args[0] === 0 && args[1] === 0) {
          reading.texts = []
          reading.strokes = []
          reading.clips = 0
          reading.rects = []
        }

        if (method === 'clip') {
          reading.clips++
        }

        if (method === 'stroke' && reading.strokes.length < 1000) {
          reading.strokes.push(this.lineWidth)
        }

        if (method === 'beginPath') {
          reading.path = []
        }

        const transform = this.getTransform()
        const ratio = this.canvas.width / (this.canvas.clientWidth || this.canvas.width)

        if (
          ['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo'].includes(method)
          && reading.path.length < 40
        ) {
          for (let index = 0; index < args.length; index += 2) {
            reading.path.push({
              x: (args[index] * transform.a + transform.e) / ratio,
              y: (args[index + 1] * transform.d + transform.f) / ratio
            })
          }
        }

        if (method === 'fill' && reading.path.length && reading.rects.length < 2000) {
          const xs = reading.path.map(point => point.x)
          const ys = reading.path.map(point => point.y)
          reading.rects.push({
            x: Math.min(...xs),
            y: Math.min(...ys),
            width: Math.max(...xs) - Math.min(...xs),
            height: Math.max(...ys) - Math.min(...ys)
          })
        }

        if (method === 'rect' && reading.rects.length < 2000) {
          reading.rects.push({
            x: (args[0] * transform.a + transform.e) / ratio,
            y: (args[1] * transform.d + transform.f) / ratio,
            width: (args[2] * transform.a) / ratio,
            height: (args[3] * transform.d) / ratio
          })
        }

        if (method === 'fillText' && reading.texts.length < 1000) {
          const width = (this.measureText(String(args[0])).width * transform.a) / ratio
          let x = (args[1] * transform.a + args[2] * transform.c + transform.e) / ratio

          if (this.textAlign === 'center') {
            x -= width / 2
          }

          if (this.textAlign === 'right' || this.textAlign === 'end') {
            x -= width
          }

          reading.texts.push({
            text: String(args[0]),
            x,
            width
          })
        }

        return original.apply(this, args)
      }
    }

    window.canvasChartReading = canvas => readings.get(canvas)
  })
}
