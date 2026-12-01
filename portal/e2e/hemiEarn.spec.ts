import { TEST_ADDRESS } from '@hemilabs/anvil-fork-setup/utils'
import { expect } from '@playwright/test'
import { parseUnits } from 'viem'
import { balanceOf } from 'viem-erc20/actions'

import { createHemiClient } from './anvil'
import { test } from './fixtures/wallet'
import { hemiBtcAddress, svetBtcAddress } from './hemiEarn'

test('deposits hemiBTC into Hemi Earn', async function ({ page }) {
  const client = createHemiClient()
  const getBalance = (address: `0x${string}`) =>
    balanceOf(client, { account: TEST_ADDRESS, address })
  const [sharesBefore, hemiBtcBefore] = await Promise.all([
    getBalance(svetBtcAddress),
    getBalance(hemiBtcAddress),
  ])

  await page.goto('/en/hemi-earn')
  await page.getByRole('link', { name: 'Manage' }).click()
  await page.getByRole('textbox', { name: 'Deposit' }).fill('1')
  await page.getByRole('button', { name: 'Approve and Deposit' }).click()
  await page.getByRole('button', { name: 'Confirm in wallet' }).click()

  await expect
    .poll(() => getBalance(svetBtcAddress))
    .toBe(sharesBefore + parseUnits('1', 18))
  expect(await getBalance(hemiBtcAddress)).toBe(
    hemiBtcBefore - parseUnits('1', 8),
  )
  await expect(page.getByText('Confirmed', { exact: true })).toHaveCount(2)
})
