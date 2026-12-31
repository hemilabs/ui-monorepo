import { bitcoinTestnet } from 'btc-wallet/chains'
import { hemiSepolia } from 'hemi-viem'
import {
  acknowledgedDeposits,
  getBitcoinVaultStateAddress,
  getBitcoinWithdrawalGracePeriod,
  getTransactionByTxId,
  getTxConfirmations,
  getVaultByIndex,
  getVaultIndexByBTCAddress,
  isAddressValid,
  isBitcoinWithdrawalChallenged,
  isBitcoinWithdrawalFulfilled,
} from 'hemi-viem/actions'
import {
  BtcDepositOperation,
  BtcDepositStatus,
  BtcWithdrawStatus,
  MessageDirection,
  ToBtcWithdrawOperation,
} from 'types/tunnel'
import { createBtcApi } from 'utils/btcApi'
import {
  confirmBtcDeposit,
  getBitcoinDepositVault,
  getHemiStatusOfBtcDeposit,
  getHemiStatusOfBtcWithdrawal,
  isValidBtcAddress,
} from 'utils/hemi'
import { type PublicClient, zeroAddress } from 'viem'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Mock the imported functions
vi.mock('hemi-viem/actions', () => ({
  acknowledgedDeposits: vi.fn(),
  getBitcoinKitAddress: vi
    .fn()
    .mockResolvedValue('0x0000000000000000000000000000000000000123'),
  getBitcoinVaultStateAddress: vi.fn(),
  getBitcoinWithdrawalGracePeriod: vi.fn().mockResolvedValue(1),
  getTransactionByTxId: vi.fn(),
  getTxConfirmations: vi.fn(),
  getVaultByIndex: vi.fn(),
  getVaultIndexByBTCAddress: vi.fn(),
  isAddressValid: vi.fn(),
  isBitcoinWithdrawalChallenged: vi.fn(),
  isBitcoinWithdrawalFulfilled: vi.fn(),
}))

vi.mock(import('utils/btcApi'), async function (importOriginal) {
  const btcApi = await importOriginal()
  return {
    ...btcApi,
    createBtcApi: vi.fn(),
  }
})

vi.mocked(getBitcoinVaultStateAddress).mockResolvedValue(zeroAddress)

const hemiClient: PublicClient = {
  chain: hemiSepolia,
  getTransactionReceipt: vi.fn(),
}

const deposit: Omit<BtcDepositOperation, 'status'> = {}

const vault = '0x0000000000000000000000000000000000000456'
const mappedVaultAddress = '0x0000000000000000000000000000000000000789'
const mappedVaultIndex = 9

vi.mocked(getVaultByIndex).mockImplementation(
  async (_client, { vaultIndex }) =>
    vaultIndex === mappedVaultIndex ? mappedVaultAddress : vault,
)

const withdrawal: ToBtcWithdrawOperation = {
  l2ChainId: hemiSepolia.id,
  status: BtcWithdrawStatus.INITIATE_WITHDRAW_PENDING,
  timestamp: Math.floor(new Date().getTime() / 1000) - 3600 * 24, // 1 day hour ago
  transactionHash: '0x0000000000000000000000000000000000000003',
  uuid: '1',
  vault,
}

