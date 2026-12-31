import { hemiSepolia } from 'hemi-viem'
import { zeroAddress, zeroHash } from 'viem'
import { writeContract, waitForTransactionReceipt } from 'viem/actions'
import { sepolia } from 'viem/chains'
import { allowance, approve, balanceOf } from 'viem-erc20/actions'
import { describe, it, expect, vi } from 'vitest'

import { depositErc20 } from '../src/depositErc20'

vi.mock('viem/actions', () => ({
  waitForTransactionReceipt: vi.fn(),
  writeContract: vi.fn(),
}))

vi.mock('viem-erc20/actions', () => ({
  allowance: vi.fn(),
  approve: vi.fn(),
  balanceOf: vi.fn(),
}))

const receiver = '0x1111111111111111111111111111111111111111'

const validParameters = {
  account: zeroAddress,
  amount: BigInt(100),
  l1Chain: sepolia,
  l1TokenAddress: zeroAddress,
  l1WalletClient: {},
  l2Chain: hemiSepolia,
  l2TokenAddress: zeroAddress,
}

describe('depositErc20', function () {
  it('should emit "deposit-failed-validation" if the account is not a valid address', async function () {
    const { emitter, promise } = depositErc20({
      ...validParameters,
      account: 'invalid-address',
    })

    const depositFailedValidation = vi.fn()
    emitter.on('deposit-failed-validation', depositFailedValidation)

    await promise

    expect(depositFailedValidation).toHaveBeenCalledExactlyOnceWith(
      'account is not a valid address',
    )
  })

  it('should emit "deposit-failed-validation" if the receiver is not a valid address', async function () {
    const { emitter, promise } = depositErc20({
      ...validParameters,
      to: 'invalid-address',
    })

    const depositFailedValidation = vi.fn()
    emitter.on('deposit-failed-validation', depositFailedValidation)

    await promise

    expect(depositFailedValidation).toHaveBeenCalledExactlyOnceWith(
      'to is not a valid address',
    )
  })

  it('should emit "deposit-failed-validation" if the amount is not a bigint', async function () {
    const { emitter, promise } = depositErc20({
      ...validParameters,
      amount: 'not-a-bigint',
    })

    const depositFailedValidation = vi.fn()
    emitter.on('deposit-failed-validation', depositFailedValidation)

    await promise

    expect(depositFailedValidation).toHaveBeenCalledExactlyOnceWith(
      'amount is not a bigint',
    )
  })

  it('should emit "deposit-failed-validation" if the amount is less than or equal to 0', async function () {
    const { emitter, promise } = depositErc20({
      ...validParameters,
      amount: BigInt(0),
    })

    const depositFailedValidation = vi.fn()
    emitter.on('deposit-failed-validation', depositFailedValidation)

    await promise

    expect(depositFailedValidation).toHaveBeenCalledExactlyOnceWith(
      'amount is not greater than 0',
    )
  })

  it('should emit "deposit-failed-validation" if the L1 and L2 chains are the same', async function () {
    const { emitter, promise } = depositErc20({
      ...validParameters,
      l2Chain: sepolia,
    })

    const depositFailedValidation = vi.fn()
    emitter.on('deposit-failed-validation', depositFailedValidation)

    await promise

    expect(depositFailedValidation).toHaveBeenCalledExactlyOnceWith(
      'l1 and l2 chains are the same',
    )
  })

  it('should emit "deposit-failed-validation" if the token does not have enough balance', async function () {
    vi.mocked(balanceOf).mockResolvedValue(BigInt(50))

    const { emitter, promise } = depositErc20({
      ...validParameters,
    })

    const depositFailedValidation = vi.fn()
    emitter.on('deposit-failed-validation', depositFailedValidation)

    await promise

    expect(depositFailedValidation).toHaveBeenCalledExactlyOnceWith(
      'insufficient balance',
    )
  })

  it('should emit "approve-failed" when the approval transaction receipt fails', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(0))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(approve).mockResolvedValue(zeroHash)
    vi.mocked(waitForTransactionReceipt).mockRejectedValue(
      new Error('Transaction receipt error'),
    )

    const { emitter, promise } = depositErc20(validParameters)

    const onApproveFailed = vi.fn()
    const onSettled = vi.fn()

    emitter.on('approve-failed', onApproveFailed)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(onApproveFailed).toHaveBeenCalledExactlyOnceWith(expect.any(Error))
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should emit "approve-transaction-succeeded" and "deposit-transaction-succeeded" when approval and deposit succeeds', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(0))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(approve).mockResolvedValue(zeroHash)
    vi.mocked(writeContract).mockResolvedValue(zeroHash)
    vi.mocked(waitForTransactionReceipt).mockResolvedValue({
      status: 'success',
    })

    const { emitter, promise } = depositErc20(validParameters)

    const onApprove = vi.fn()
    const approveTransactionSucceeded = vi.fn()
    const depositTransactionSucceeded = vi.fn()
    const onSettled = vi.fn()

    emitter.on('pre-approve', onApprove)
    emitter.on('approve-transaction-succeeded', approveTransactionSucceeded)
    emitter.on('deposit-transaction-succeeded', depositTransactionSucceeded)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(onApprove).toHaveBeenCalledOnce()
    expect(approveTransactionSucceeded).toHaveBeenCalledOnce()
    expect(depositTransactionSucceeded).toHaveBeenCalledOnce()
    expect(writeContract).toHaveBeenCalled()
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should support approving a custom amount', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(0))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(approve).mockResolvedValue(zeroHash)
    vi.mocked(waitForTransactionReceipt).mockResolvedValue({
      status: 'success',
    })
    vi.mocked(writeContract).mockResolvedValue(zeroHash)

    const approvalAmount = BigInt(1000)

    const { emitter, promise } = depositErc20({
      ...validParameters,
      approvalAmount,
    })

    const onApprove = vi.fn()
    const approveTransactionSucceeded = vi.fn()
    const depositTransactionSucceeded = vi.fn()
    const onSettled = vi.fn()

    emitter.on('pre-approve', onApprove)
    emitter.on('approve-transaction-succeeded', approveTransactionSucceeded)
    emitter.on('deposit-transaction-succeeded', depositTransactionSucceeded)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(approve).toHaveBeenCalledExactlyOnceWith(
      expect.any(Object), // the publicClient
      {
        address: zeroAddress,
        amount: approvalAmount,
        spender: hemiSepolia.contracts.l1StandardBridge[sepolia.id].address,
      },
    )
    expect(onApprove).toHaveBeenCalledOnce()
    expect(approveTransactionSucceeded).toHaveBeenCalledOnce()
    expect(depositTransactionSucceeded).toHaveBeenCalledOnce()
    expect(writeContract).toHaveBeenCalled()
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should emit "user-signing-approve-error" when approval fails', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(0))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(approve).mockRejectedValue(new Error('Approval error'))

    const { emitter, promise } = depositErc20(validParameters)

    const onApprove = vi.fn()
    const userSigningApproveError = vi.fn()
    const onSettled = vi.fn()

    emitter.on('pre-approve', onApprove)
    emitter.on('user-signing-approve-error', userSigningApproveError)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(onApprove).toHaveBeenCalledOnce()
    expect(userSigningApproveError).toHaveBeenCalledExactlyOnceWith(
      expect.any(Error),
    )
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should emit "approve-transaction-reverted" and not deposit when approval transaction reverts', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(0))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(approve).mockResolvedValue(zeroHash)
    vi.mocked(waitForTransactionReceipt).mockResolvedValue({
      status: 'reverted',
    })

    const { emitter, promise } = depositErc20(validParameters)

    const onApprove = vi.fn()
    const approveTransactionReverted = vi.fn()
    const onPreDeposit = vi.fn()
    const onSettled = vi.fn()

    emitter.on('pre-approve', onApprove)
    emitter.on('approve-transaction-reverted', approveTransactionReverted)
    emitter.on('pre-deposit', onPreDeposit)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(onApprove).toHaveBeenCalledOnce()
    expect(approveTransactionReverted).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ status: 'reverted' }),
    )
    expect(onPreDeposit).not.toHaveBeenCalled()
    expect(writeContract).not.toHaveBeenCalled()
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should emit "user-signing-deposit-error" when deposit signing fails', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(200))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(writeContract).mockRejectedValue(new Error('Signing error'))

    const { emitter, promise } = depositErc20(validParameters)

    const onDeposit = vi.fn()
    const userSigningDepositError = vi.fn()
    const onSettled = vi.fn()
    emitter.on('pre-deposit', onDeposit)
    emitter.on('user-signing-deposit-error', userSigningDepositError)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(onDeposit).toHaveBeenCalledOnce()
    expect(userSigningDepositError).toHaveBeenCalledExactlyOnceWith(
      expect.any(Error),
    )
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should emit "deposit-transaction-reverted" when deposit transaction reverts', async function () {
    vi.mocked(allowance).mockResolvedValue(BigInt(200))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(writeContract).mockResolvedValue(zeroHash)

    const { emitter, promise } = depositErc20({
      ...validParameters,
    })

    const onDeposit = vi.fn()
    const depositTransactionReverted = vi.fn()
    const onSettled = vi.fn()

    emitter.on('pre-deposit', onDeposit)
    emitter.on('deposit-transaction-reverted', depositTransactionReverted)
    emitter.on('deposit-settled', onSettled)

    await promise

    expect(onDeposit).toHaveBeenCalledOnce()
    expect(depositTransactionReverted).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ status: 'reverted' }),
    )
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('should deposit to the receiver when "to" is provided', async function () {
    const amount = BigInt(100)

    vi.mocked(allowance).mockResolvedValue(BigInt(200))
    vi.mocked(balanceOf).mockResolvedValue(BigInt(200))
    vi.mocked(writeContract).mockResolvedValue(zeroHash)
    vi.mocked(waitForTransactionReceipt).mockResolvedValue({
      status: 'success',
    })

    const { promise } = depositErc20({
      ...validParameters,
      amount,
      to: receiver,
    })

    await promise

    expect(writeContract).toHaveBeenCalledExactlyOnceWith(
      validParameters.l1WalletClient,
      expect.objectContaining({
        account: zeroAddress,
        args: [
          validParameters.l1TokenAddress,
          validParameters.l2TokenAddress,
          receiver,
          amount,
          expect.any(Number),
          '0x',
        ],
      }),
    )
  })
})
