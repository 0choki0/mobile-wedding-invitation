import { test, expect } from '@playwright/test'

test('address, account and link notifications all slide up from the viewport bottom', async ({page,context}) => {
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.setViewportSize({width:375,height:812})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('invitation-b/')
  await page.getByRole('button',{name:'신랑측 계좌 안내',exact:true}).click()
  await page.emulateMedia({reducedMotion:'no-preference'})
  for(const [selector,message] of [
    ['.draft-map-links button','주소를 복사했어요.'],
    ['.groom .draft-account-copy','계좌번호를 복사했어요.'],
    ['.draft-share-actions button','청첩장 링크를 복사했어요.'],
  ]) {
    await page.locator(selector).first().click()
    const toast=page.locator('.draft-toast')
    await expect(toast).toHaveText(message)
    const motion=await toast.evaluate(el=>{
      const animation=el.getAnimations()[0]
      if(!animation)throw new Error('Slide-in animation missing')
      animation.pause();animation.currentTime=0
      const start=el.getBoundingClientRect()
      animation.finish()
      const end=el.getBoundingClientRect()
      return {body:el.parentElement===document.body,startBelowViewport:start.top>=innerHeight,
        bottom:innerHeight-end.bottom,center:end.x+end.width/2,animation:getComputedStyle(el).animationName}
    })
    expect(motion).toEqual({body:true,startBelowViewport:true,bottom:24,center:187.5,animation:'draft-toast-enter'})
    await page.mouse.wheel(0,-150)
    expect(await toast.evaluate(el=>innerHeight-el.getBoundingClientRect().bottom)).toBe(24)
  }
})

test('schedule expanded and collapsed buttons do not change layout or colors on hover', async ({page})=>{
  await page.setViewportSize({width:375,height:812})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('./')
  const toggle=page.locator('.draft-event-float-toggle')
  const appearance=()=>toggle.evaluate(el=>{
    const r=el.getBoundingClientRect(),s=getComputedStyle(el)
    return {x:r.x,y:r.y,width:r.width,height:r.height,padding:s.padding,background:s.backgroundColor,color:s.color}
  })
  for(const collapsed of [false,true]) {
    await page.mouse.move(0,0)
    await expect(toggle).toHaveAttribute('aria-expanded',String(!collapsed))
    const before=await appearance()
    await toggle.hover()
    expect(await appearance()).toEqual(before)
    if(!collapsed)await toggle.click()
  }
})

test('music defaults to ON, retries blocked autoplay on a gesture, and respects manual OFF', async ({page})=>{
  await page.addInitScript(()=>{
    let calls=0
    Object.defineProperty(window,'musicPlayAttempts',{get:()=>calls})
    HTMLMediaElement.prototype.play=function(){
      calls++
      if(calls===1)return Promise.reject(new DOMException('Gesture required','NotAllowedError'))
      this.dispatchEvent(new Event('playing'))
      return Promise.resolve()
    }
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('./')
  const toggle=page.getByRole('switch',{name:'배경음악',exact:true})
  await expect(toggle).toHaveAttribute('aria-checked','true')
  await page.getByRole('button',{name:'신랑측 계좌 안내',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'musicPlayAttempts'))).toBeGreaterThanOrEqual(2)
  await expect(toggle).toHaveAttribute('aria-checked','true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked','false')
  await page.evaluate(()=>document.querySelector('audio')!.dispatchEvent(new Event('playing')))
  await expect(toggle).toHaveAttribute('aria-checked','false')
  const attempts=await page.evaluate(()=>Reflect.get(window,'musicPlayAttempts'))
  await page.locator('.draft-couple strong').first().click()
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  expect(await page.evaluate(()=>Reflect.get(window,'musicPlayAttempts'))).toBe(attempts)
  await expect(toggle).toHaveAttribute('aria-checked','false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked','true')
  expect(await page.evaluate(()=>Reflect.get(window,'musicPlayAttempts'))).toBeGreaterThan(attempts)
})
