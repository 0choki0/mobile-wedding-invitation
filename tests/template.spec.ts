import { test, expect } from '@playwright/test'
import { defaults, parseConfig } from '../src/draftModel'
import { createWeddingCalendar } from '../src/draftCalendarFile'

test('blank dates round-trip and only configured dates create a calendar', () => {
  expect(parseConfig(defaults).copy.ceremonyDate).toBe('')
  expect(createWeddingCalendar(defaults.copy)).toBeNull()
  const copy = { ...defaults.copy, ceremonyDate: '2028-02-29', ceremonyTime: '12:00', ceremonyEndTime: '13:00' }
  expect(createWeddingCalendar(copy)).toContain('DTSTART:20280229T030000Z')
  expect(createWeddingCalendar(copy)).toContain('SUMMARY:000 ♥ 000 결혼식')
  expect(() => parseConfig({ ...defaults, copy: { ...copy, ceremonyDate: '2028-02-30' } })).toThrow()
})

test('blank invitation has no stale map or calendar and dates can be entered and cleared', async ({ page }) => {
  await page.goto('draft/')
  await expect(page.locator('.draft-date-text')).toContainText('0000년 00월 00일')
  await expect(page.locator('.draft-location-map')).toContainText('예식 장소가 정해지면')
  await expect(page.locator('.draft-map-links, .draft-calendar-add, .draft-countdown')).toHaveCount(0)
  await page.locator('#edit-date summary').click()
  await page.getByLabel('예식 일시 · 예식 날짜', { exact: true }).fill('2028-02-29')
  await page.getByLabel('예식 일시 · 예식 시간', { exact: true }).fill('12:00')
  await page.getByLabel('예식 일시 · 캘린더 종료 시간', { exact: true }).fill('13:00')
  await expect(page.locator('.draft-calendar-add')).toHaveAttribute('href', /^blob:/)
  await page.reload()
  await expect(page.locator('.draft-date-text')).toContainText('2028년 2월 29일')
  await page.locator('#edit-date summary').click()
  await page.getByLabel('예식 일시 · 예식 날짜', { exact: true }).fill('')
  await expect(page.locator('.draft-calendar-add')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.draft-date-text')).toContainText('0000년 00월 00일')
})
