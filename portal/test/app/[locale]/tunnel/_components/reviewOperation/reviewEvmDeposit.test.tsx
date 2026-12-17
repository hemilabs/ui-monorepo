import { ReviewEvmDeposit } from 'app/[locale]/tunnel/_components/reviewOperation/reviewEvmDeposit'
import { hemiSepolia } from 'hemi-viem'
import en from 'messages/en.json'
import { type EvmDepositOperation, EvmDepositStatus } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { sepolia } from 'viem/chains'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('app/[locale]/tunnel/_components/retryEvmDeposit', () => ({
  RetryEvmDeposit: () => null,
}))
vi.mock('app/[locale]/tunnel/_hooks/useEstimateDepositFees', () => ({
  useEstimateDepositFees: () => ({ fees: BigInt(0), isError: false }),
}))
vi.mock('hooks/useChain', () => ({
  useChain: (chainId: number) =>
    [sepolia, hemiSepolia].find(chain => chain.id === chainId),
}))
vi.mock('hooks/useEstimateApproveErc20Fees', () => ({
  useEstimateApproveErc20Fees: () => ({ fees: BigInt(0), isError: false }),
}))
vi.mock('hooks/useToken', () => ({
  useToken: ({ chainId }: { chainId: number }) => ({
    data: {
      address: '0x2222222222222222222222222222222222222222',
      chainId,
      decimals: 18,
      name: 'Token',
      symbol: 'TKN',
    },
  }),
}))

const approvalTxHash =
  '0x1111111111111111111111111111111111111111111111111111111111111111'

const renderReview = (status: EvmDepositOperation['status']) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <ReviewEvmDeposit
        deposit={
          {
            amount: '1',
            approvalTxHash,
            l1ChainId: sepolia.id,
            l1Token: '0x2222222222222222222222222222222222222222',
            l2ChainId: hemiSepolia.id,
            l2Token: '0x3333333333333333333333333333333333333333',
            status,
            to: '0xbb1de7bB6049a20ec360f26d468337476Ce2D38F',
            transactionHash: approvalTxHash,
          } as unknown as EvmDepositOperation
        }
        onClose={vi.fn()}
      />
    </IntlProvider>,
  )

describe('ReviewEvmDeposit', function () {
  it('should show the failed approval', async function () {
    const screen = await renderReview(EvmDepositStatus.APPROVAL_TX_FAILED)

    await expect.element(screen.getByText('Failed')).toBeVisible()
  })

  it('should show the approval as confirmed once it completes', async function () {
    const screen = await renderReview(EvmDepositStatus.APPROVAL_TX_COMPLETED)

    await expect.element(screen.getByText('Confirmed')).toBeVisible()
  })
})
