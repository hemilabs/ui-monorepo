import { ReactNode } from 'react'

type Props = {
  first: ReactNode
  hideFirst: boolean
  second: ReactNode
}

const childContainerClassName =
  'absolute inset-0 flex flex-col transition-transform duration-500'

export const SlidingSwitcher = ({ first, hideFirst, second }: Props) => (
  <div className="relative h-full overflow-x-hidden">
    <div
      className={`${childContainerClassName} ${
        hideFirst ? 'invisible -translate-x-full' : 'translate-x-0'
      }`}
    >
      {first}
    </div>
    <div
      className={`${childContainerClassName} ${
        hideFirst ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {second}
    </div>
  </div>
)
