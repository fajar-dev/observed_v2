import type { AlertRuleInput, AlertEvaluation } from '#shared/domain/alert-rule'
import type { QueryResponse, QueryRequest } from '#shared/domain/query'
import { latestReading } from '#shared/utils/data-availability'
import { ApplicationError } from '~~/server/domain/application-error'
import { evaluateThreshold } from './evaluate-threshold'

/** The availability check always queries the timeout window ending at evaluation time. */
export function alertQuery(
  input: Omit<AlertRuleInput, 'name' | 'enabled' | 'emailRecipients' | 'smtpAccountId'>,
  time: string
): QueryRequest {
  if (input.condition !== 'no_data') {
    return input
  }

  if (
    !input.noDataFor
    || !Number.isInteger(input.noDataFor)
    || input.noDataFor < 30
    || input.noDataFor > 2592000
  ) {
    throw new ApplicationError({
      statusCode: 422,
      statusMessage: 'Set a no-data duration from 30 to 2,592,000 seconds.'
    })
  }

  if (!/v\.timeRangeStart\b|\$timeFilter\b|\$__timeFilter\(\)|\$\{?__from\b/.test(input.query)) {
    throw new ApplicationError({
      statusCode: 422,
      statusMessage:
        'No-data checks require time range macros: v.timeRangeStart for Flux or $timeFilter for InfluxQL.'
    })
  }

  return {
    ...input,
    from: new Date(Date.parse(time) - input.noDataFor! * 1000).toISOString(),
    to: time
  }
}

export function evaluateAlertCondition(
  rule: Omit<AlertRuleInput, 'name' | 'enabled' | 'emailRecipients' | 'smtpAccountId'>,
  result: QueryResponse,
  time: string
): AlertEvaluation {
  if (rule.condition !== 'no_data') {
    return evaluateThreshold(rule, result, time)
  }

  const base = {
    time,
    value: null,
    condition: 'no_data' as const,
    lastSeen: null
  }

  if (result.truncated) {
    return {
      ...base,
      state: 'error',
      message: 'Query exceeded 5,000 rows. Narrow the query or select the latest reading.'
    }
  }

  const reading = latestReading(result, rule, Date.parse(time))

  if (reading.invalid) {
    return {
      ...base,
      state: 'error',
      message:
        'Return numeric readings with valid sample timestamps. Check the selected fields and source clock.'
    }
  }

  const age =
    reading.latest === null ? null : Math.max(0, (Date.parse(time) - reading.latest) / 1000)

  return {
    ...base,
    value: age,
    lastSeen: reading.latest === null ? null : new Date(reading.latest).toISOString(),
    state: age === null || age >= rule.noDataFor! ? 'firing' : 'normal'
  }
}
