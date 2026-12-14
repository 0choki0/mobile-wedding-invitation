import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { galleryPhotos } from '../src/draftGallery'

const manifest = JSON.parse(readFileSync('docs/illustration-assets.json', 'utf8')) as { assets: Record<string, string> }

test('every published illustration matches the reviewed asset, including share cards', async ({ request }) => {
  for (const [path, hash] of Object.entries(manifest.assets)) {
    const response = await request.get(path.replace('public/', ''))
    expect(response.ok(), path).toBe(true)
    expect(createHash('sha256').update(await response.body()).digest('hex'), path).toBe(hash)
  }
})

for (const edition of ['main', 'a', 'b']) {
  test(`archive ${edition} retains gallery order and shows example accounts`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(edition === 'main' ? './' : `invitation-${edition}/`)
    await expect(page.locator('.draft-intro-layer')).toHaveCount(0)
    await page.getByRole('button', { name: '신랑측 계좌 안내', exact: true }).click()
    await page.getByRole('button', { name: '신부측 계좌 안내', exact: true }).click()
    await expect(page.locator('.draft-account-number')).toHaveText(edition === 'main' ? ['313502-04-159419','246240-06-9376','3333049175496','115-02-221870','205103-56-056736'] : ['246240-06-9376','313502-04-159419','115-02-221870','205103-56-056736','3333049175496'])
    await expect(page.getByRole('button', { name: /계좌번호 복사/ })).toHaveCount(5)
    await expect(page.locator('.draft-account-status')).toContainText('복사')
    await page.getByRole('button', { name: '1번 사진 보기', exact: true }).click()
    await expect(page.locator('.draft-lightbox-slide img')).toHaveCount(27)
    expect(await page.locator('.draft-lightbox-slide img').evaluateAll(images => images.map(image => image.getAttribute('alt'))))
      .toEqual(galleryPhotos.map(id => `${id}번째 웨딩 사진`))
    for (const image of await page.locator('.draft-lightbox-slide img').all()) {
      await expect(image).toHaveAttribute('src', /\.webp\?v=illustration-20261125$/)
    }
    await page.getByRole('button', { name: '사진 보기 닫기' }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('Design Lab retains all concepts, filters, selection and the full invitation', async ({ page }) => {
  await page.goto('design-lab/')
  await expect(page.locator('.concept-card')).toHaveCount(24)
  await page.getByRole('button', { name: 'Warm', exact: true }).click()
  await expect(page.locator('.concept-card')).toHaveCount(13)
  await page.getByRole('button', { name: 'Modern', exact: true }).click()
  await expect(page.locator('.concept-card')).toHaveCount(11)
  await page.getByRole('button', { name: '전체', exact: true }).click()
  await page.getByRole('button', { name: '후보 선택', exact: true }).first().click()
  await page.reload()
  await expect(page.locator('.concept-card[data-selected="true"]')).toHaveCount(1)
  const href = await page.locator('.open-concept').first().getAttribute('href')
  await page.goto(href!)
  await expect(page.locator('.full-invitation')).toBeVisible()
})
