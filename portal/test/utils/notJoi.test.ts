import notJoi from 'utils/notJoi'
import { describe, expect, it } from 'vitest'

const validate = (value: string) =>
  notJoi.number().positive().unsafe().validate(value)

describe('notJoi.number', function () {
  it('converts positive numbers', function () {
    expect(validate('12')).toEqual({ value: 12 })
    expect(validate('1.5')).toEqual({ value: 1.5 })
    expect(validate('.5')).toEqual({ value: 0.5 })
    expect(validate('5.')).toEqual({ value: 5 })
  })

  it('trims the value', function () {
    expect(validate(' 3 ')).toEqual({ value: 3 })
  })

  it('rejects what is not a positive number', function () {
    ;['-1', ' -1 ', 'abc', ''].forEach(function (value) {
      expect(validate(value)).toEqual({
        error: 'Must be a positive number',
        value,
      })
    })
  })

  it('rejects numbers too large to be finite', function () {
    const value = `1${'0'.repeat(400)}`
    expect(validate(value)).toEqual({ error: 'Must be a finite number', value })
  })
})
