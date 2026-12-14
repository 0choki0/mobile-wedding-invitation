const supplied = {
  "coverGroomName": "",
  "coverBrideName": "",
  "groom": "이준호",
  "bride": "전예슬",
  "groomParents": "故)이상원 · 신유의 아들",
  "brideParents": "전명수 · 정은희의 딸",
  "greetingMessage": "",
  "scriptureKorean": "31 \"이러므로 사람이 부모를 떠나 그의 아내와 연합해 둘이 한 육체가 될 것이다.\"\n32 이 비밀이 큽니다. 나는 지금 그리스도와 교회에 관해 말하고 있습니다.",
  "scriptureEnglish": "31 \"Therefore a man shall leave his father and mother and hold fast to his wife, and the two shall become one flesh.\"\n32 This mystery is profound, and I am saying that it refers to Christ and the church.",
  "dateYear": "2027 · OUR DAY",
  "dateStamp": "03. 13. SAT",
  "dateText": "2027년 3월 13일 토요일\n오후 1시",
  "ceremonyDate": "2027-03-13",
  "ceremonyTime": "13:00",
  "ceremonyEndTime": "",
  "venueName": "웨딩그룹 위더스 영등포",
  "venueHall": "8층 엘린홀",
  "venueAddress": "서울특별시 영등포구 영중로 55 (영등포동6가 7)",
  "venuePhone": "02-6418-3000",
  "transitStop": "5호선 영등포시장역 4번 출구, 도보 1분",
  "transport": "지하철 이용 시\n5호선 영등포시장역 4번 출구, 도보 1분\n1호선 영등포역 하차 후 영등포 뉴타운 지하상가 4번 출구 (새길병원 방면)\n\n버스 이용 시\n영등포시장 정류장 하차\n간선버스 : 605, 661, 761\n지선버스 : 5616, 5714, 6514\n광역버스 : 9707\n직행버스 : 1082, 1500, 8000, 9030, G6002\n좌석버스 : 700, 830, 870, 871\n일반버스 : 5, 60, 60-3, 88\n공항버스 : 6007\n\n자가용 이용 시\n내비게이션에 '웨딩그룹 위더스 영등포' 또는 '서울 영등포구 영중로 55'를 검색해 주세요.\n\n주차 안내\n예식장 건물 내 주차장을 이용하실 수 있습니다.",
  "groomAccountName": "이준호",
  "groomAccountBank": "국민은행",
  "groomAccountNumber": "313502-04-159419",
  "groomFamily1Name": "신유",
  "groomFamily1Bank": "국민은행",
  "groomFamily1Number": "246240-06-9376",
  "groomFamily2Name": "",
  "groomFamily2Bank": "",
  "groomFamily2Number": "",
  "brideAccountName": "전예슬",
  "brideAccountBank": "카카오뱅크",
  "brideAccountNumber": "3333049175496",
  "brideFamily1Name": "전명수",
  "brideFamily1Bank": "농협은행",
  "brideFamily1Number": "115-02-221870",
  "brideFamily2Name": "정은희",
  "brideFamily2Bank": "농협은행",
  "brideFamily2Number": "205103-56-056736",
  "footerLabel": "에베소서 5:31–32 · Ephesians 5:31–32"
}
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { copyDefaults } from '../src/draftCopy'
import { invitationCopy } from '../src/invitationVariants'
import { invitationShare } from '../src/invitationShare'
import { createWeddingCalendar } from '../src/draftCalendarFile'
import { parseConfig, defaults } from '../src/draftModel'

test('all supplied details and the five accounts are preserved in every edition', () => {
  expect(copyDefaults).toMatchObject(supplied)
  for (const edition of ['main','a','b'] as const) {
    expect(invitationCopy(edition)).toEqual(copyDefaults)
    const share = invitationShare(edition)
    expect(share.title).toBe('이준호 ♥ 전예슬 결혼합니다')
    expect(share.text).toBe('2027년 3월 13일 토요일 오후 1시 · 웨딩그룹 위더스 영등포 8층 엘린홀')
    const parsed = parseConfig({...defaults,copy:invitationCopy(edition)})
    expect(parsed.copy.brideFamily2Number).toBe('205103-56-056736')
  }
})

