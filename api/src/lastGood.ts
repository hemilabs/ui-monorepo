const keyPrefix = 'last-good:'

export async function withLastGood<T>({
  fn,
  key,
  kv,
  waitUntil,
}: {
  fn: () => Promise<T>
  key: string
  kv: KVNamespace
  waitUntil: (promise: Promise<unknown>) => void
}) {
  try {
    const data = await fn()
    waitUntil(
      kv
        .put(`${keyPrefix}${key}`, JSON.stringify(data))
        .catch(function (error) {
          console.warn(`Failed to store the last good ${key}: ${error}`)
        }),
    )
    return data
  } catch (error) {
    const lastGood = await kv
      .get<T>(`${keyPrefix}${key}`, 'json')
      .catch(function (readError) {
        console.warn(`Failed to read the last good ${key}: ${readError}`)
        return null
      })
    if (lastGood === null) {
      throw error
    }
    console.warn(`Serving the last good ${key}: ${error}`)
    return lastGood
  }
}
