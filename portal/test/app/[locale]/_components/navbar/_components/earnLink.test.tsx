import { EarnLink } from 'app/[locale]/_components/navbar/_components/earnLink'
import en from 'messages/en.json'
import es from 'messages/es.json'
import pt from 'messages/pt.json'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('hooks/useNetworkType', () => ({
  defaultNetworkType: 'mainnet',
  useNetworkType: () => ['mainnet', vi.fn()],
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))

const renderAt = (path: string, { locale = 'en', messages = en } = {}) =>
  render(
    <IntlProvider locale={locale} messages={messages}>
      <MemoryRouter initialEntries={[path]}>
        <EarnLink />
      </MemoryRouter>
    </IntlProvider>,
  )

const getLink = (screen: Awaited<ReturnType<typeof renderAt>>) =>
  screen.getByRole('link', { exact: true, name: 'Earn by Vetro' })

describe('EarnLink', function () {
  it('should link to Hemi Earn', async function () {
    const screen = await renderAt('/en/tunnel')
    await expect
      .element(getLink(screen))
      .toHaveAttribute('href', '/en/hemi-earn')
  })

  it.each([
    '/en/hemi-earn',
    '/en/hemi-earn/vault/0x0000000000000000000000000000000000000001',
  ])('should be the current page at %s', async function (path) {
    const screen = await renderAt(path)
    await expect
      .element(getLink(screen))
      .toHaveAttribute('aria-current', 'page')
  })

  it('should not be the current page on Hemi Stake', async function () {
    const screen = await renderAt('/en/hemi-stake')
    await expect.element(getLink(screen)).not.toHaveAttribute('aria-current')
  })

  it.each([
    { locale: 'es', messages: es, name: 'Earn por Vetro' },
    { locale: 'pt', messages: pt, name: 'Earn pela Vetro' },
  ])(
    'should keep the Earn name in $locale',
    async function ({ locale, messages, name }) {
      const screen = await renderAt(`/${locale}/tunnel`, { locale, messages })
      await expect
        .element(screen.getByRole('link', { exact: true, name }))
        .toBeVisible()
    },
  )
})
