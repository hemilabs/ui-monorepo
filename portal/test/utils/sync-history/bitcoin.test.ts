import { bitcoinMainnet } from 'btc-wallet/chains'
import { bitcoinTunnelManagerAbi } from 'hemi-viem/contracts'
import { hemiMainnet } from 'networks/hemiMainnet'
import {
  BtcDepositStatus,
  BtcWithdrawStatus,
  MessageDirection,
} from 'types/tunnel'
import { createBtcApi } from 'utils/btcApi'
import {
  getBitcoinDepositFee,
  getHemiStatusOfBtcDeposit,
  getHemiStatusOfBtcWithdrawal,
} from 'utils/hemi'
import { getVaultHistoricVaultIndexes } from 'utils/hemiClientExtraActions'
import {
  getBitcoinCustodyAddress,
  getVaultAddressByIndex,
} from 'utils/hemiMemoized'
import { getNativeToken } from 'utils/nativeToken'
import {
  getBtcDepositInfo,
  getBtcWithdrawals,
  getLastIndexedBlock,
} from 'utils/subgraph'
import { createBitcoinSync } from 'utils/sync-history/bitcoin'
import { encodeFunctionData, toHex } from 'viem'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { hemiClient } = vi.hoisted(() => ({
  hemiClient: { getTransaction: vi.fn() },
}))

vi.mock('utils/btcApi', () => ({
  createBtcApi: vi.fn(),
  mapBitcoinNetwork: (network: string) => network,
}))
vi.mock('utils/chainClients', () => ({
  getPublicClient: () => hemiClient,
}))
vi.mock('utils/hemi', async importOriginal => ({
  ...(await importOriginal()),
  getBitcoinDepositFee: vi.fn(),
  getHemiStatusOfBtcDeposit: vi.fn(),
  getHemiStatusOfBtcWithdrawal: vi.fn(),
}))
vi.mock('utils/hemiClientExtraActions', () => ({
  getVaultHistoricVaultIndexes: vi.fn(),
}))
vi.mock('utils/hemiMemoized', () => ({
  getBitcoinCustodyAddress: vi.fn(),
  getVaultAddressByIndex: vi.fn(),
}))
vi.mock('utils/subgraph', () => ({
  getBtcDepositInfo: vi.fn(),
  getBtcWithdrawals: vi.fn(),
  getLastIndexedBlock: vi.fn(),
}))

const hemiAddress = '0x1234567890123456789012345678901234567890'
const opReturnOf = (address: string) =>
  `OP_RETURN OP_PUSHBYTES_40 ${toHex(address.toUpperCase().slice(2)).slice(2)}`

const custodyOf = (vaultIndex: number) => `bc1custody${vaultIndex}`
const blockTime = 1_700_000_000

const transaction = function (
  txId: string,
  {
    confirmed = true,
    custody = custodyOf(1),
    opReturn = opReturnOf(hemiAddress),
    value = 10_000,
  }: {
    confirmed?: boolean
    custody?: string
    opReturn?: string | null
    value?: number
  } = {},
) {
  const vout = [
    { scriptpubkeyAddress: custody, scriptpubkeyType: 'v0_p2wpkh', value },
    {
      scriptpubkeyAddress: 'bc1change',
      scriptpubkeyType: 'v0_p2wpkh',
      value: 5,
    },
  ]
  if (opReturn) {
    vout.push({
      scriptpubkeyAsm: opReturn,
      scriptpubkeyType: 'op_return',
      value: 0,
    })
  }
  return {
    status: confirmed ? { blockTime, confirmed } : { confirmed },
    txId,
    vin: [{ prevout: { scriptpubkeyAddress: 'bc1sender' } }],
    vout,
  }
}

const emptyDepositsSyncInfo = {
  fromKnownTx: undefined,
  hasSyncToMinTx: false,
  iterationVault: undefined,
  toKnownTx: undefined,
  txPivot: undefined,
}

const getAddressTransactions = vi.fn()

