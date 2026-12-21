import {
  TransactionsInProgressContext,
  TransactionsInProgressProvider,
} from 'context/transactionsInProgressContext'
import { useContext } from 'react'
import { type EvmDepositOperation, EvmDepositStatus } from 'types/tunnel'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

const firstHash = `0x${'1'.repeat(64)}` as const
const secondHash = `0x${'2'.repeat(64)}` as const

const Transactions = function () {
  const { addTransaction, transactions, updateTransaction } = useContext(
    TransactionsInProgressContext,
  )
  return (
    <>
      <button
        onClick={function () {
          addTransaction({
            l1ChainId: 1,
            status: EvmDepositStatus.APPROVAL_TX_PENDING,
            transactionHash: firstHash,
          } as EvmDepositOperation)
          addTransaction({
            l1ChainId: 1,
            status: EvmDepositStatus.APPROVAL_TX_PENDING,
            transactionHash: secondHash,
          } as EvmDepositOperation)
        }}
      >
        Add
      </button>
      <button
        onClick={() =>
          updateTransaction(secondHash, {
            status: EvmDepositStatus.APPROVAL_TX_FAILED,
          })
        }
      >
        Fail
      </button>
      <ul>
        {transactions.map(({ status, transactionHash }) => (
          <li key={transactionHash}>{`${transactionHash}:${status}`}</li>
        ))}
      </ul>
    </>
  )
}

describe('TransactionsInProgressProvider', function () {
  it('should update only the transaction with the given hash', async function () {
    const screen = await render(
      <TransactionsInProgressProvider>
        <Transactions />
      </TransactionsInProgressProvider>,
    )

    await screen.getByRole('button', { name: 'Add' }).click()
    await screen.getByRole('button', { name: 'Fail' }).click()

    await expect
      .element(
        screen.getByText(
          `${secondHash}:${EvmDepositStatus.APPROVAL_TX_FAILED}`,
        ),
      )
      .toBeVisible()
    await expect
      .element(
        screen.getByText(
          `${firstHash}:${EvmDepositStatus.APPROVAL_TX_PENDING}`,
        ),
      )
      .toBeVisible()
  })
})
