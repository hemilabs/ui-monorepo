import { createSlidingTransactionList } from 'utils/sync-history/slidingTransactionList'
import { describe, expect, it, vi } from 'vitest'

type Transaction = { txId: string }

const a = { txId: 'a' }
const b = { txId: 'b' }
const c = { txId: 'c' }

const txIdGetter = (transactions: Transaction[]) => transactions.at(-1)!.txId

const createList = function (batches: Transaction[][]) {
  const getTransactionsBatch = vi.fn()
  batches.forEach(batch => getTransactionsBatch.mockResolvedValueOnce(batch))
  const processTransactions = vi.fn().mockResolvedValue(undefined)
  const list = createSlidingTransactionList({
    getTransactionsBatch,
    pivotTxId: 'start',
    processTransactions,
    txIdGetter,
  })
  return { getTransactionsBatch, list, processTransactions }
}

describe('createSlidingTransactionList', function () {
  it('fetches each batch from the end of the previous one', async function () {
    const { getTransactionsBatch, list } = createList([[a, b], [c], []])

    await list.run()

    expect(getTransactionsBatch.mock.calls).toEqual([['start'], ['b'], ['c']])
  })

  it('processes each batch with the new pivot', async function () {
    const { list, processTransactions } = createList([[a, b], [c], []])

    await list.run()

    expect(processTransactions.mock.calls).toEqual([
      [[a, b], 'b'],
      [[c], 'c'],
      [[], undefined],
    ])
  })

  it('stops after a first empty batch', async function () {
    const { getTransactionsBatch, list, processTransactions } = createList([[]])

    await list.run()

    expect(getTransactionsBatch).toHaveBeenCalledOnce()
    expect(processTransactions).toHaveBeenCalledExactlyOnceWith([], undefined)
  })

  it('waits for a batch to be processed before fetching the next', async function () {
    const events: string[] = []
    const getTransactionsBatch = vi
      .fn()
      .mockImplementationOnce(async function () {
        events.push('get')
        return [a]
      })
      .mockImplementationOnce(async function () {
        events.push('get')
        return []
      })
    const processTransactions = async function () {
      await new Promise(resolve => setTimeout(resolve, 0))
      events.push('process')
    }

    await createSlidingTransactionList({
      getTransactionsBatch,
      pivotTxId: undefined,
      processTransactions,
      txIdGetter,
    }).run()

    expect(events).toEqual(['get', 'process', 'get', 'process'])
  })

  it('fetches nothing until run is called', function () {
    const { getTransactionsBatch } = createList([[a]])

    expect(getTransactionsBatch).not.toHaveBeenCalled()
  })
})
