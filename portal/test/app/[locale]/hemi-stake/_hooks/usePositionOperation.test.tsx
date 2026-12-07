import { QueryClientProvider, useMutation } from '@tanstack/react-query'
import {
  getPositionOperationMutationKey,
  isOperatingPosition,
  useIsOperatingPosition,
} from 'app/[locale]/hemi-stake/_hooks/usePositionOperation'
import { type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderHook } from 'vitest-browser-react'

import { createTestQueryClient } from '../../../../createTestQueryClient'

const position = { chainId: 43111, tokenId: BigInt(1) }

const renderOperation = function () {
  const { promise, reject, resolve } = Promise.withResolvers<void>()
  const queryClient = createTestQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return renderHook(
    () => ({
      isOperatingOtherChain: useIsOperatingPosition({
        ...position,
        chainId: 743111,
      }),
      isOperatingOtherPosition: useIsOperatingPosition({
        ...position,
        tokenId: BigInt(10),
      }),
      isOperatingPosition: useIsOperatingPosition(position),
      mutation: useMutation({
        mutationFn: () => promise,
        mutationKey: getPositionOperationMutationKey(position),
      }),
      queryClient,
      reject,
      resolve,
    }),
    { wrapper },
  )
}

describe('useIsOperatingPosition', function () {
  it('is false while nothing runs', async function () {
    const { result } = await renderOperation()

    expect(result.current.isOperatingPosition).toBe(false)
  })

  it('is true for the position only while its operation is pending', async function () {
    const { act, result } = await renderOperation()

    await act(() => result.current.mutation.mutate())

    await expect.poll(() => result.current.isOperatingPosition).toBe(true)
    expect(result.current.isOperatingOtherPosition).toBe(false)
    expect(result.current.isOperatingOtherChain).toBe(false)
  })

  it.for(['resolve', 'reject'] as const)(
    'is false once the operation settles with %s',
    async function (settle) {
      const { act, result } = await renderOperation()

      await act(() => result.current.mutation.mutate())
      await expect.poll(() => result.current.isOperatingPosition).toBe(true)

      await act(() => result.current[settle]())

      await expect.poll(() => result.current.isOperatingPosition).toBe(false)
    },
  )
})

describe('isOperatingPosition', function () {
  it('is true for the position only while its operation is pending', async function () {
    const { act, result } = await renderOperation()
    const { queryClient } = result.current

    expect(isOperatingPosition(queryClient, position)).toBe(false)

    await act(() => result.current.mutation.mutate())

    expect(isOperatingPosition(queryClient, position)).toBe(true)
    expect(
      isOperatingPosition(queryClient, { ...position, tokenId: BigInt(10) }),
    ).toBe(false)

    await act(() => result.current.resolve())

    await expect
      .poll(() => isOperatingPosition(queryClient, position))
      .toBe(false)
  })
})
