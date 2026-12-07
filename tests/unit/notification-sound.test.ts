import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NotificationSound } from '~/features/notifications/infrastructure/notification-sound'

function audio() {
  const nodes: {
    starts: number
    stops: number
    disconnected: boolean
  }[] = []
  const context = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    async resume() {
      this.state = 'running'
    },
    async close() {
      this.state = 'closed'
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {}
        },
        connect() {},
        disconnect() {}
      }
    },
    createOscillator() {
      const node = {
        starts: 0,
        stops: 0,
        disconnected: false,
        frequency: { setValueAtTime() {} },
        onended: null,
        connect() {},
        start() {
          this.starts++
        },
        stop() {
          this.stops++
        },
        disconnect() {
          this.disconnected = true
        }
      }
      nodes.push(node)

      return node
    }
  }

  return {
    context,
    nodes,
    factory: () => context as unknown as AudioContext
  }
}

test('sound never initializes audio or queues an event before a user interaction unlocks it', async () => {
  const { factory, nodes } = audio()
  let initialized = 0
  const sound = new NotificationSound(() => {
    initialized++

    return factory()
  })
  assert.equal(sound.play(), false)
  assert.equal(initialized, 0)
  assert.equal(await sound.unlock(), true)
  assert.equal(nodes.length, 0, 'Unlock must not replay the dropped event')
  assert.equal(sound.play(), true)
  assert.ok(nodes.every(node => node.starts === 1))
  sound.dispose()
})

test('notification bursts coalesce and mute or sign-out stops scheduled audio and releases the context', async () => {
  const { factory, context, nodes } = audio()
  const sound = new NotificationSound(factory)
  await sound.unlock()
  assert.equal(sound.play(), true)
  const first = nodes.length
  assert.equal(sound.play(), false)
  assert.equal(nodes.length, first)
  context.currentTime = 1
  assert.equal(sound.play(), true)
  assert.equal(nodes.length, first * 2)
  sound.dispose()
  assert.ok(nodes.every(node => node.stops >= 1 && node.disconnected))
  assert.equal(context.state, 'closed')
  assert.equal(sound.play(), false)
})

test('unsupported or denied browser audio remains silent without throwing', async () => {
  const unsupported = new NotificationSound(() => undefined)
  assert.equal(await unsupported.preview(), false)
  const denied = new NotificationSound(() => {
    throw new Error('Audio unavailable')
  })
  assert.equal(await denied.unlock(), false)
  assert.equal(denied.play(), false)
  const { factory, context } = audio()
  context.resume = async () => {
    throw new Error('Autoplay blocked')
  }

  const blocked = new NotificationSound(factory)
  assert.equal(await blocked.preview(), false)
  blocked.dispose()
})

test('a pending browser resume cannot play after the notification lifecycle has ended', async () => {
  const { factory, context, nodes } = audio()
  let resume!: () => void
  context.resume = () =>
    new Promise<void>((resolve) => {
      resume = resolve
    })
  const sound = new NotificationSound(factory)
  const preview = sound.preview()
  sound.dispose()
  context.state = 'running'
  resume()
  assert.equal(await preview, false)
  assert.equal(nodes.length, 0)
})
