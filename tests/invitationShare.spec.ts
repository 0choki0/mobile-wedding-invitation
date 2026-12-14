import { test, expect } from '@playwright/test'
import { invitationShare } from '../src/invitationShare'

test('sharing data preserves each published edition and never shares the editor', () => {
  const base = 'http://localhost:5173/mobile-wedding-invitation/'
  for (const variant of ['main', 'a', 'b'] as const) {
    const data = invitationShare(variant)
    const url = base + (variant === 'main' ? '' : `invitation-${variant}/`)
    expect(data.url).toBe(url)
    expect(data.title).toBe('이준호 ♥ 전예슬 결혼합니다')
    expect(data.text).toBe('2027년 3월 13일 토요일 오후 1시 · 웨딩그룹 위더스 영등포 8층 엘린홀')
    expect(data.kakao.content.description).toBe(data.text)
    expect(data.native).toEqual({url})
    expect(data.native).not.toHaveProperty('text')
    expect(data.native).not.toHaveProperty('title')
    expect(data.kakao.content.link).toEqual({mobileWebUrl:url,webUrl:url})
    expect(data.kakao.buttons[0].link).toEqual(data.kakao.content.link)
    expect(data.kakao.content.imageUrl).toBe(`${base}images/share/wedding-${variant}.jpg?v=illustration-20261125`)
  }
  expect(invitationShare().url).toBe(base)
})

test('sharing buttons have equal vertical spacing even after copying', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({width:375,height:812})
  await page.goto('invitation-b/')
  await page.getByRole('button',{name:'청첩장 링크 복사',exact:true}).click()
  await expect(page.locator('.draft-share-status')).toHaveText('청첩장 링크를 복사했어요.')
  const spacing = await page.locator('.draft-share').evaluate(section => {
    const outer = section.getBoundingClientRect()
    const buttons = section.querySelector('.draft-share-actions')!.getBoundingClientRect()
    return {top:buttons.top-outer.top,bottom:outer.bottom-buttons.bottom}
  })
  expect(spacing).toEqual({top:30,bottom:30})
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.locator('meta[property="og:url"]').getAttribute('content'))
})

test('mobile copy notifications share one bottom toast and restart its timer', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width:375, height:812 })
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.goto('invitation-b/')
  await page.getByRole('button', { name:'청첩장 링크 복사', exact:true }).click()
  const toast = page.locator('.draft-toast')
  await expect(toast).toHaveText('청첩장 링크를 복사했어요.')
  const position = async () => toast.evaluate(el => {
    const box = el.getBoundingClientRect()
    return { bottom:window.innerHeight - box.bottom, center:box.x + box.width / 2,
      font:getComputedStyle(el).fontSize, position:getComputedStyle(el).position }
  })
  const linkPosition = await position()
  expect(linkPosition).toEqual({ bottom:24, center:187.5, font:'15px', position:'fixed' })
  await page.getByRole('button', { name:'신랑측 계좌 안내', exact:true }).click()
  const account = page.locator('.groom .draft-account-copy').first()
  await account.click()
  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveText('계좌번호를 복사했어요.')
  expect(await position()).toEqual(linkPosition)
  await page.clock.install()
  await account.click()
  await page.clock.fastForward(3000)
  await account.click()
  await page.clock.fastForward(3000)
  await expect(toast).toBeVisible()
  await page.clock.fastForward(1600)
  await expect(toast).toBeHidden()
})

test('calendar address feedback stays above its modal at the same viewport bottom', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width:375, height:812 })
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value:'Mozilla/5.0 (Linux; Android 15) KAKAOTALK 26.0' }))
  await page.goto('invitation-b/')
  await page.getByRole('link', { name:'결혼식 일정 캘린더에 추가' }).click()
  await page.getByRole('button', { name:'청첩장 주소 복사', exact:true }).click()
  const toast = page.locator('.draft-toast')
  await expect(toast).toHaveText('주소를 복사했어요. Chrome 주소창에 붙여 넣어주세요.')
  await expect(toast).toBeVisible()
  expect(await toast.evaluate(el => {
    const box = el.getBoundingClientRect()
    const center = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
    return { bottom:window.innerHeight - box.bottom, center:box.x + box.width / 2,
      font:getComputedStyle(el).fontSize, modal:!!el.closest('dialog[open]'), unobscured:center?.tagName === 'DIALOG' }
  })).toEqual({ bottom:24, center:187.5, font:'15px', modal:true, unobscured:true })
})