const createSync = function ({
  batches = {},
  depositsSyncInfo = emptyDepositsSyncInfo,
  vaults = [1],
  withdrawalsSyncInfo = { chunkIndex: 0, fromBlock: 60 },
}: {
  batches?: Record<string, ReturnType<typeof transaction>[][]>
  depositsSyncInfo?: Partial<typeof emptyDepositsSyncInfo>
  vaults?: number[]
  withdrawalsSyncInfo?: { chunkIndex: number; fromBlock?: number }
} = {}) {
  const queues = Object.fromEntries(
    Object.entries(batches).map(([custody, list]) => [custody, [...list]]),
  )
  getAddressTransactions.mockImplementation(
    async (custody: string) => queues[custody]?.shift() ?? [],
  )
  vi.mocked(createBtcApi).mockReturnValue({ getAddressTransactions })
  vi.mocked(getVaultHistoricVaultIndexes).mockResolvedValue(vaults)
  vi.mocked(getVaultAddressByIndex).mockImplementation(
    async (_, vaultIndex) => `0xvault${vaultIndex}`,
  )
  vi.mocked(getBitcoinCustodyAddress).mockImplementation(
    async (_, vaultAddress) => custodyOf(Number(vaultAddress.slice(7))),
  )
  vi.mocked(getLastIndexedBlock).mockResolvedValue(2000)

  const saveHistory = vi.fn()
  const { syncHistory } = createBitcoinSync({
    address: hemiAddress,
    debug: vi.fn(),
    depositsSyncInfo: { ...emptyDepositsSyncInfo, ...depositsSyncInfo },
    l1Chain: { id: bitcoinMainnet.id },
    l2Chain: { id: hemiMainnet.id },
    saveHistory,
    withdrawalsSyncInfo,
  })
  const run = async function () {
    const sync = syncHistory()
    sync.catch(() => undefined)
    await vi.runAllTimersAsync()
    return sync
  }
  return { run, saveHistory, syncHistory }
}

const savedOf = (saveHistory, type: string) =>
  saveHistory.mock.calls
    .map(([action]) => action)
    .filter(action => action.type === type)
    .map(({ payload }) => payload)

const depositIdsOf = saveHistory =>
  savedOf(saveHistory, 'sync-deposits').flatMap(({ content }) =>
    content.map(({ transactionHash }) => transactionHash),
  )

const syncInfoOf = saveHistory =>
  savedOf(saveHistory, 'sync-deposits').map(
    ({ fromKnownTx, hasSyncToMinTx, iterationVault, toKnownTx, txPivot }) => ({
      fromKnownTx,
      hasSyncToMinTx,
      iterationVault,
      toKnownTx,
      txPivot,
    }),
  )

const afterTxIdsOf = () =>
  getAddressTransactions.mock.calls.map(([custody, options]) => [
    custody,
    options?.afterTxId,
  ])

beforeEach(function () {
  vi.useFakeTimers()
  vi.mocked(getBtcDepositInfo).mockResolvedValue(null)
  vi.mocked(getBitcoinDepositFee).mockResolvedValue(BigInt(100))
  vi.mocked(getHemiStatusOfBtcDeposit).mockResolvedValue(
    BtcDepositStatus.BTC_TX_CONFIRMED,
  )
  vi.mocked(getHemiStatusOfBtcWithdrawal).mockResolvedValue(
    BtcWithdrawStatus.WITHDRAWAL_SUCCEEDED,
  )
  vi.mocked(getBtcWithdrawals).mockResolvedValue([])
})

afterEach(function () {
  vi.useRealTimers()
})

