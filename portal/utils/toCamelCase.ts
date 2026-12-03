const toCamelKey = (key: string) =>
  key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase())

export const toCamelCase = function (value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(toCamelCase)
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        toCamelKey(key),
        toCamelCase(val),
      ]),
    )
  }
  return value
}
