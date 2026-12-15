import { useCanDeposit } from 'app/[locale]/hemi-earn/_hooks/useCanDeposit'
import { Deposit } from 'app/[locale]/hemi-earn/vault/[shareAddress]/_components/deposit'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('@hemilabs/react-hooks/useNativeBalance', () => ({
  useNativeBalance: () => ({ data: { value: BigInt(100) } }),
}))
vi.mock('hooks/useBalance', () => ({
  useTokenBalance: () => ({ data: BigInt(100), isSuccess: true }),
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal<typeof import('wagmi')>()),
  useAccount: () => ({ address: undefined, status: 'connected' }),
}))
vi.mock('utils/validateSubmit', () => ({
  validateSubmit: () => ({ canSubmit: true }),
}))
vi.mock('utils/nativeToken', async importOriginal => ({
  ...(await importOriginal<typeof import('utils/nativeToken')>()),
  getNativeToken: () => ({ symbol: 'ETH' }),
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useCanDeposit', () => ({
  useCanDeposit: vi.fn(),
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useIsCooldownEligible', () => ({
  useIsCooldownEligible: () => ({ data: true }),
}))
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_context/vaultFormContext',
  () => ({
    useVaultForm: () => ({
      approveExtraAmount: false,
      input: '1',
      selectedAsset: {
        address: '0x1111111111111111111111111111111111111111',
        token: {
          chainId: 1,
          decimals: 18,
          symbol: 'TEST',
        },
      },
      updateDepositOperation: vi.fn(),
      updateInput: vi.fn(),
      vault: {
        shareAddress: '0x2222222222222222222222222222222222222222',
        shareToken: {},
      },
    }),
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_hooks/useDeposit',
  () => ({
    useIsDepositing: () => false,
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_hooks/useDepositPreview',
  () => ({
    useDepositPreview: () => ({
      canDeposit: true,
      depositGasFees: BigInt(0),
      layerZeroFee: BigInt(0),
    }),
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_hooks/useDrawerQueryString',
  () => ({
    useDrawerQueryString: () => ({ setDrawerQueryString: vi.fn() }),
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_hooks/useSlippage',
  () => ({
    useSlippage: () => 1,
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_hooks/useVetroFee',
  () => ({
    useVetroFee: () => ({}),
  }),
)
vi.mock('app/[locale]/hemi-earn/vault/[shareAddress]/_components/form', () => ({
  VaultFormLayout: ({ formContent }: { formContent: ReactNode }) => formContent,
}))
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_components/vaultFormContent',
  () => ({
    VaultFormContent: ({ children }: { children: ReactNode }) => children,
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_components/assetSelector',
  () => ({
    AssetSelector: () => null,
  }),
)
vi.mock(
  'app/[locale]/hemi-earn/vault/[shareAddress]/_components/advancedSettings',
  () => ({
    AdvancedSettings: () => null,
  }),
)
vi.mock('components/setMaxBalance', () => ({ SetMaxEvmBalance: () => null }))
vi.mock('components/tokenInput/balance', () => ({
  TokenInputBalance: () => null,
}))
vi.mock('app/[locale]/hemi-earn/_components/earnFiatBalance', () => ({
  RenderEarnFiatBalance: () => null,
}))

describe('Deposit', function () {
  it.each([
    ['deposit-cap-exceeded', 'true'],
    ['deposit-cap-unavailable', 'false'],
    ['deposits-unavailable', 'false'],
  ] as const)(
    'marks the amount invalid for %s only when appropriate',
    async function (reason, invalid) {
      vi.mocked(useCanDeposit).mockReturnValue({
        canDeposit: false,
        isChecking: false,
        reason,
      })

      const screen = await render(
        <IntlProvider locale="en" messages={en}>
          <Deposit onSwitchToWithdraw={vi.fn()} />
        </IntlProvider>,
      )
      await expect
        .element(screen.getByRole('textbox'))
        .toHaveAttribute('aria-invalid', invalid)
    },
  )
})
