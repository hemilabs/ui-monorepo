import {
  CollectRewardsOperationProvider,
  useCollectRewardsOperation,
} from 'context/collectRewardsOperationContext'
import { useEffect } from 'react'
import {
  CollectAllRewardsDashboardStatus,
  RewardSource,
} from 'types/stakingDashboard'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const wallet = vi.hoisted(() => ({ address: '0x1' as string | undefined }))

vi.mock('wagmi', () => ({ useAccount: () => wallet }))

const step = {
  fromEpoch: 1,
  source: RewardSource.EPOCH,
  toEpoch: 2,
  tokenId: BigInt(3),
}

const StartClaim = function () {
  const { updateCollectRewardsDashboardOperation } =
    useCollectRewardsOperation()
  useEffect(
    function () {
      updateCollectRewardsDashboardOperation({ steps: [step] })
      updateCollectRewardsDashboardOperation({
        status: CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING,
      })
    },
    [updateCollectRewardsDashboardOperation],
  )
  return <p>started</p>
}

const ClaimStatus = function () {
  const { collectRewardsDashboardOperation } = useCollectRewardsOperation()
  return (
    <>
      <p>status {collectRewardsDashboardOperation?.status ?? 'none'}</p>
      <p>steps {collectRewardsDashboardOperation?.steps?.length ?? 0}</p>
    </>
  )
}

const renderPage = (page: React.ReactNode) =>
  render(
    <CollectRewardsOperationProvider>{page}</CollectRewardsOperationProvider>,
  )

describe('CollectRewardsOperationProvider', function () {
  beforeEach(function () {
    wallet.address = '0x1'
  })

  it('should keep the claim when the page changes', async function () {
    const screen = await renderPage(<StartClaim />)
    await expect.element(screen.getByText('started')).toBeVisible()

    await screen.rerender(
      <CollectRewardsOperationProvider>
        <ClaimStatus />
      </CollectRewardsOperationProvider>,
    )

    await expect
      .element(
        screen.getByText(
          `status ${CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING}`,
        ),
      )
      .toBeVisible()
  })

  it('should merge the claim updates', async function () {
    const screen = await renderPage(
      <>
        <StartClaim />
        <ClaimStatus />
      </>,
    )
    await expect
      .element(
        screen.getByText(
          `status ${CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING}`,
        ),
      )
      .toBeVisible()
    await expect.element(screen.getByText('steps 1')).toBeVisible()
  })

  it('should drop the claim when the account changes', async function () {
    const screen = await renderPage(<StartClaim />)
    await expect.element(screen.getByText('started')).toBeVisible()

    wallet.address = '0x2'
    await screen.rerender(
      <CollectRewardsOperationProvider>
        <ClaimStatus />
      </CollectRewardsOperationProvider>,
    )

    await expect.element(screen.getByText('status none')).toBeVisible()
  })
})
