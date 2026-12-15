import { defineConfig } from '@playwright/test'

import { anvilUrl, ethereumAnvilUrl } from './e2e/anvil'
import { portalApiUrl, vetroApiUrl } from './e2e/fixtures/wallet'

const port = 5174
const baseURL = `http://localhost:${port}`
const isCI = !!process.env.CI

export default defineConfig({
  expect: { timeout: 30_000 },
  forbidOnly: isCI,
  fullyParallel: false,
  globalSetup: './e2e/globalSetup.ts',
  reporter: isCI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'on-failure' }]],
  testDir: './e2e',
  testMatch: /.*\.spec\.ts$/,
  timeout: 120_000,
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --port ${port} --strictPort`,
    env: {
      VITE_CUSTOM_RPC_URL_HEMI_MAINNET: anvilUrl,
      VITE_CUSTOM_RPC_URL_MAINNET: ethereumAnvilUrl,
      VITE_ENABLE_HEMI_EARN_PAGE: 'true',
      VITE_PORTAL_API_URL: portalApiUrl,
      VITE_VETRO_API_URL: vetroApiUrl,
    },
    reuseExistingServer: false,
    timeout: 120_000,
    url: baseURL,
  },
  workers: 1,
})
