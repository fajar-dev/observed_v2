import { QueryStreamDecoder } from '../infrastructure/query-stream-decoder'

const decoder = new QueryStreamDecoder()
self.onmessage = (
  event: MessageEvent<{
    bytes?: Uint8Array
    finish?: boolean
  }>
) => {
  try {
    if (event.data.finish) {
      self.postMessage({
        result: decoder.finish(),
        preview: decoder.preview()
      })
    } else {
      const previous = decoder.preview()
      const blocks = decoder.push(event.data.bytes!)
      self.postMessage(
        {
          blocks,
          preview: decoder.preview() !== previous ? decoder.preview() : undefined
        },
        { transfer: blocks.map(block => block.bytes.buffer) }
      )
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Query decoding failed' })
  }
}
