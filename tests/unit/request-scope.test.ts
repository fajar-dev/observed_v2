import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RequestScope } from '../../app/shared/application/request-scope'
import type { ApiRequest, RequestOptions } from '../../app/shared/application/api-request'

test('request ownership cancels active work and rejects results even when a transport ignores abort', async () => {
  let finish: (value: string) => void = () => {}

  let signal: AbortSignal | undefined
  const api: ApiRequest = {
    request: async <T>(_path: string, options?: RequestOptions) => {
      signal = options?.signal

      return (await new Promise<string>((resolve) => {
        finish = resolve
      })) as T
    }
  }
  const owner = new RequestScope(api)
  const result = owner.request<string>('example')
  owner.dispose()
  assert.equal(signal?.aborted, true)
  finish('late result')
  await assert.rejects(result, { name: 'AbortError' })
  await assert.rejects(owner.request('example'), { name: 'AbortError' })
})

test('caller cancellation remains isolated from other work in the same owner', async () => {
  const signals: AbortSignal[] = []
  const api: ApiRequest = {
    request: async <T>(_path: string, options?: RequestOptions) => {
      signals.push(options!.signal!)

      return 'ready' as T
    }
  }
  const owner = new RequestScope(api)
  const caller = new AbortController()
  assert.equal(await owner.request('one', { signal: caller.signal }), 'ready')
  caller.abort()
  assert.equal(signals[0]!.aborted, true)
  assert.equal(await owner.request('two'), 'ready')
  assert.equal(signals[1]!.aborted, false)
  owner.dispose()
  assert.equal(signals[1]!.aborted, true)
})
