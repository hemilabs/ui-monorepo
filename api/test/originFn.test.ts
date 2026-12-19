import { describe, expect, it } from 'vitest'

import { createOriginFn } from '../src/originFn.ts'

const originFn = createOriginFn('https://hemi.xyz,https://*.hemi.xyz')

describe('createOriginFn', function () {
  it.each([
    ['an exact origin', 'https://hemi.xyz'],
    ['an origin that matches a glob', 'https://staging.hemi.xyz'],
    [
      'an origin that matches a glob with many subdomains',
      'https://a.b.hemi.xyz',
    ],
  ])('allows %s', function (_, origin) {
    expect(originFn(origin)).toBe(origin)
  })

  it.each([
    ['an unknown origin', 'https://evil.com'],
    [
      'an origin that only starts with an allowed one',
      'https://hemi.xyz.evil.com',
    ],
    [
      'an origin that matches the glob without its dot',
      'https://staginghemi.xyz',
    ],
    ['an origin that ends after the glob match', 'https://a.hemi.xyz.evil.com'],
    ['an empty origin', ''],
  ])('refuses %s', function (_, origin) {
    expect(originFn(origin)).toBeNull()
  })
})
