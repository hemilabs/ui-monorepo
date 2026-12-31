import { BtcTransaction } from 'btc-wallet/unisat'
import { type RemoteChain } from 'types/chain'
import {
  type DepositTunnelOperation,
  type TunnelOperation,
  type WithdrawTunnelOperation,
} from 'types/tunnel'
import { type NoPayload, type Payload } from 'utils/typeUtilities'
import { type Address } from 'viem'

export type BlockSyncType = {
  chunkIndex: number
  fromBlock: number
}

export type TransactionListSyncType = {
  fromKnownTx: BtcTransaction | undefined
  hasSyncToMinTx: boolean | undefined
  iterationVault: number | undefined
  toKnownTx: BtcTransaction | undefined
  txPivot: BtcTransaction | undefined
}

export type SyncType = BlockSyncType | TransactionListSyncType
export type SyncStatus = 'idle' | 'ready' | 'syncing' | 'finished' | 'error'

export type StorageChain<TOperation extends TunnelOperation = TunnelOperation> =
  {
    chainId: RemoteChain['id']
    content: TOperation[]
    status: SyncStatus
  } & SyncType

type Action<T extends string> = {
  type: T
}

// Account that started the operation. It may no longer be the connected one
// when the write arrives, so the reducer ignores writes for another account.
type StartedBy = { address: Address | undefined }

export type AddDepositPayload = StartedBy & { deposit: DepositTunnelOperation }
export type AddWithdrawalPayload = StartedBy & {
  withdrawal: WithdrawTunnelOperation
}
export type UpdateDepositPayload = StartedBy & {
  deposit: DepositTunnelOperation
  updates: Partial<DepositTunnelOperation>
}
export type UpdateWithdrawalPayload = StartedBy & {
  updates: Partial<WithdrawTunnelOperation>
  withdrawal: WithdrawTunnelOperation
}

type AddDepositAction = Action<'add-deposit'> & Payload<AddDepositPayload>
type AddWithdrawAction = Action<'add-withdraw'> & Payload<AddWithdrawalPayload>

type ResetAction = Action<'reset'> & NoPayload

type RestoreStateAction = Action<'restore'> &
  Payload<{
    address: Address
    deposits: StorageChain<DepositTunnelOperation>[]
    withdrawals: StorageChain<WithdrawTunnelOperation>[]
  }>

type SyncAction = Action<'sync'> & Payload<{ chainId: RemoteChain['id'] }>

export type SyncContentPayload<
  TOperation extends TunnelOperation,
  TSyncType extends SyncType,
> = {
  chainId: RemoteChain['id']
  content: TOperation[]
} & TSyncType

type SyncDepositsAction<
  TOperation extends DepositTunnelOperation = DepositTunnelOperation,
  TSyncType extends SyncType = SyncType,
> = Action<'sync-deposits'> & Payload<SyncContentPayload<TOperation, TSyncType>>

type SyncFinished = Action<'sync-finished'> &
  Payload<{ chainId: RemoteChain['id'] }>

type SyncError = Action<'sync-error'> & Payload<{ chainId: RemoteChain['id'] }>

type SyncWithdrawalsAction<
  TOperation extends WithdrawTunnelOperation = WithdrawTunnelOperation,
  TSyncType extends SyncType = SyncType,
> = Action<'sync-withdrawals'> &
  Payload<SyncContentPayload<TOperation, TSyncType>>

type UpdateDepositAction = Action<'update-deposit'> &
  Payload<UpdateDepositPayload>

type UpdateWithdrawAction = Action<'update-withdraw'> &
  Payload<UpdateWithdrawalPayload>

export type HistoryActions =
  | AddDepositAction
  | AddWithdrawAction
  | ResetAction
  | RestoreStateAction
  | SyncAction
  | SyncDepositsAction
  | SyncError
  | SyncFinished
  | SyncWithdrawalsAction
  | UpdateDepositAction
  | UpdateWithdrawAction

export type HistoryReducerState = {
  address?: Address
  deposits: StorageChain<DepositTunnelOperation>[]
  status: SyncStatus
  withdrawals: StorageChain<WithdrawTunnelOperation>[]
}
