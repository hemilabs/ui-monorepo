import { QueryClientProvider } from '@tanstack/react-query'
import {
  useDepositBitcoin,
  useWithdrawBitcoin,
} from 'app/[locale]/tunnel/_hooks/useBtcTunnel'
import { bitcoinTestnet } from 'btc-wallet/chains'
import { TunnelHistoryProvider } from 'context/tunnelHistoryContext'
import { hemiSepolia } from 'hemi-viem'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { type ReactNode } from 'react'
import { type Address } from 'viem'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

import { createTestQueryClient } from '../../../../createTestQueryClient'

const firstAddress = '0x1234567890123456789012345678901234567890'
const secondAddress = '0x0987654321098765432109876543210987654321'
const btcAddress = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx'
const transactionHash = '0xnew'

const {
  account,
  initiateBtcDeposit,
  initiateWithdrawal,
  remoteNetworks,
  updateTxHash,
} = vi.hoisted(() => ({
  account: { address: '' },
  initiateBtcDeposit: vi.fn(),
  initiateWithdrawal: vi.fn(),
  remoteNetworks: [] as { id: number | string }[],
  updateTxHash: vi.fn(),
}))

vi.mock('@hemilabs/react-hooks/useEnsureConnectedTo', () => ({
  useEnsureConnectedTo: () => () => Promise.resolve(),
}))
vi.mock('app/[locale]/tunnel/_hooks/useTunnelOperation', () => ({
  useTunnelOperation: () => ({ updateTxHash }),
}))
vi.mock('app/[locale]/tunnel/_hooks/useWaitForTransactionReceipt', () => ({
  useWaitForTransactionReceipt: () => ({ queryKey: ['btc-receipt'] }),
}))
vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ address: btcAddress, connector: { id: 'unisat' } }),
}))
vi.mock('hooks/useBitcoin', () => ({ useBitcoin: () => bitcoinTestnet }))
vi.mock('hooks/useHemi', () => ({ useHemi: () => hemiSepolia }))
vi.mock('hooks/useHemiClient', () => ({
  useHemiClient: () => undefined,
  useHemiWalletClient: () => ({ hemiWalletClient: { initiateWithdrawal } }),
}))
vi.mock('hooks/useNetworks', () => ({
  useNetworks: () => ({ remoteNetworks }),
}))
vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => ['testnet'],
}))
vi.mock('hooks/usePollHistory', () => ({ usePollHistory: vi.fn() }))
vi.mock('utils/hemi', async importOriginal => ({
  ...(await importOriginal()),
  getBitcoinDepositFee: () => Promise.resolve(BigInt(0)),
  getBitcoinWithdrawalFee: () => Promise.resolve(BigInt(0)),
  initiateBtcDeposit,
}))
vi.mock('utils/hemiClientExtraActions', async importOriginal => ({
  ...(await importOriginal()),
  getBitcoinWithdrawalVaultIndex: () => Promise.resolve(0),
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => account,
  useWaitForTransactionReceipt: () => ({ queryKey: ['evm-receipt'] }),
}))

remoteNetworks.push(bitcoinTestnet)

afterEach(() => localStorage.clear())

const chains = { l1ChainId: bitcoinTestnet.id, l2ChainId: hemiSepolia.id }

const renderTunnel = async function () {
  account.address = firstAddress
  const queryClient = createTestQueryClient()
  const { act, rerender, result } = await renderHook(
    () => ({
      deposit: useDepositBitcoin(),
      history: useTunnelHistory(),
      withdraw: useWithdrawBitcoin(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <TunnelHistoryProvider>{children}</TunnelHistoryProvider>
        </QueryClientProvider>
      ),
    },
  )
  const connect = async function (address: Address) {
    account.address = address
    await rerender()
    await expect
      .poll(() => result.current.history.history.address)
      .toBe(address)
  }
  await connect(firstAddress)
  return { act, connect, result }
}

type Tunnel = Awaited<ReturnType<typeof renderTunnel>>['result']

const operations = [
  {
    name: 'deposit',
    read: (result: Tunnel) => result.current.history.deposits,
    response: { bitcoinCustodyAddress: btcAddress, txHash: transactionHash },
    start: (result: Tunnel) =>
      result.current.deposit.depositBitcoin({
        ...chains,
        hemiAddress: firstAddress,
        satoshis: 1000,
      }),
    wallet: initiateBtcDeposit,
  },
  {
    name: 'withdrawal',
    read: (result: Tunnel) => result.current.history.withdrawals,
    response: transactionHash,
    start: (result: Tunnel) =>
      result.current.withdraw.withdrawBitcoin({
        ...chains,
        amount: BigInt(1000),
        btcAddress,
        hemiAddress: firstAddress,
      }),
    wallet: initiateWithdrawal,
  },
]

describe.each(operations)(
  'bitcoin $name history',
  function ({ read, response, start, wallet }) {
    const startOperation = async function ({
      act,
      result,
    }: {
      act: Awaited<ReturnType<typeof renderTunnel>>['act']
      result: Tunnel
    }) {
      const { promise, resolve } = Promise.withResolvers<unknown>()
      wallet.mockReturnValue(promise)
      await act(() => start(result))
      await expect.poll(() => wallet).toHaveBeenCalled()
      return () => act(() => resolve(response))
    }

    it('saves the operation for the account that started it', async function () {
      const { act, result } = await renderTunnel()
      const confirmInWallet = await startOperation({ act, result })

      await confirmInWallet()

      await expect
        .poll(() => read(result))
        .toEqual([expect.objectContaining({ transactionHash })])
    })

    it('does not save the operation for an account connected later', async function () {
      const { act, connect, result } = await renderTunnel()
      const confirmInWallet = await startOperation({ act, result })

      await connect(secondAddress)
      await confirmInWallet()

      await expect.poll(() => updateTxHash).toHaveBeenCalled()
      expect(read(result)).toEqual([])
    })
  },
)
