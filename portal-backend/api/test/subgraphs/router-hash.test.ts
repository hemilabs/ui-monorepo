import express from 'express'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSubgraphsRouter } from '../../src/subgraphs/router.ts'

let baseUrl: string
let server: ReturnType<typeof createServer>

beforeAll(async function () {
  const app = express()
  app.use('/subgraphs', createSubgraphsRouter())
  // the app-level 404 handler for paths that fall through, as in server.ts
  app.use(function (req, res) {
    res.status(404).json({ error: 'not found' })
  })

  server = createServer(app)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  baseUrl = `http://127.0.0.1:${port}`
})

afterAll(async function () {
  await new Promise<void>((resolve, reject) =>
    server.close(error => (error ? reject(error) : resolve())),
  )
})

describe('subgraph routes with a hash', function () {
  it('answers 400 for a malformed BTC deposit transaction id', async function () {
    const response = await fetch(`${baseUrl}/subgraphs/43111/deposits/xyz/btc`)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'hash must be a 64 character hexadecimal string',
    })
  })

  it('answers 400 for a malformed hashed withdrawal hash', async function () {
    const response = await fetch(`${baseUrl}/subgraphs/1/hashedWithdrawals/xyz`)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'hash must be 0x followed by 64 hexadecimal characters',
    })
  })

  it('does not answer 400 for a well-formed hashed withdrawal hash', async function () {
    const response = await fetch(
      `${baseUrl}/subgraphs/1/hashedWithdrawals/0x${'a'.repeat(64)}`,
    )

    expect(response.status).not.toBe(400)
  })
})
