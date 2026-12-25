import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ceremonyCountdown, parseCeremonyDate, validCeremonyTime } from './draftDate'
import type { DraftCopy } from './draftCopy'
import { copyDefaults } from './draftCopy'
import { createGoogleCalendarUrl, createWeddingCalendar } from './draftCalendarFile'
import type { InvitationVariant } from './invitationVariants'
import { calendarBrowser } from './calendarBrowser'
import { useCalendarRecovery } from './useCalendarRecovery'

export function DraftCalendarAdd({ copy, variant }: { copy: DraftCopy; variant?: InvitationVariant }) {
  const recovery = useCalendarRecovery()
  const recoveryPanel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (recovery.visible) recoveryPanel.current?.scrollIntoView({ block:'center', behavior:'instant' })
  }, [recovery.visible])
  const browser = calendarBrowser(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)
  const android = /Android/i.test(navigator.userAgent)
  const calendar = useMemo(() => createWeddingCalendar(copy), [copy])
  const googleUrl = useMemo(() => createGoogleCalendarUrl(copy), [copy])
  const isDefault = (['groom', 'bride', 'ceremonyDate', 'ceremonyTime', 'ceremonyEndTime', 'venueName', 'venueHall', 'venueAddress'] as const).every(key => copy[key] === copyDefaults[key])
  const [editedUrl, setEditedUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!calendar || variant || isDefault) return
    const url = URL.createObjectURL(new File([calendar], 'wedding.ics', { type:'text/calendar;charset=utf-8' }))
    setEditedUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [calendar, variant, isDefault])
  if (!copy.ceremonyDate || !copy.ceremonyTime) return <p className="draft-calendar-error" role="status">예식 일시가 정해지면 캘린더에 추가할 수 있어요.</p>
  if (!calendar || !googleUrl) return <p className="draft-calendar-error" role="status">캘린더 종료 시간을 시작 시간 이후로 설정해주세요.</p>
  const revision = encodeURIComponent(['ical-crlf-v1', copy.ceremonyDate, copy.ceremonyTime, copy.ceremonyEndTime, copy.groom, copy.bride, copy.venueName, copy.venueHall, copy.venueAddress].join('|'))
  const href = variant ? `${import.meta.env.BASE_URL}calendar/wedding-${variant}.ics?v=${revision}` : isDefault ? `${import.meta.env.BASE_URL}calendar/wedding.ics?v=${revision}` : editedUrl
  const inAppLimited = browser.kakao && !android
  if (!href) return null
  const icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" /></svg>
  return <><div className="draft-calendar-actions" role="group" aria-label="캘린더에 추가">
    <a className="draft-calendar-add" href={googleUrl} target="_blank" rel="noopener noreferrer" aria-label="구글 캘린더에 추가" onClick={recovery.dismiss}>{icon}구글 캘린더</a>
    <a className="draft-calendar-add" href={href} type="text/calendar" aria-label="기본 캘린더에 추가" onClick={event => {
    if (inAppLimited) { event.preventDefault(); recovery.open(); return }
    recovery.begin()
  }}>
    {icon}기본 캘린더
  </a></div>{recovery.visible && <section ref={recoveryPanel} className="draft-calendar-recovery" aria-label="캘린더 추가 도움말">
    <p className="draft-calendar-recovery-title" role="status">{inAppLimited ? '카카오톡에서 일정 저장' : '캘린더가 열리지 않았나요?'}</p>
    <p>{inAppLimited ? '카카오톡에서는 기본 캘린더 연결이 제한될 수 있어요. ' : ''}Google 캘린더에서 예식 일정을 확인하고 저장해주세요.</p>
    <div className="draft-calendar-actions">
      <a className="draft-calendar-add" href={googleUrl} target="_blank" rel="noopener noreferrer" onClick={recovery.dismiss}>구글 캘린더로 저장</a>
      <button className="draft-calendar-add" type="button" onClick={recovery.dismiss} aria-label="캘린더 추가 도움말 닫기">닫기</button>
    </div>
  </section>}</>
}

export function DraftCountdown({ dateValue }: { dateValue: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setNow(new Date())
    const timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [])
  const countdown = ceremonyCountdown(dateValue, now)
  if (!countdown) return null
  return <div className="draft-countdown" aria-label={countdown.days > 0 ? `결혼식까지 ${countdown.days}일` : countdown.days === 0 ? '오늘은 결혼식 날입니다' : `결혼식으로부터 ${-countdown.days}일`}>
    <span aria-hidden="true">OUR DAY</span><strong aria-hidden="true">{countdown.label}</strong>
  </div>
}

export function DraftEventFloat({ dateValue, time, venue, hall, enabled = true }: { dateValue: string; time: string; venue: string; hall: string; quietRegion?: RefObject<HTMLElement | null>; enabled?: boolean }) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return sessionStorage.getItem('wedding-event-float-collapsed') === 'true' } catch { return false }
  })
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null)
  const swiped = useRef(false)
  useEffect(() => {
    try { sessionStorage.setItem('wedding-event-float-collapsed', String(collapsed)) } catch { /* Browser storage may be unavailable. */ }
  }, [collapsed])

  const date = parseCeremonyDate(dateValue)
  if (!date || !validCeremonyTime(time)) return null
  const hidden = !enabled
  const shortVenue = venue === '더링크서울 트리뷰트 포트폴리오 호텔' ? '더링크호텔' : venue
  return <aside className={'draft-event-float' + (hidden ? ' is-quiet' : '') + (collapsed ? ' is-collapsed' : '')} aria-label="예식 일정 요약" aria-hidden={hidden || undefined} inert={hidden}
    style={{ backdropFilter: 'blur(12px) saturate(160%)', WebkitBackdropFilter: 'blur(12px) saturate(160%)' }}>
    <button type="button" className="draft-event-float-toggle" aria-expanded={!collapsed} aria-label={collapsed ? '예식 일정 요약 열기' : '예식 일정 요약 접기'}
      onClick={() => { if (swiped.current) { swiped.current = false; return } setCollapsed(value => !value) }}
      onKeyDown={event => {
        if (event.key === 'Escape' || event.key === 'ArrowRight') { event.preventDefault(); setCollapsed(true) }
        if (event.key === 'ArrowLeft') { event.preventDefault(); setCollapsed(false) }
      }}
      onPointerDown={event => {
        swiped.current = false
        if (!collapsed || event.button !== 0) return
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        const start = gesture.current
        if (!start || start.id !== event.pointerId) return
        const dx = event.clientX - start.x, dy = event.clientY - start.y
        if (dx < -28 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          swiped.current = true
          gesture.current = null
          setCollapsed(false)
        }
      }}
      onPointerUp={() => { gesture.current = null }}
      onPointerCancel={() => { gesture.current = null }}
      onLostPointerCapture={() => { gesture.current = null }}>
      {collapsed ? <span className="draft-event-peek" aria-hidden="true"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m12 4-6 6 6 6" /></svg><span>일정</span></span> : <>
        <time dateTime={dateValue + 'T' + time + ':00+09:00'}>
          <strong>{String(date.getUTCMonth() + 1).padStart(2, '0')}.{String(date.getUTCDate()).padStart(2, '0')}</strong>
          <span>{['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][date.getUTCDay()]} · {time}</span>
        </time>
        <span className="draft-event-venue" title={venue}>{shortVenue}</span>
        <span className="draft-event-hall">{hall}</span>
        <span className="draft-event-close-hint" aria-hidden="true">터치하여 접기</span>
      </>}
    </button>
  </aside>
}
