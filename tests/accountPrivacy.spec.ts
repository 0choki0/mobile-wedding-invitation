import { test, expect } from '@playwright/test'
import { defaults, parseConfig, storageKey } from '../src/draftModel'
import { accountNumberKeys, maskedAccount } from '../src/accountPrivacy'
import { invitationCopy } from '../src/invitationVariants'

test('all editions and imported legacy drafts expose only masked accounts', () => {
  for (const edition of ['main', 'a', 'b'] as const) {
    for (const key of accountNumberKeys) expect(['', maskedAccount]).toContain(invitationCopy(edition)[key])
  }
  const legacy = structuredClone(defaults)
  for (const key of accountNumberKeys) legacy.copy[key] = '123456-789012'
  const safe = parseConfig(legacy)
  for (const key of accountNumberKeys) expect(safe.copy[key]).toBe(maskedAccount)
  expect(JSON.stringify(safe)).not.toContain('123456-789012')
  legacy.copy.groomFamily1Number = ''
  expect(parseConfig(legacy).copy.groomFamily1Number).toBe('')
})

test('legacy local storage is sanitized in preview and accounts cannot be copied', async ({ page }) => {
  const legacy = structuredClone(defaults)
  legacy.copy.groomAccountNumber = '123456-789012'
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: storageKey, value: legacy })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('draft/?mode=preview')
  await expect(page.locator('.draft-accounts')).toBeAttached()
  await expect(page.locator('.draft-accounts')).not.toContainText('123456-789012')
  await expect(page.getByRole('button', { name: /계좌번호 복사/ })).toHaveCount(0)
  const saved = await page.evaluate(key => localStorage.getItem(key), storageKey)
  expect(saved).not.toContain('123456-789012')
  expect(JSON.parse(saved!).copy.groomAccountNumber).toBe(maskedAccount)
})