test('calendar contains the Korean ceremony instant without inventing an end time', () => {
  const ics = createWeddingCalendar(copyDefaults)!.replace(/\r\n /g,'')
  expect(ics).toContain('DTSTART:20270313T040000Z')
  expect(ics).toContain('SUMMARY:이준호 ♥ 전예슬 결혼식')
  expect(ics).toContain('웨딩그룹 위더스 영등포 · 8층 엘린홀')
  expect(ics).not.toContain('DTEND:')
  expect(createWeddingCalendar({...copyDefaults,ceremonyEndTime:'14:00'})).toContain('DTEND:20270313T050000Z')
  expect(createWeddingCalendar({...copyDefaults,ceremonyEndTime:'12:00'})).toBeNull()
  for (const path of ['index.html','invitation-a/index.html','invitation-b/index.html']) {
    const html=readFileSync(path,'utf8')
    expect(html).toContain('이준호 ♥ 전예슬 결혼합니다')
    expect(html).toContain('2027년 3월 13일 토요일 오후 1시')
    expect(html).not.toContain('000 웨딩홀')
  }
})

for (const edition of ['main','a','b'] as const) {
  test(edition + ' displays and copies all accounts without mobile overflow', async ({page,context}) => {
    await context.grantPermissions(['clipboard-read','clipboard-write'])
    await page.setViewportSize({width:320,height:740})
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(edition==='main'?'./':'invitation-'+edition+'/')
    await expect(page.locator('.draft-couple strong')).toHaveText(['이준호','전예슬'])
    await expect(page.locator('.draft-couple small')).toHaveText(['故)이상원 · 신유의 아들','전명수 · 정은희의 딸'])
    await expect(page.locator('.draft-scripture blockquote[lang=ko] p')).toHaveText(supplied.scriptureKorean)
    await expect(page.locator('.draft-scripture blockquote[lang=en] p')).toHaveText(supplied.scriptureEnglish)
    await expect(page.locator('.draft-date-text')).toContainText('2027년 3월 13일 토요일')
    await expect(page.locator('.draft-date-text')).toContainText('오후 1시')
    await expect(page.locator('.draft-ceremony-venue')).toHaveText('웨딩그룹 위더스 영등포 8층 엘린홀')
    await expect(page.locator('.draft-venue-phone')).toHaveAttribute('href','tel:0264183000')
    await expect(page.locator('.draft-location-destination a')).toHaveAttribute('href',/map\.naver\.com/)
    expect(decodeURIComponent(await page.locator('.draft-location-destination a').getAttribute('href')||'')).toContain('웨딩그룹 위더스 영등포')
    for (const text of ['9707','1082, 1500, 8000, 9030, G6002','5, 60, 60-3, 88','6007','새길병원 방면']) await expect(page.locator('.draft-transport')).toContainText(text)
    await expect(page.getByRole('button',{name:'셔틀버스 영상',exact:true})).toHaveCount(0)
    await expect(page.getByRole('button',{name:'약도',exact:true})).toHaveCount(0)
    await page.getByRole('button',{name:'신랑측 계좌 안내',exact:true}).click()
    await page.getByRole('button',{name:'신부측 계좌 안내',exact:true}).click()
    await expect(page.locator('.groom .draft-account-number')).toHaveText(edition==='main'?['313502-04-159419','246240-06-9376']:['246240-06-9376','313502-04-159419'])
    await expect(page.locator('.bride .draft-account-number')).toHaveText(edition==='main'?['3333049175496','115-02-221870','205103-56-056736']:['115-02-221870','205103-56-056736','3333049175496'])
    for(const button of await page.locator('.draft-account-copy').all()) {
      const number=await button.locator('.draft-account-number').innerText()
      await button.click()
      expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(number)
      expect(await button.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    const href=await page.locator('.draft-calendar-add').getAttribute('href')
    const response=await page.request.get(href!)
    expect(response.ok()).toBe(true)
    expect(await response.text()).toContain('DTSTART:20270313T040000Z')
    if(edition==='main') await page.screenshot({path:'test-results/wedding-main-320.png',fullPage:true})
  })
}
