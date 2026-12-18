/* eslint-disable camelcase -- Sentry event fields use snake_case */
import { describe, expect, it } from 'vitest'

import { nodeSentryOptions } from '../index.ts'

const address = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
const hash = '88df016429689c079f3b2f6ad39fa052532c56795b733da78a91ebe6a713944b'
const ip = '203.0.113.42'
const header = 'synthetic-cloudflare-header'

describe('nodeSentryOptions', function () {
  it('removes private request data and scrubs an event', function () {
    const event = {
      exception: { values: [{ value: `failure ${address} ${hash}` }] },
      request: {
        cookies: { session: header },
        data: header,
        headers: { 'cf-connecting-ip': ip, 'cf-ray': header },
        query_string: `ip=${ip}`,
        url: `https://api.example/subgraphs/1/deposits/${address}?ip=${ip}`,
      },
      sdkProcessingMetadata: {
        normalizedRequest: { headers: { 'cf-connecting-ip': ip } },
      },
      user: { ip_address: ip },
    }

    const result = nodeSentryOptions.beforeSend(event)
    expect(result.sdkProcessingMetadata).toBe(event.sdkProcessingMetadata)
    const { sdkProcessingMetadata: _metadata, ...sentEvent } = result
    const serialized = JSON.stringify(sentEvent)
    ;[address, hash, ip, header, 'cf-connecting-ip', 'cf-ray'].forEach(value =>
      expect(serialized).not.toContain(value),
    )
    expect(result.request?.url).toBe(
      'https://api.example/subgraphs/1/deposits/<address>',
    )
    expect(result.exception?.values?.[0]?.value).toBe(
      'failure <address> <hash>',
    )
  })

  it('preserves metadata used for the envelope trace', function () {
    const sdkProcessingMetadata = {
      dynamicSamplingContext: {
        public_key: 'public',
        trace_id: '0123456789abcdef0123456789abcdef',
      },
    }

    expect(nodeSentryOptions.beforeSend({ sdkProcessingMetadata })).toEqual({
      sdkProcessingMetadata,
    })
  })

  it('scrubs breadcrumbs', function () {
    expect(nodeSentryOptions.beforeBreadcrumb({ message: address })).toEqual({
      message: '<address>',
    })
  })

  it('scrubs logs', function () {
    expect(
      nodeSentryOptions.beforeSendLog({
        attributes: { address },
        level: 'error',
        message: `failed ${hash}`,
      }),
    ).toEqual({
      attributes: { address: '<address>' },
      level: 'error',
      message: 'failed <hash>',
    })
  })
})
