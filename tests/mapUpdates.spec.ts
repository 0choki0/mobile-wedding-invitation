import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

test.use({ baseURL:'http://127.0.0.1:5175/mobile-wedding-invitation/', hasTouch:true, isMobile:true, viewport:{width:320,height:740} })

test('route map spans the frame and the translucent arrows overlay the image', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.goto('./')
  const frame = page.locator('.draft-venue-frame')
  const img = frame.locator('.draft-route-image img')
  await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
  const metrics = await frame.evaluate(node => {
    const bounds = node.closest('.draft-location-route-map')!.getBoundingClientRect()
    const map = node.querySelector('.draft-route-image')!.getBoundingClientRect()
    const arrows = [...node.querySelectorAll('.draft-venue-arrow')].map(arrow => {
      const box = arrow.getBoundingClientRect()
      return { inside:box.left > map.left && box.right < map.right && box.top > map.top && box.bottom < map.bottom,
        alpha:Number(getComputedStyle(arrow).backgroundColor.match(/rgba\(.+, ([\d.]+)\)$/)?.[1]) }
    })
    return { width:map.width, frameWidth:bounds.width, ratio:map.width / map.height, arrows }
  })
  expect(metrics.width).toBeCloseTo(metrics.frameWidth, 0)
  expect(metrics.ratio).toBeCloseTo(1.5, 2)
  expect(metrics.arrows).toHaveLength(2)
  for (const { inside, alpha } of metrics.arrows) {
    expect(inside).toBe(true)
    expect(alpha).toBeGreaterThan(0)
    expect(alpha).toBeLessThan(1)
  }
  await frame.getByRole('button', { name:'다음 이미지' }).click()
  await expect(frame.locator('.draft-venue-slide:not([inert])')).toHaveAttribute('aria-label', /^2 /)
  await frame.getByRole('button', { name:'이전 이미지' }).click()
  await expect(img).toBeVisible()
})

for (const edition of ['main','a','b']) {
  test(edition + ': two rows of map controls and an undistorted inline route map', async ({page,context}) => {
    await context.grantPermissions(['clipboard-read','clipboard-write'])
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(edition==='main'?'./':'invitation-'+edition+'/')
    const toggle=page.getByRole('button',{name:'예식 일정 요약 접기'})
    if(await toggle.isVisible())await toggle.click()
    await page.locator('.draft-location').scrollIntoViewIfNeeded()
    const controls=page.locator('.draft-map-links > a,.draft-map-links > button')
    await expect(controls).toHaveText(['네이버 지도','카카오맵','티맵','주소복사'])
    const boxes=await controls.evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}))
    expect(boxes[0].y).toBeCloseTo(boxes[1].y,1)
    expect(boxes[2].y).toBeCloseTo(boxes[3].y,1)
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y+boxes[0].height)
    expect(boxes[0].x).toBeCloseTo(boxes[2].x,1)
    expect(boxes[1].x).toBeCloseTo(boxes[3].x,1)
    await expect(page.getByRole('link',{name:'티맵',exact:true})).toHaveAttribute('href','https://tmap.life/2c2bb437')
    const icon=page.getByRole('link',{name:'티맵',exact:true}).locator('img')
    await expect.poll(()=>icon.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0)
    await page.getByRole('button',{name:'주소복사',exact:true}).click()
    await expect(page.getByRole('status').filter({hasText:'주소를 복사했어요.'})).toBeVisible()
    expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('서울특별시 영등포구 영중로 55 (영등포동6가 7)')
    const img=page.locator('.draft-location-route-map .draft-route-image img')
    await expect.poll(()=>img.evaluate((node:HTMLImageElement)=>node.naturalWidth)).toBe(1600)
    const ratio=await img.evaluate((node:HTMLImageElement)=>{const r=node.getBoundingClientRect();return {natural:node.naturalWidth/node.naturalHeight,rendered:r.width/r.height,width:r.width,height:r.height}})
    expect(ratio.rendered).toBeCloseTo(ratio.natural,3)
    expect(ratio.width).toBeGreaterThan(ratio.height)
    await expect(img).toHaveCSS('object-fit','contain')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    if(edition==='main')await page.locator('.draft-location').screenshot({path:'test-results/map-controls-320.png'})
  })

  test(edition + ': tap closes the schedule and a leftward touch swipe reopens it', async ({page,context}) => {
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(edition==='main'?'./':'invitation-'+edition+'/')
    const panel=page.locator('.draft-event-float')
    await page.getByRole('button',{name:'예식 일정 요약 접기'}).click()
    const handle=page.getByRole('button',{name:'예식 일정 요약 열기'})
    await expect(handle).toHaveAttribute('aria-expanded','false')
    await expect(panel).toHaveClass(/is-collapsed/)
    const box=(await handle.boundingBox())!
    const cdp=await context.newCDPSession(page)
    const x=Math.min(box.x+box.width/2,315),y=box.y+box.height/2
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-16,y}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-64,y:y+2}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await expect(page.getByRole('button',{name:'예식 일정 요약 접기'})).toHaveAttribute('aria-expanded','true')
    await expect(panel).not.toHaveClass(/is-collapsed/)
    await page.getByRole('button',{name:'예식 일정 요약 접기'}).press('Escape')
    await expect(panel).toHaveClass(/is-collapsed/)
    await page.reload()
    await expect(page.getByRole('button',{name:'예식 일정 요약 열기'})).toHaveAttribute('aria-expanded','false')
    await page.getByRole('button',{name:'예식 일정 요약 열기'}).press('Enter')
    await expect(panel).not.toHaveClass(/is-collapsed/)
  })
}

test('all share cards use the supplied top-aligned photo with matching metadata', async ({page,request}) => {
  for(const variant of ['main','a','b']) {
    const file='public/images/share/wedding-'+variant+'.jpg'
    const metadata=await sharp(readFileSync(file)).metadata()
    expect(metadata.width).toBe(1200)
    expect(metadata.height).toBe(600)
    const original=readFileSync('public/images/share/wedding-main.jpg')
    expect(readFileSync(file).equals(original)).toBe(true)
    await page.goto(variant==='main'?'./':'invitation-'+variant+'/')
    const url=(await page.locator('meta[property="og:image"]').getAttribute('content'))!
    expect(url).toContain('/images/share-preview/wedding-')
    expect(url).not.toContain('illustration-20261125')
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content','600')
    const asset=new URL(url)
    const response=await request.get(asset.pathname+asset.search)
    expect(response.ok()).toBe(true)
    expect((await response.body()).equals(original)).toBe(true)
  }
})
