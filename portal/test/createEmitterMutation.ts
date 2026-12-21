import { vi } from 'vitest'

type MutationOptions = { onError?: (error: Error) => void }

export const createEmitterMutation = function () {
  const listeners = new Map<string, VoidFunction>()
  const mutate = vi.fn()
  const emitter = {
    on: (event: string, listener: VoidFunction) =>
      listeners.set(event, listener),
  }

  return {
    emit: (event: string) => listeners.get(event)?.(),
    hook: ({ on }: { on?: (e: typeof emitter) => void }) => ({
      isPending: false,
      mutate(...args: unknown[]) {
        on?.(emitter)
        mutate(...args)
      },
    }),
    throwBeforeEmitter: () =>
      (mutate.mock.lastCall!.at(-1) as MutationOptions).onError?.(new Error()),
  }
}
