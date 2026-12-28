import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'

export function launchBrowser() {
  // The cloud environment ships Chromium, while local setups may use Chrome.
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  return chromium.launch(
    executablePath ? { executablePath } : { channel: 'chrome' },
  )
}
