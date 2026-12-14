import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { copyDefaults } from '../src/draftCopy'
import { invitationShare } from '../src/invitationShare'

test('customer copy, photo, music and route files are preserved in the release', () => {
  const baseline = JSON.parse(readFileSync('docs/customer-publication-baseline.json','utf8'))
  for (const [path, hash] of Object.entries(baseline.files)) {
    const bytes = /\.(?:tsx?|js|mjs|css|html|md|json)$/.test(path) ? Buffer.from(readFileSync(path,'utf8').replaceAll('\r\n','\n')) : readFileSync(path)
    expect(createHash('sha256').update(bytes).digest('hex'),path).toBe(hash)
  }
  expect(invitationShare().kakao.content.description).toContain(copyDefaults.ceremonyTime)
  expect(copyDefaults.ceremonyTime).toBe('12:50')
})

for (const edition of ['main','a','b'] as const) {
  test(`customer ${edition}: photos, content, metadata and bottom copy feedback survive publication`, async ({page,context,request}) => {
    await context.grantPermissions(['clipboard-read','clipboard-write'])
    await page.setViewportSize({width:375,height:812})
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(edition==='main'?'./':`invitation-${edition}/`)
    await expect(page.locator('.draft-couple strong')).toHaveText([copyDefaults.groom,copyDefaults.bride])
    await expect(page.locator('.draft-footer-verse')).toHaveText(copyDefaults.footerLabel)
    await expect(page.getByText('음악 출처',{exact:true})).toHaveCount(0)
    for (const scene of ['intro','main']) {
      const img=page.locator(`.draft-${scene === 'main' ? 'cover' : scene}-layer img`).first()
      const src=await img.getAttribute('src')
      expect(src).toMatch(/\?v=[a-f0-9]{64}$/)
      const assetPath=new URL(src!,page.url()).pathname
      const response=await request.get(src!)
      const relative=assetPath.split('/images/')[1]
      expect(response.ok()).toBe(true)
      expect((await response.body()).equals(readFileSync('public/images/'+relative))).toBe(true)
    }
    const shareUrl=await page.locator('meta[property="og:image"]').getAttribute('content')
    const sharePath=new URL(shareUrl!).pathname
    const share=await request.get(sharePath)
    expect((await share.body()).equals(readFileSync('public/images/share/wedding-main.jpg'))).toBe(true)
    await page.getByRole('button',{name:'주소복사',exact:true}).click()
    const toast=page.locator('.draft-toast')
    await expect(toast).toHaveText('주소를 복사했어요.')
    const position=async()=>toast.evaluate(el=>{const b=el.getBoundingClientRect();return {bottom:innerHeight-b.bottom,center:b.x+b.width/2}})
    expect(await position()).toEqual({bottom:24,center:187.5})
    await page.getByRole('button',{name:'신랑측 계좌 안내',exact:true}).click()
    await page.locator('.groom .draft-account-copy').first().click()
    await expect(toast).toHaveText('계좌번호를 복사했어요.')
    expect(await position()).toEqual({bottom:24,center:187.5})
    await page.getByRole('button',{name:'청첩장 링크 복사',exact:true}).click()
    await expect(toast).toHaveCount(1)
    await expect(toast).toHaveText('청첩장 링크를 복사했어요.')
    expect(await position()).toEqual({bottom:24,center:187.5})
    const photo=await request.get('images/draft/gallery/01-320.webp')
    expect(createHash('sha256').update(await photo.body()).digest('hex')).toBe(createHash('sha256').update(readFileSync('public/images/draft/gallery/01-320.webp')).digest('hex'))
  })
}
