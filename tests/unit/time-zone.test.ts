import { readPublicConfiguration } from '~~/server/bootstrap/public-configuration'
import { isPublicApiRoute, isApiKeyAllowed } from '~~/server/http/access-policy'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveTimeZone, parseZonedDateTime, zonedDateTimeInput } from '#shared/utils/time-zone'
import { readTimeZone } from '~~/server/bootstrap/time-zone'
import {
  configureTimeZone,
  formatDateTime,
  formatDate,
  formatTime
} from '../../app/shared/utils/date-time'

test('environment time zone defaults to UTC and validates named zones', () => {
  assert.equal(readTimeZone({}), 'UTC')
  assert.equal(resolveTimeZone('  '), 'UTC')
  assert.equal(readTimeZone({ OBSERVE_TIMEZONE: ' Asia/Jakarta ' }), 'Asia/Jakarta')
  assert.throws(() => readTimeZone({ OBSERVE_TIMEZONE: 'Invalid/Zone' }), /OBSERVE_TIMEZONE/)
})

test('absolute ranges round trip independently of the browser zone and cross dates', () => {
  const instant = '2026-11-24T18:42:15.000Z'

  for (const zone of [
    'UTC',
    'Asia/Jakarta',
    'Asia/Kathmandu',
    'America/New_York',
    'Pacific/Kiritimati'
  ]) {
    assert.equal(parseZonedDateTime(zonedDateTimeInput(instant, zone), zone), Date.parse(instant))
  }

  assert.equal(zonedDateTimeInput(instant, 'Asia/Jakarta'), '2026-11-25T01:42:15')
  assert.equal(
    parseZonedDateTime('2026-11-25T01:42', 'Asia/Jakarta'),
    Date.parse('2026-11-24T18:42:00Z')
  )

  for (const value of ['', '2026-02-30T12:00', 'not-a-date']) {
    assert.ok(Number.isNaN(parseZonedDateTime(value, 'UTC')))
  }
})

test('DST gaps are rejected and repeated wall times use the earlier instant', () => {
  assert.ok(Number.isNaN(parseZonedDateTime('2026-03-08T02:30', 'America/New_York')))
  assert.equal(
    parseZonedDateTime('2026-11-01T01:30', 'America/New_York'),
    Date.parse('2026-11-01T05:30:00Z')
  )
})

test('UI dates, tables, and time labels use the configured zone', () => {
  const value = '2026-11-24T18:42:00Z'

  try {
    configureTimeZone('Asia/Jakarta')
    assert.equal(
      formatDateTime(value),
      new Date(value).toLocaleString('en', { timeZone: 'Asia/Jakarta' })
    )
    assert.equal(
      formatDate(value),
      new Date(value).toLocaleDateString('en', { timeZone: 'Asia/Jakarta' })
    )
    assert.equal(
      formatTime(value),
      new Date(value).toLocaleTimeString('en', { timeZone: 'Asia/Jakarta' })
    )
  } finally {
    configureTimeZone('UTC')
  }
})

test('public configuration exposes presentation settings only and stays outside authentication', () => {
  assert.deepEqual(readPublicConfiguration({}), {
    company: 'AMTI',
    timeZone: 'UTC'
  })
  assert.deepEqual(
    readPublicConfiguration({
      APP_COMPANY: ' Example Company ',
      OBSERVE_TIMEZONE: 'Asia/Jakarta',
      APP_API_KEY: 'private-test-key',
      DATABASE_URL: 'private-test-database',
      OBSERVE_SECRET_KEY: 'private-test-secret'
    }),
    {
      company: 'Example Company',
      timeZone: 'Asia/Jakarta'
    }
  )
  assert.equal(isPublicApiRoute('config', 'GET'), true)
  assert.equal(isPublicApiRoute('config', 'POST'), false)
  assert.equal(isPublicApiRoute('auth/time-zone', 'GET'), false)
  assert.equal(isApiKeyAllowed('config', 'GET'), true)
})
