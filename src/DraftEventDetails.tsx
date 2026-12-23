import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ceremonyCountdown, parseCeremonyDate, validCeremonyTime } from './draftDate'
import type { DraftCopy } from './draftCopy'
import { copyDefaults } from './draftCopy'
import { createGoogleCalendarUrl, createWeddingCalendar } from './draftCalendarFile'
import type { InvitationVariant } from './invitationVariants'
import { calendarBrowser } from './calendarBrowser'
import DraftCalendarGuide from './DraftCalendarGuide'

export function DraftCalendarAdd({ copy, variant }: { copy: DraftCopy; variant?: InvitationVariant }) {
  const [guideOpen, setGuideOpen] = useState(false)
  const browser = calendarBrowser(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)
  const android = /Android/i.test(navigator.userAgent)
  const calendar = useMemo(() => createWeddingCalendar(copy), [copy])
  const googleUrl = useMemo(() => createGoogleCalendarUrl(copy), [copy])
  const isDefault = (['groom', 'bride', 'ceremonyDate', 'ceremonyTime', 'ceremonyEndTime', 'venueName', 'venueHall', 'venueAddress'] as const).every(key => copy[key] === copyDefaults[key])
  const [editedUrl, setEditedUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!calendar || (!android && (variant || isDefault))) return
    // Android can hand an HTTPS calendar link to Google Calendar before downloading
    // its contents. Save a local file instead so a file manager can share readable data.
    const url = URL.createObjectURL(new File([calendar], 'wedding.ics', { type:android ? 'application/octet-stream' : 'text/calendar;charset=utf-8' }))
    setEditedUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [calendar, isDefault, variant, android])
  if (!copy.ceremonyDate || !copy.ceremonyTime) return <p className="draft-calendar-error" role="status">예식 일시가 정해지면 캘린더에 추가할 수 있어요.</p>
  if (!calendar || !googleUrl) return <p className="draft-calendar-error" role="status">캘린더 종료 시간을 시작 시간 이후로 설정해주세요.</p>
  const revision = encodeURIComponent([copy.ceremonyDate, copy.ceremonyTime, copy.ceremonyEndTime, copy.groom, copy.bride, copy.venueName, copy.venueHall, copy.venueAddress].join('|'))
  const staticHref = variant ? `${import.meta.env.BASE_URL}calendar/wedding-${variant}.ics?v=${revision}` : isDefault ? `${import.meta.env.BASE_URL}calendar/wedding.ics?v=${revision}` : editedUrl
  // Kakao Android supports download links to real files; its download manager
  // may not be able to resolve a page-local blob URL.
  const href = android && !browser.kakao ? editedUrl : staticHref
  const needsGuide = browser.kakao && !android
  if (!href) return null
  const icon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" /></svg>
  return <><div className="draft-calendar-actions" role="group" aria-label="캘린더에 추가">
    <a className="draft-calendar-add" href={googleUrl} target="_blank" rel="noopener noreferrer" aria-label="구글 캘린더에 추가">{icon}구글 캘린더</a>
    <a className="draft-calendar-add" href={href} type={android ? 'application/octet-stream' : 'text/calendar'} download={android ? 'wedding.ics' : undefined} aria-label="기본 캘린더에 추가" aria-describedby={android ? 'calendar-download-help' : undefined} aria-haspopup={needsGuide ? 'dialog' : undefined} onClick={event => {
    if (needsGuide) { event.preventDefault(); setGuideOpen(true) }
  }}>
    {icon}기본 캘린더
  </a></div>{android && <p id="calendar-download-help" className="draft-calendar-download-help">다운로드한 일정 파일을 ‘파일 → 다운로드’에서 열어주세요. 갤럭시는 삼성 캘린더를 선택해주세요.</p>}{guideOpen && <DraftCalendarGuide browserName={browser.browserName} onClose={() => setGuideOpen(false)} />}</>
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
