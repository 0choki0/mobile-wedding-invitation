import { test, expect } from '@playwright/test'
import { invitationShare } from '../src/invitationShare'

test('sharing data preserves each published edition and never shares the editor', () => {
  const base = 'http://localhost:5173/mobile-wedding-invitation/'
  for (const variant of ['main', 'a', 'b'] as const) {
    const data = invitationShare(variant)
    const url = base + (variant === 'main' ? '' : `invitation-${variant}/`)
    expect(data.url).toBe(url)
    expect(data.title).toBe('000 ♥ 000 결혼합니다')
    expect(data.text).toBe('0000년 00월 00일 시간 미정 · 000 웨딩홀 00층 000홀')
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
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(invitationShare('b').url)
})
