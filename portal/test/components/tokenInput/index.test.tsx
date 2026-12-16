import { type RenderFiatBalance } from 'components/fiatBalance'
import { TokenInput } from 'components/tokenInput'
import { TokenInputError } from 'components/tokenInput/error'
import { type ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const token = {
  address: '0x0000000000000000000000000000000000000001',
  chainId: 1,
  decimals: 18,
  name: 'Test',
  symbol: 'TEST',
}

const defaultProps = {
  errorKey: undefined,
  label: 'Amount',
  onChange: vi.fn(),
  showFiatBalance: false,
  token,
  tokenSelector: null,
  value: '',
}

type FiatBalanceProps = ComponentProps<typeof RenderFiatBalance>

const formatFiatStub = ({
  balance,
  queryStatus,
  token: { symbol },
}: FiatBalanceProps) => `${balance} ${symbol} ${queryStatus}`

vi.mock('components/fiatBalance', () => ({
  RenderFiatBalance: (props: FiatBalanceProps) => (
    <span>{formatFiatStub(props)}</span>
  ),
}))

const CustomFiatBalance = (props: FiatBalanceProps) => (
  <span>{`custom ${formatFiatStub(props)}`}</span>
)

const typedFiat = '1500000000000000000 TEST success'

const renderWithFiat = (
  props: Partial<ComponentProps<typeof TokenInput>> = {},
) =>
  render(
    <TokenInput {...defaultProps} showFiatBalance={undefined} {...props} />,
  )

describe('TokenInput', function () {
  it('names the input with the label', async function () {
    const screen = await render(<TokenInput {...defaultProps} />)

    await expect
      .element(screen.getByRole('textbox'))
      .toHaveAccessibleName('Amount')
  })

  it('describes the input with the error message', async function () {
    const screen = await render(
      <TokenInput
        {...defaultProps}
        bottomRight={<TokenInputError id="error-id" message="Too low" />}
        errorId="error-id"
      />,
    )

    await expect
      .element(screen.getByRole('textbox', { name: 'Amount' }))
      .toHaveAccessibleDescription('Too low')
  })

  it('renders the bottom right node without a description', async function () {
    const screen = await render(
      <TokenInput {...defaultProps} bottomRight={<span>Balance</span>} />,
    )

    await expect.element(screen.getByText('Balance')).toBeInTheDocument()
    await expect
      .element(screen.getByRole('textbox', { name: 'Amount' }))
      .not.toHaveAttribute('aria-describedby')
  })

  it('keeps the live region mounted when the message changes', async function () {
    const screen = await render(
      <TokenInput
        {...defaultProps}
        bottomRight={<TokenInputError id="error-id" />}
        errorId="error-id"
      />,
    )
    const liveRegion = screen.container.querySelector('#error-id')

    expect(liveRegion).not.toBeNull()
    expect(liveRegion).toHaveAttribute('aria-live', 'polite')
    expect(liveRegion).toBeEmptyDOMElement()

    await screen.rerender(
      <TokenInput
        {...defaultProps}
        bottomRight={<TokenInputError id="error-id" message="Too low" />}
        errorId="error-id"
      />,
    )

    expect(screen.container.querySelector('#error-id')).toBe(liveRegion)
    expect(liveRegion).toHaveTextContent('Too low')
  })

  it('marks the input as invalid only when there is an input error', async function () {
    const screen = await render(
      <TokenInput {...defaultProps} errorKey="less-than-min-value" value="1" />,
    )
    const input = screen.getByRole('textbox', { name: 'Amount' })

    await expect.element(input).toHaveAttribute('aria-invalid', 'true')

    await screen.rerender(<TokenInput {...defaultProps} value="1" />)

    await expect.element(input).toHaveAttribute('aria-invalid', 'false')

    await screen.rerender(<TokenInput {...defaultProps} isInvalid value="1" />)

    await expect.element(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('calls onChange with the typed value', async function () {
    const onChange = vi.fn()
    const screen = await render(
      <TokenInput {...defaultProps} onChange={onChange} />,
    )

    await screen.getByRole('textbox', { name: 'Amount' }).fill('5')

    expect(onChange).toHaveBeenCalledExactlyOnceWith('5')
  })

  it('disables the input only when disabled is set', async function () {
    const screen = await render(<TokenInput {...defaultProps} />)
    const input = screen.getByRole('textbox', { name: 'Amount' })

    await expect.element(input).toBeEnabled()

    await screen.rerender(<TokenInput {...defaultProps} disabled />)

    await expect.element(input).toBeDisabled()
  })

  it('shows the fiat value of the typed amount', async function () {
    const screen = await renderWithFiat({ value: '1.5' })

    await expect.element(screen.getByText('$', { exact: true })).toBeVisible()
    await expect
      .element(screen.getByText(typedFiat, { exact: true }))
      .toBeVisible()
  })

  it('uses the given fiat balance component', async function () {
    const screen = await renderWithFiat({
      fiatBalanceComponent: CustomFiatBalance,
      value: '1.5',
    })

    await expect
      .element(screen.getByText(`custom ${typedFiat}`, { exact: true }))
      .toBeVisible()
    expect(screen.getByText(typedFiat, { exact: true }).query()).toBeNull()
  })

  it('shows the fiat balance override instead of the typed amount', async function () {
    const screen = await renderWithFiat({
      fiatBalance: {
        balance: BigInt(7),
        token: { ...token, symbol: 'OTHER' },
      },
      value: '1.5',
    })

    await expect
      .element(screen.getByText('7 OTHER success', { exact: true }))
      .toBeVisible()
    expect(screen.getByText(typedFiat, { exact: true }).query()).toBeNull()
  })

  it('shows no fiat value when the amount cannot be parsed', async function () {
    const screen = await renderWithFiat({ value: 'abc' })

    await expect.element(screen.getByText('$', { exact: true })).toBeVisible()
    expect(screen.getByText(/ success$/).query()).toBeNull()
  })

  it('hides the fiat value but keeps the bottom right node without showFiatBalance', async function () {
    const screen = await renderWithFiat({
      bottomRight: <span>Balance</span>,
      showFiatBalance: false,
      value: '1.5',
    })

    await expect.element(screen.getByText('Balance')).toBeVisible()
    expect(screen.getByText('$', { exact: true }).query()).toBeNull()
    expect(screen.getByText(typedFiat, { exact: true }).query()).toBeNull()
  })

  it('renders the header action and the footer', async function () {
    const screen = await render(
      <TokenInput
        {...defaultProps}
        footer={<p>Footer note</p>}
        headerAction={<button type="button">Settings</button>}
      />,
    )

    await expect
      .element(screen.getByRole('button', { name: 'Settings' }))
      .toBeVisible()
    await expect.element(screen.getByText('Footer note')).toBeVisible()
  })
})
