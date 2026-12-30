import { describe, expect, it } from 'vitest'

import { sentryPrivacyOptions } from '../../index.ts'
import event from '../fixtures/sentryEvent.json'

describe('real portal backend event', function () {
  it('removes synthetic addresses, IPs and Cloudflare headers', function () {
    const sensitiveValues = [
      '0xabCDeF0123456789AbcdEf0123456789aBCDEF01',
      '2001:db8::1',
      '10.0.0.1',
      'cf-',
    ]
    const original = JSON.stringify(event)
    const result = sentryPrivacyOptions.beforeSend(event)
    const scrubbed = JSON.stringify(result)

    sensitiveValues.forEach(function (value) {
      expect(original).toContain(value)
      expect(scrubbed).not.toContain(value)
    })
    expect(result.transaction).toBe(
      'GET /subgraphs/743111/withdrawals/<address>/btc',
    )
    expect(result.request?.url).toBe(
      'https://portal-api.hemi.xyz/subgraphs/743111/withdrawals/<address>/btc',
    )
  })
})
