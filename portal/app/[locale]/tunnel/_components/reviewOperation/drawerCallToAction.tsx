import { SubmitWhenConnected } from 'components/submitWhenConnected'
import { UnexpectedError } from 'components/unexpectedError'
import { FormEvent, ReactNode } from 'react'

type Props = {
  onSubmit: (e: FormEvent) => void
  submitButton: ReactNode
  unexpectedError?: boolean
}

export const DrawerCallToAction = ({
  onSubmit,
  submitButton,
  unexpectedError,
}: Props) => (
  <form
    className="flex w-full flex-col gap-y-2 [&>button]:w-full"
    onSubmit={onSubmit}
  >
    <SubmitWhenConnected submitButton={submitButton} submitButtonSize="small" />
    <UnexpectedError show={unexpectedError ?? false} />
  </form>
)