describe('createBitcoinSync', function () {
  describe('deposits', function () {
    it('only keeps transactions to the custody address with this address in OP_RETURN', async function () {
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [
            [
              transaction('deposit'),
              transaction('no-op-return', { opReturn: null }),
              transaction('other-address', {
                opReturn: opReturnOf(
                  '0x9999999999999999999999999999999999999999',
                ),
              }),
              transaction('other-receiver', { custody: 'bc1other' }),
            ],
          ],
        },
      })

      await run()

      expect(depositIdsOf(saveHistory)).toEqual(['deposit'])
    })

    it('takes the amount from the subgraph, then from the vault fee, then the gross amount', async function () {
      vi.mocked(getBtcDepositInfo).mockImplementation(
        async ({ depositTxId }) =>
          depositTxId === 'indexed' ? { netSatsAfterFee: '9000' } : null,
      )
      vi.mocked(getBitcoinDepositFee).mockImplementation(async ({ amount }) =>
        amount === BigInt(30_000)
          ? Promise.reject(new Error('fee unavailable'))
          : BigInt(100),
      )
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [
            [
              transaction('indexed'),
              transaction('not-indexed', { value: 20_000 }),
              transaction('no-fee', { value: 30_000 }),
            ],
          ],
        },
      })

      await run()

      expect(
        savedOf(saveHistory, 'sync-deposits')[0].content.map(
          ({ amount, grossAmount, transactionHash }) => ({
            amount,
            grossAmount,
            transactionHash,
          }),
        ),
      ).toEqual([
        { amount: '9000', grossAmount: '10000', transactionHash: 'indexed' },
        {
          amount: '19900',
          grossAmount: '20000',
          transactionHash: 'not-indexed',
        },
        { amount: '30000', grossAmount: '30000', transactionHash: 'no-fee' },
      ])
    })

    it('falls back to the vault fee when the subgraph lookup fails', async function () {
      vi.mocked(getBtcDepositInfo).mockRejectedValue(new Error('down'))
      const { run, saveHistory } = createSync({
        batches: { [custodyOf(1)]: [[transaction('deposit')]] },
      })

      await run()

      expect(savedOf(saveHistory, 'sync-deposits')[0].content[0].amount).toBe(
        '9900',
      )
    })

    it('marks unconfirmed deposits as pending without asking Hemi', async function () {
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [
            [
              transaction('confirmed'),
              transaction('unconfirmed', { confirmed: false }),
            ],
          ],
        },
      })

      await run()

      expect(
        savedOf(saveHistory, 'sync-deposits')[0].content.map(
          ({ status, timestamp }) => ({ status, timestamp }),
        ),
      ).toEqual([
        { status: BtcDepositStatus.BTC_TX_CONFIRMED, timestamp: blockTime },
        { status: BtcDepositStatus.BTC_TX_PENDING, timestamp: undefined },
      ])
      expect(getHemiStatusOfBtcDeposit).toHaveBeenCalledExactlyOnceWith({
        deposit: expect.objectContaining({ transactionHash: 'confirmed' }),
        hemiClient,
        vaultAddress: '0xvault1',
      })
    })

    it('builds the deposit from the transaction', async function () {
      const btc = getNativeToken(bitcoinMainnet.id)
      const { run, saveHistory } = createSync({
        batches: { [custodyOf(1)]: [[transaction('deposit')]] },
      })

      await run()

      expect(savedOf(saveHistory, 'sync-deposits')[0].chainId).toBe(
        bitcoinMainnet.id,
      )
      expect(savedOf(saveHistory, 'sync-deposits')[0].content).toEqual([
        {
          amount: '9900',
          direction: MessageDirection.L1_TO_L2,
          from: 'bc1sender',
          grossAmount: '10000',
          l1ChainId: bitcoinMainnet.id,
          l1Token: btc.address,
          l2ChainId: hemiMainnet.id,
          l2Token: btc.extensions.bridgeInfo[hemiMainnet.id].tokenAddress,
          status: BtcDepositStatus.BTC_TX_CONFIRMED,
          timestamp: blockTime,
          to: custodyOf(1),
          transactionHash: 'deposit',
          vaultIndex: 1,
        },
      ])
    })

    it('pages from the last transaction and saves where to resume', async function () {
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [[transaction('newest'), transaction('older')], []],
        },
      })

      await run()

      expect(afterTxIdsOf()).toEqual([
        [custodyOf(1), undefined],
        [custodyOf(1), 'older'],
      ])
      expect(syncInfoOf(saveHistory)).toEqual([
        {
          fromKnownTx: 'newest',
          hasSyncToMinTx: false,
          iterationVault: 1,
          toKnownTx: undefined,
          txPivot: 'older',
        },
        {
          fromKnownTx: undefined,
          hasSyncToMinTx: true,
          iterationVault: undefined,
          toKnownTx: 'newest',
          txPivot: undefined,
        },
      ])
    })

    it('keeps the first known transaction across batches', async function () {
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [[transaction('newest')], [transaction('older')], []],
        },
      })

      await run()

      expect(
        syncInfoOf(saveHistory).map(({ fromKnownTx }) => fromKnownTx),
      ).toEqual(['newest', 'newest', undefined])
    })

    it('stops at the transaction synced last time', async function () {
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [
            [transaction('new'), transaction('known'), transaction('old')],
          ],
        },
        depositsSyncInfo: { toKnownTx: 'known' },
      })

      await run()

      expect(depositIdsOf(saveHistory)).toEqual(['new'])
      expect(afterTxIdsOf()).toEqual([
        [custodyOf(1), undefined],
        [custodyOf(1), 'new'],
      ])
      expect(syncInfoOf(saveHistory).map(({ toKnownTx }) => toKnownTx)).toEqual(
        ['known', 'new'],
      )
    })

    it('keeps the transaction synced last time when there is nothing new', async function () {
      const { run, saveHistory } = createSync({
        batches: { [custodyOf(1)]: [[transaction('known')]] },
        depositsSyncInfo: { toKnownTx: 'known' },
      })

      await run()

      expect(syncInfoOf(saveHistory).map(({ toKnownTx }) => toKnownTx)).toEqual(
        ['known'],
      )
    })

    it('syncs every vault and only marks the sync done after the last one', async function () {
      const { run, saveHistory } = createSync({
        batches: {
          [custodyOf(1)]: [[transaction('first')], []],
          [custodyOf(2)]: [
            [transaction('second', { custody: custodyOf(2) })],
            [],
          ],
        },
        vaults: [1, 2],
      })

      await run()

      expect(depositIdsOf(saveHistory)).toEqual(['first', 'second'])
      expect(
        syncInfoOf(saveHistory).map(({ hasSyncToMinTx, iterationVault }) => ({
          hasSyncToMinTx,
          iterationVault,
        })),
      ).toEqual([
        { hasSyncToMinTx: false, iterationVault: 1 },
        { hasSyncToMinTx: false, iterationVault: 1 },
        { hasSyncToMinTx: false, iterationVault: 2 },
        { hasSyncToMinTx: true, iterationVault: undefined },
      ])
    })

    it('stores the newest vault for a shared custody address and checks status there', async function () {
      const { run, saveHistory } = createSync({
        batches: { [custodyOf(1)]: [[transaction('shared')], []] },
        vaults: [1, 2],
      })
      vi.mocked(getBitcoinCustodyAddress).mockResolvedValue(custodyOf(1))

      await run()

      expect(savedOf(saveHistory, 'sync-deposits')[0].content[0]).toEqual(
        expect.objectContaining({ transactionHash: 'shared', vaultIndex: 2 }),
      )
      expect(getHemiStatusOfBtcDeposit).toHaveBeenCalledWith({
        deposit: expect.objectContaining({
          transactionHash: 'shared',
          vaultIndex: 2,
        }),
        hemiClient,
        vaultAddress: '0xvault2',
      })
    })

    it('resumes the saved vault from its pivot and starts the next vaults fresh', async function () {
      const { run } = createSync({
        depositsSyncInfo: { iterationVault: 2, txPivot: 'pivot' },
        vaults: [1, 2, 3],
      })

      await run()

      expect(afterTxIdsOf()).toEqual([
        [custodyOf(2), 'pivot'],
        [custodyOf(3), undefined],
      ])
    })

    it('resumes from the first known transaction when there is no pivot', async function () {
      const { run } = createSync({
        depositsSyncInfo: { fromKnownTx: 'first-known', iterationVault: 1 },
      })

      await run()

      expect(afterTxIdsOf()).toEqual([[custodyOf(1), 'first-known']])
    })

    it('starts from the first vault when the saved one is gone', async function () {
      const { run } = createSync({
        depositsSyncInfo: { iterationVault: 9, txPivot: 'pivot' },
        vaults: [1, 2],
      })

      await run()

      expect(afterTxIdsOf()).toEqual([
        [custodyOf(1), undefined],
        [custodyOf(2), undefined],
      ])
    })
  })

  describe('withdrawals', function () {
    const withdrawal = (index: number) => ({
      blockNumber: 75,
      to: 'bc1withdrawer',
      transactionHash: `0x${index}`,
    })
    const withdrawalPage = (count: number) =>
      Array.from({ length: count }, (_, index) => withdrawal(index))

    it('reads the last indexed block before querying', async function () {
      const { run } = createSync()

      await run()

      expect(
        vi.mocked(getLastIndexedBlock).mock.invocationCallOrder[0],
      ).toBeLessThan(vi.mocked(getBtcWithdrawals).mock.invocationCallOrder[0])
    })

    it('resumes from the saved chunk and saves under the Bitcoin chain', async function () {
      vi.mocked(getBtcWithdrawals).mockResolvedValue([withdrawal(1)])
      const { run, saveHistory } = createSync({
        withdrawalsSyncInfo: { chunkIndex: 300, fromBlock: 60 },
      })

      await run()

      expect(getBtcWithdrawals).toHaveBeenCalledExactlyOnceWith({
        address: hemiAddress,
        chainId: hemiMainnet.id,
        fromBlock: 60,
        limit: 100,
        skip: 300,
      })
      expect(getLastIndexedBlock).toHaveBeenCalledWith(hemiMainnet.id)
      expect(savedOf(saveHistory, 'sync-withdrawals')).toEqual([
        {
          chainId: bitcoinMainnet.id,
          chunkIndex: 0,
          content: [
            {
              ...withdrawal(1),
              status: BtcWithdrawStatus.WITHDRAWAL_SUCCEEDED,
            },
          ],
          fromBlock: 2001,
        },
      ])
    })

    it('keeps paging while the pages are full', async function () {
      vi.mocked(getBtcWithdrawals)
        .mockResolvedValueOnce(withdrawalPage(100))
        .mockResolvedValueOnce(withdrawalPage(100))
        .mockResolvedValueOnce(withdrawalPage(99))
      const { run, saveHistory } = createSync()

      await run()

      expect(
        vi.mocked(getBtcWithdrawals).mock.calls.map(([{ skip }]) => skip),
      ).toEqual([0, 100, 200])
      expect(
        savedOf(saveHistory, 'sync-withdrawals').map(
          ({ chunkIndex, fromBlock }) => ({ chunkIndex, fromBlock }),
        ),
      ).toEqual([
        { chunkIndex: 0, fromBlock: 60 },
        { chunkIndex: 100, fromBlock: 60 },
        { chunkIndex: 0, fromBlock: 2001 },
      ])
    })

    it('starts from block 0 on a chain without a minimum block', async function () {
      const { run } = createSync({ withdrawalsSyncInfo: { chunkIndex: 0 } })

      await run()

      expect(getBtcWithdrawals).toHaveBeenCalledWith(
        expect.objectContaining({ fromBlock: 0 }),
      )
    })

    it('reads the missing Bitcoin address from the transaction input', async function () {
      vi.mocked(getBtcWithdrawals).mockResolvedValue([
        withdrawal(1),
        { ...withdrawal(2), to: undefined },
      ])
      hemiClient.getTransaction.mockResolvedValue({
        input: encodeFunctionData({
          abi: bitcoinTunnelManagerAbi,
          args: [1, 'bc1decoded', BigInt(1000)],
          functionName: 'initiateWithdrawal',
        }),
      })
      const { run, saveHistory } = createSync()

      await run()

      expect(hemiClient.getTransaction).toHaveBeenCalledExactlyOnceWith({
        hash: '0x2',
      })
      expect(
        savedOf(saveHistory, 'sync-withdrawals')[0].content.map(({ to }) => to),
      ).toEqual(['bc1withdrawer', 'bc1decoded'])
    })

    it('asks Hemi for the status of an initiated withdrawal', async function () {
      vi.mocked(getBtcWithdrawals).mockResolvedValue([withdrawal(1)])
      const { run } = createSync()

      await run()

      expect(getHemiStatusOfBtcWithdrawal).toHaveBeenCalledExactlyOnceWith({
        hemiClient,
        withdrawal: {
          ...withdrawal(1),
          status: BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED,
        },
      })
    })
  })

  describe('syncHistory', function () {
    it('waits for the withdrawals before throwing the deposits error', async function () {
      const error = new Error('Vaults unavailable')
      const pendingWithdrawals = Promise.withResolvers<[]>()
      vi.mocked(getBtcWithdrawals).mockReturnValue(pendingWithdrawals.promise)
      const { saveHistory, syncHistory } = createSync()
      vi.mocked(getVaultHistoricVaultIndexes).mockRejectedValue(error)
      let settled = false
      const result = syncHistory()
        .catch(reason => reason)
        .finally(function () {
          settled = true
        })

      await vi.runAllTimersAsync()
      expect(settled).toBe(false)

      pendingWithdrawals.resolve([])
      expect(await result).toBe(error)
      expect(savedOf(saveHistory, 'sync-withdrawals')).toHaveLength(1)
    })
  })
})
