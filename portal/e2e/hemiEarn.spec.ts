import { TEST_ADDRESS } from '@hemilabs/anvil-fork-setup/utils'
import { expect } from '@playwright/test'
import { hemiEarnAgentAddress } from '@vetro-protocol/hemi-earn'
import { parseUnits } from 'viem'
import { getBlock, getBlockNumber, getContractEvents } from 'viem/actions'
import { balanceOf } from 'viem-erc20/actions'

import { advanceChainTime, createHemiClient } from './anvil'
import { test } from './fixtures/wallet'
import {
  claimUnstake,
  depositToHemiEarn,
  hemiBtcAddress,
  svetBtcAddress,
  unstakeRequestedEvent,
} from './hemiEarn'

test('deposits hemiBTC into Hemi Earn', async function ({ page }) {
  const client = createHemiClient()
  const getBalance = (address: `0x${string}`) =>
    balanceOf(client, { account: TEST_ADDRESS, address })
  const [sharesBefore, hemiBtcBefore] = await Promise.all([
    getBalance(svetBtcAddress),
    getBalance(hemiBtcAddress),
  ])

  await page.goto('/en/hemi-earn')
  await page
    .getByRole('link', { name: 'Manage' })
    .and(page.locator(`[href="/en/hemi-earn/vault/${svetBtcAddress}"]`))
    .click()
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

test('withdraws hemiBTC from Hemi Earn once the keeper claims it after the cooldown', async function ({
  page,
}) {
  const client = createHemiClient()
  const getBalance = (address: `0x${string}`) =>
    balanceOf(client, { account: TEST_ADDRESS, address })
  await depositToHemiEarn(parseUnits('1', 8))
  const [sharesBefore, hemiBtcBefore, fromBlock] = await Promise.all([
    getBalance(svetBtcAddress),
    getBalance(hemiBtcAddress),
    getBlockNumber(client),
  ])

  await page.goto('/en/hemi-earn')
  await page
    .getByRole('link', { name: 'Manage' })
    .and(page.locator(`[href="/en/hemi-earn/vault/${svetBtcAddress}"]`))
    .click()
  await page.getByRole('button', { exact: true, name: 'Withdraw' }).click()
  await page
    .getByRole('textbox', { name: 'Share token available to withdraw' })
    .fill('1')
  await page.getByRole('button', { name: 'Approve and Withdraw' }).click()
  await page.getByRole('button', { name: 'Confirm in wallet' }).click()

  await expect
    .poll(() => getBalance(svetBtcAddress))
    .toBe(sharesBefore - parseUnits('1', 18))
  expect(await getBalance(hemiBtcAddress)).toBe(hemiBtcBefore)
  await expect(
    page.getByText('Wait for the 1 day cooldown period'),
  ).toBeVisible()

  const unstakeRequests = await getContractEvents(client, {
    abi: [unstakeRequestedEvent],
    address: hemiEarnAgentAddress,
    eventName: 'UnstakeRequested',
    fromBlock,
  })
  expect(unstakeRequests).toHaveLength(1)
  const [unstakeRequest] = unstakeRequests
  const { timestamp } = await getBlock(client)
  await advanceChainTime(
    Number(unstakeRequest.args.claimableAt! - timestamp) + 1,
  )
  await claimUnstake(unstakeRequest.args.requestId!)

  expect(await getBalance(hemiBtcAddress)).toBe(
    hemiBtcBefore + parseUnits('1', 8),
  )
})
