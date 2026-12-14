import { ExternalLink } from 'components/externalLink'
import { ArrowDownLeftIcon } from 'components/icons/arrowDownLeftIcon'
import { CheckMark } from 'components/icons/checkMark'
import { type ReactNode } from 'react'

const rowClassName =
  'flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-neutral-600 transition-colors duration-300 hover:bg-neutral-100 hover:text-neutral-950'

export const MenuList = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col divide-y divide-neutral-100">{children}</div>
)

type OptionRowProps = {
  label: string
  onClick: VoidFunction
  selected: boolean
}

export const OptionRow = ({ label, onClick, selected }: OptionRowProps) => (
  <button
    aria-pressed={selected}
    className={`${rowClassName} capitalize`}
    onClick={onClick}
    type="button"
  >
    {label}
    {selected && <CheckMark className="size-5" />}
  </button>
)

type LinkRowProps = {
  children: ReactNode
  href: string
}

export const LinkRow = ({ children, href }: LinkRowProps) => (
  <ExternalLink className={rowClassName} href={href}>
    {children}
    <div className="flex size-4 items-center justify-center">
      <ArrowDownLeftIcon />
    </div>
  </ExternalLink>
)
