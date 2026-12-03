import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LatestRequest } from '~~/app/shared/application/latest-request'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((complete, fail) => {
    resolve = complete
    reject = fail
  })

  return {
    promise,
    resolve,
    reject
  }
}

test('latest request aborts superseded work and ignores both stale results and failures', async () => {
  const request = new LatestRequest()
  const old = deferred<string>()
  let oldSignal: AbortSignal | undefined
  const first = request.run((signal) => {
    oldSignal = signal

    return old.promise
  })
  const current = deferred<string>()
  const second = request.run(() => current.promise)
  assert.equal(oldSignal?.aborted, true)
  old.reject(new Error('Stale failure'))
  assert.equal(await first, undefined)
  assert.equal(request.running, true)
  current.resolve('Current result')
  assert.equal(await second, 'Current result')
  assert.equal(request.running, false)
})

test('latest request cancels on dismissal and propagates current failures', async () => {
  const request = new LatestRequest()
  const pending = deferred<string>()
  const result = request.run(() => pending.promise)
  request.cancel()
  pending.resolve('Dismissed result')
  assert.equal(await result, undefined)
  assert.equal(request.running, false)
  const failure = new Error('Current failure')
  await assert.rejects(
    request.run(async () => {
      throw failure
    }),
    error => error === failure
  )
  assert.equal(request.running, false)
})
