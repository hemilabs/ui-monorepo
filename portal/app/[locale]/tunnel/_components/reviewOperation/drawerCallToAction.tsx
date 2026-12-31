import { SubmitWhenConnected } from 'components/submitWhenConnected'
import { SubmitEvent, ReactNode } from 'react'

type Props = {
  onSubmit: (e: SubmitEvent) => void
  submitButton: ReactNode
}

export const DrawerCallToAction = ({ onSubmit, submitButton }: Props) => (
  <form className="flex w-full [&>button]:w-full" onSubmit={onSubmit}>
    <SubmitWhenConnected submitButton={submitButton} submitButtonSize="small" />
  </form>
)
