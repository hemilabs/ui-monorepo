import { type ReactNode } from 'react'

export const GroupTitle = ({ text }: { text: string }) => (
  <div className="w-full px-3 py-2">
    <span className="text-sm font-medium text-neutral-500">{text}</span>
  </div>
)

export const GroupItems = ({ children }: { children: ReactNode }) => (
  <div className="w-full *:w-full *:px-3 *:py-2 [&_a]:w-full">{children}</div>
)