describe('utils/hemi', function () {
  describe('getBitcoinDepositVault', function () {
    afterEach(() => vi.useRealTimers())

    it('uses a stored vault index without looking it up by address', async function () {
      const getVaultIndex = vi.mocked(getVaultIndexByBTCAddress)
      getVaultIndex.mockClear()

      await expect(
        getBitcoinDepositVault(hemiClient, {
          to: 'tb1qstoredcustody',
          vaultIndex: mappedVaultIndex,
        }),
      ).resolves.toEqual({
        vaultAddress: mappedVaultAddress,
        vaultIndex: mappedVaultIndex,
      })
      expect(getVaultIndex).not.toHaveBeenCalled()
    })

    it('caches the matching vault and refreshes it after five minutes', async function () {
      const bitcoinAddress = 'tb1qlookupcustody'
      const getVaultIndex = vi.mocked(getVaultIndexByBTCAddress)
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
      getVaultIndex.mockResolvedValueOnce(8).mockResolvedValueOnce(9)

      const firstResult = await getBitcoinDepositVault(hemiClient, {
        to: bitcoinAddress,
      })
      await getBitcoinDepositVault(hemiClient, { to: bitcoinAddress })

      expect(getVaultIndex).toHaveBeenCalledTimes(1)
      expect(firstResult.vaultIndex).toBe(8)

      vi.advanceTimersByTime(5 * 60 * 1000)

      const refreshedResult = await getBitcoinDepositVault(hemiClient, {
        to: bitcoinAddress,
      })

      expect(getVaultIndex).toHaveBeenCalledTimes(2)
      expect(refreshedResult.vaultIndex).toBe(9)
    })
  })

  describe('confirmBtcDeposit', function () {
    it('checks and confirms a deposit against the vault mapped to its BTC address', async function () {
      const btcDeposit: BtcDepositOperation = {
        amount: '1000',
        direction: MessageDirection.L1_TO_L2,
        from: 'tb1qsender',
        grossAmount: '1000',
        l1ChainId: bitcoinTestnet.id,
        l1Token: 'BTC',
        l2ChainId: hemiSepolia.id,
        l2Token: zeroAddress,
        status: BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
        to: 'tb1qcustody',
        transactionHash:
          '4cabca8f8b711c9d6946d737034545879a964c374a193ef9bb15ec966b826a01',
      }
      const vaultIndex = mappedVaultIndex
      const from = '0x0000000000000000000000000000000000000004'
      const transactionHash =
        '0x0000000000000000000000000000000000000000000000000000000000000005'
      const confirmDeposit = vi.fn().mockResolvedValue(transactionHash)
      const getTransactionReceipt = vi.fn().mockResolvedValue({
        status: { confirmed: true },
        txId: btcDeposit.transactionHash,
        vout: [
          {
            scriptpubkeyAddress: btcDeposit.to,
            scriptpubkeyAsm: '',
            scriptpubkeyType: 'witness_v0',
            value: 1000,
          },
        ],
      })

      vi.mocked(getVaultIndexByBTCAddress).mockResolvedValue(vaultIndex)
      vi.mocked(getTransactionByTxId).mockResolvedValue({ found: true })
      vi.mocked(acknowledgedDeposits).mockResolvedValue(false)
      vi.mocked(getTxConfirmations).mockResolvedValue(7)
      vi.mocked(createBtcApi).mockReturnValue({
        getTransactionReceipt,
      } as never)

      await confirmBtcDeposit({
        deposit: btcDeposit,
        from,
        hemiClient,
        hemiWalletClient: { confirmDeposit } as never,
      })

      expect(getVaultIndexByBTCAddress).toHaveBeenCalledWith(hemiClient, {
        btcAddress: btcDeposit.to,
      })
      expect(confirmDeposit).toHaveBeenCalledWith({
        extraInfo: '0x',
        from,
        outputIndex: 0n,
        txId: btcDeposit.transactionHash,
        vaultIndex,
      })
      expect(getBitcoinVaultStateAddress).toHaveBeenCalledWith(hemiClient, {
        vaultAddress: mappedVaultAddress,
      })
    })
  })

  describe('getHemiStatusOfBtcDeposit', function () {
    it(`should return ${BtcDepositStatus.BTC_TX_CONFIRMED} if Hemi is not aware of the bitcoin transaction`, async function () {
      vi.mocked(acknowledgedDeposits).mockResolvedValue(false)
      vi.mocked(getTransactionByTxId).mockRejectedValue(undefined)
      vi.mocked(getTxConfirmations).mockRejectedValue(undefined)

      const newStatus = await getHemiStatusOfBtcDeposit({
        deposit,
        hemiClient,
        vaultAddress: zeroAddress,
      })

      expect(newStatus).toBe(BtcDepositStatus.BTC_TX_CONFIRMED)
    })

    it(`should return ${BtcDepositStatus.BTC_DEPOSITED} if Hemi is aware of the bitcoin transaction and the deposit is marked as acknowledged`, async function () {
      vi.mocked(acknowledgedDeposits).mockResolvedValue(true)
      vi.mocked(getTransactionByTxId).mockResolvedValue({
        found: true,
      })
      vi.mocked(getTxConfirmations).mockResolvedValue(9)

      const newStatus = await getHemiStatusOfBtcDeposit({
        deposit,
        hemiClient,
        vaultAddress: zeroAddress,
      })

      expect(newStatus).toBe(BtcDepositStatus.BTC_DEPOSITED)
    })

    it(`should return ${BtcDepositStatus.READY_TO_MANUAL_CONFIRM} if the deposit has more than 6 confirmations and it hasn't been acknowledged`, async function () {
      vi.mocked(acknowledgedDeposits).mockResolvedValue(false)
      vi.mocked(getTransactionByTxId).mockResolvedValue({
        found: true,
      })
      vi.mocked(getTxConfirmations).mockResolvedValue(7)

      const newStatus = await getHemiStatusOfBtcDeposit({
        deposit,
        hemiClient,
        vaultAddress: zeroAddress,
      })

      expect(newStatus).toBe(BtcDepositStatus.READY_TO_MANUAL_CONFIRM)
    })

    it(`should return ${BtcDepositStatus.BTC_TX_CONFIRMED} if the deposit does not have enough confirmations`, async function () {
      vi.mocked(acknowledgedDeposits).mockResolvedValue(false)
      vi.mocked(getTransactionByTxId).mockResolvedValue({
        found: true,
      })
      vi.mocked(getTxConfirmations).mockResolvedValue(5)

      const newStatus = await getHemiStatusOfBtcDeposit({
        deposit,
        hemiClient,
        vaultAddress: zeroAddress,
      })

      expect(newStatus).toBe(BtcDepositStatus.BTC_TX_CONFIRMED)
    })
  })

  describe('getHemiStatusOfBtcWithdrawal', function () {
    it(`should return ${BtcWithdrawStatus.INITIATE_WITHDRAW_PENDING} if the transaction receipt is not found`, async function () {
      vi.mocked(hemiClient.getTransactionReceipt).mockResolvedValue(null)

      const status = await getHemiStatusOfBtcWithdrawal({
        hemiClient,
        withdrawal,
      })

      expect(status).toBe(BtcWithdrawStatus.INITIATE_WITHDRAW_PENDING)
    })

    it(`should return ${BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED} if the transaction receipt is found and successful`, async function () {
      vi.mocked(hemiClient.getTransactionReceipt).mockResolvedValue({
        status: 'success',
      })

      const status = await getHemiStatusOfBtcWithdrawal({
        hemiClient,
        withdrawal,
      })

      expect(status).toBe(BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED)
    })

    it(`should return ${BtcWithdrawStatus.WITHDRAWAL_FAILED} if the transaction receipt is found and failed`, async function () {
      vi.mocked(hemiClient.getTransactionReceipt).mockResolvedValue({
        status: 'failed',
      })

      const status = await getHemiStatusOfBtcWithdrawal({
        hemiClient,
        withdrawal,
      })

      expect(status).toBe(BtcWithdrawStatus.WITHDRAWAL_FAILED)
    })

    it(`should return ${BtcWithdrawStatus.WITHDRAWAL_SUCCEEDED} if the withdrawal was fulfilled`, async function () {
      vi.mocked(isBitcoinWithdrawalFulfilled).mockResolvedValue(true)
      vi.mocked(isBitcoinWithdrawalChallenged).mockResolvedValue(false)

      const status = await getHemiStatusOfBtcWithdrawal({
        hemiClient,
        withdrawal: {
          ...withdrawal,
          status: BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED,
        },
      })

      expect(status).toBe(BtcWithdrawStatus.WITHDRAWAL_SUCCEEDED)

      expect(vi.mocked(getBitcoinVaultStateAddress)).toHaveBeenCalledWith(
        hemiClient,
        { vaultAddress: vault },
      )
      expect(vi.mocked(isBitcoinWithdrawalFulfilled)).toHaveBeenCalledOnce()
      expect(vi.mocked(isBitcoinWithdrawalFulfilled)).toHaveBeenLastCalledWith(
        hemiClient,
        {
          uuid: BigInt(withdrawal.uuid),
          vaultStateAddress: zeroAddress,
        },
      )
    })

    it('should throw if the withdrawal has no vault', async function () {
      await expect(
        getHemiStatusOfBtcWithdrawal({
          hemiClient,
          withdrawal: {
            ...withdrawal,
            status: BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED,
            vault: undefined,
          },
        }),
      ).rejects.toThrow(
        `Missing vault for withdrawal ${withdrawal.transactionHash}`,
      )
    })

    it(`should return ${BtcWithdrawStatus.WITHDRAWAL_CHALLENGED} if the withdrawal has been challenged`, async function () {
      vi.mocked(isBitcoinWithdrawalFulfilled).mockResolvedValue(false)
      vi.mocked(isBitcoinWithdrawalChallenged).mockResolvedValue(true)

      const status = await getHemiStatusOfBtcWithdrawal({
        hemiClient,
        withdrawal: {
          ...withdrawal,
          status: BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED,
        },
      })

      expect(status).toBe(BtcWithdrawStatus.WITHDRAWAL_CHALLENGED)
      expect(vi.mocked(isBitcoinWithdrawalChallenged)).toHaveBeenCalledOnce()
      expect(vi.mocked(isBitcoinWithdrawalChallenged)).toHaveBeenLastCalledWith(
        hemiClient,
        {
          uuid: BigInt(withdrawal.uuid),
          vaultStateAddress: zeroAddress,
        },
      )
    })

    it(`should return ${BtcWithdrawStatus.READY_TO_CHALLENGE} if the withdrawal has not been challenged nor fulfilled, and the grace period has passed`, async function () {
      vi.mocked(isBitcoinWithdrawalFulfilled).mockResolvedValue(false)
      vi.mocked(isBitcoinWithdrawalChallenged).mockResolvedValue(false)
      vi.mocked(getBitcoinWithdrawalGracePeriod).mockResolvedValue(BigInt(3600)) // 1 hour

      const status = await getHemiStatusOfBtcWithdrawal({
        hemiClient,
        withdrawal: {
          ...withdrawal,
          status: BtcWithdrawStatus.INITIATE_WITHDRAW_CONFIRMED,
        },
      })

      expect(status).toBe(BtcWithdrawStatus.READY_TO_CHALLENGE)
    })

    describe('when a challenge was sent', function () {
      const challengeTxHash =
        '0x0000000000000000000000000000000000000000000000000000000000000004'
      const challengingWithdrawal = {
        ...withdrawal,
        challengeTxHash,
        status: BtcWithdrawStatus.CHALLENGE_IN_PROGRESS,
      }

      it(`should return ${BtcWithdrawStatus.CHALLENGE_IN_PROGRESS} while the challenge is not mined`, async function () {
        vi.mocked(hemiClient.getTransactionReceipt).mockRejectedValue({
          name: 'TransactionReceiptNotFoundError',
        })

        const status = await getHemiStatusOfBtcWithdrawal({
          hemiClient,
          withdrawal: challengingWithdrawal,
        })

        expect(status).toBe(BtcWithdrawStatus.CHALLENGE_IN_PROGRESS)
        expect(hemiClient.getTransactionReceipt).toHaveBeenCalledWith({
          hash: challengeTxHash,
        })
      })

      it(`should return ${BtcWithdrawStatus.WITHDRAWAL_CHALLENGED} once the challenge is mined`, async function () {
        vi.mocked(hemiClient.getTransactionReceipt).mockResolvedValue({
          status: 'success',
        })

        const status = await getHemiStatusOfBtcWithdrawal({
          hemiClient,
          withdrawal: challengingWithdrawal,
        })

        expect(status).toBe(BtcWithdrawStatus.WITHDRAWAL_CHALLENGED)
      })

      it(`should return ${BtcWithdrawStatus.CHALLENGE_FAILED} if the challenge reverts`, async function () {
        vi.mocked(hemiClient.getTransactionReceipt).mockResolvedValue({
          status: 'reverted',
        })

        const status = await getHemiStatusOfBtcWithdrawal({
          hemiClient,
          withdrawal: challengingWithdrawal,
        })

        expect(status).toBe(BtcWithdrawStatus.CHALLENGE_FAILED)
      })
    })
  })

  describe('isValidBtcAddress', function () {
    const btcAddress = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'

    it('should return what BitcoinKit answers', async function () {
      vi.mocked(isAddressValid).mockResolvedValue(true)

      await expect(isValidBtcAddress(hemiClient, btcAddress)).resolves.toBe(
        true,
      )
    })

    it('should return false if the contract reverts', async function () {
      const err = new Error('reverted')
      err.cause = { name: 'ContractFunctionRevertedError' }
      vi.mocked(isAddressValid).mockRejectedValue(err)

      await expect(isValidBtcAddress(hemiClient, btcAddress)).resolves.toBe(
        false,
      )
    })

    it('should rethrow any other failure', async function () {
      const err = new Error('the RPC is down')
      err.cause = { name: 'HttpRequestError' }
      vi.mocked(isAddressValid).mockRejectedValue(err)

      await expect(isValidBtcAddress(hemiClient, btcAddress)).rejects.toThrow(
        'the RPC is down',
      )
    })
  })
})
