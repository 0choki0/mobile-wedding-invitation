import { test, expect } from '@playwright/test'
import { defaults, parseConfig, storageKey } from '../src/draftModel'
import { accountNumberKeys } from '../src/accountPrivacy'
import { invitationCopy } from '../src/invitationVariants'

test('example accounts are visible and imported numbers remain unchanged', () => {
  for (const edition of ['main', 'a', 'b'] as const) {
    for (const key of accountNumberKeys) expect(invitationCopy(edition)[key]).toBe(defaults.copy[key])
  }
  const config = structuredClone(defaults)
  for (const key of accountNumberKeys) config.copy[key] = '123456-789012'
  const parsed = parseConfig(config)
  for (const key of accountNumberKeys) expect(parsed.copy[key]).toBe('123456-789012')
  config.copy.groomFamily1Number = ''
  expect(parseConfig(config).copy.groomFamily1Number).toBe('')
})

test('accounts can be copied, edited and saved without masking', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('draft/')
  await page.getByRole('button', { name: '신랑측 계좌 안내', exact: true }).click()
  await expect(page.locator('.groom .draft-account-number').first()).toHaveText(defaults.copy.groomAccountNumber)
  await page.locator('.groom .draft-account-copy').first().click()
  await expect(page.locator('.draft-account-status')).toHaveText('계좌번호를 복사했어요.')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(defaults.copy.groomAccountNumber)
  await page.locator('#edit-accounts summary').click()
  await page.getByLabel('마음 전하실 곳 · 신랑측 1 · 계좌번호', { exact: true }).fill('123456-789012')
  await page.reload()
  await expect(page.locator('.groom .draft-account-number').first()).toHaveText('123456-789012')
  const saved = await page.evaluate(key => localStorage.getItem(key), storageKey)
  expect(JSON.parse(saved!).copy.groomAccountNumber).toBe('123456-789012')
})

test('example map, route image and transport details remain available', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await expect(page.locator('.draft-location-destination')).toContainText('웨딩그룹 위더스 영등포')
  await expect(page.locator('.draft-transport')).toContainText('주차')
  await expect(page.locator('.draft-map-links > a')).toHaveCount(2)
  await expect(page.getByRole('button', { name: '셔틀버스 영상', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '약도', exact: true })).toHaveCount(0)
})
