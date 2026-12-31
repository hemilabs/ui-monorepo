import { readContract } from 'viem/actions'
import { describe, expect, it, vi } from 'vitest'

import { getSystemState } from '../../../actions/public/getSystemState'
import * as constants from '../../../constants'
import { veHemiEpochRewardsLensAbi } from '../../../lensAbi'

vi.mock('viem/actions')

describe('getSystemState', function () {
  const mockLensAddress = '0x1234567890123456789012345678901234567890'

  it('should read the system state with the correct params', async function () {
    const uniqueChainId = 9001
    const mockClient = { chain: { id: uniqueChainId } }
    vi.spyOn(
      constants,
      'getVeHemiEpochRewardsLensContractAddress',
    ).mockReturnValue(mockLensAddress)

    await getSystemState(mockClient)

    expect(
      constants.getVeHemiEpochRewardsLensContractAddress,
    ).toHaveBeenCalledWith(uniqueChainId)
    expect(readContract).toHaveBeenCalledWith(mockClient, {
      abi: veHemiEpochRewardsLensAbi,
      address: mockLensAddress,
      functionName: 'systemState',
    })
  })

  it('should throw error when client chain is not defined', async function () {
    await expect(getSystemState({ chain: undefined })).rejects.toThrow(
      'Client chain is not defined',
    )

    expect(readContract).not.toHaveBeenCalled()
  })
})
