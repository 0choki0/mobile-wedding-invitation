import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useDraftToast } from './useDraftToast'
import './GuestResponses.css'

export const responsesUrl = (import.meta.env.VITE_GUEST_RESPONSES_URL as string | undefined)?.trim()

type Kind = 'attendance' | 'blessing'
type Blessing = { id: string; name: string; message: string }
const BLESSINGS_PER_PAGE = 5

async function requestResponses(url: string, body?: string, signal?: AbortSignal) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body,
    // A string body uses text/plain and avoids a cross-origin preflight on Apps Script.
    credentials: 'omit',
    cache: 'no-store',
    keepalive: !!body,
    signal,
  })
  if (!response.ok) throw new Error('Guest responses request failed')
  const result = await response.json()
  if (result.ok !== true) throw new Error('Guest response was not confirmed')
  return result
}

function ResponseForm({ kind, endpoint, onBlessingChange }: {
  kind: Kind
  endpoint?: string
  onBlessingChange?: (blessing: Blessing, visible: boolean) => void
}) {
  const attendance = kind === 'attendance'
  const [name, setName] = useState('')
  const [side, setSide] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const active = useRef(false)
  const attempt = useRef<{ payload: string; id: string } | null>(null)
  const notify = useDraftToast()
  const ready = name.trim() && (attendance ? side : message.trim())

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!endpoint || !ready || active.current) return

    const blessing = { name: name.trim(), message: message.trim() }
    const data = { kind, name: blessing.name, ...(attendance ? { side } : { message: blessing.message }) }
    const payload = JSON.stringify(data)
    const id = attempt.current?.payload === payload ? attempt.current.id : crypto.randomUUID()
    attempt.current = { payload, id }
    active.current = true
    setPending(true)
    const thanks = attendance ? '참석을 알려주셔서 감사합니다!' : '따뜻한 메시지 감사합니다!'
    setFeedback({ text: thanks })
    notify(thanks)
    setName('')
    setSide('')
    setMessage('')
    onBlessingChange?.({ ...blessing, id }, true)
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    try {
      await requestResponses(endpoint, JSON.stringify({ ...data, id }), controller.signal)
      attempt.current = null
    } catch {
      onBlessingChange?.({ ...blessing, id }, false)
      setName(name)
      setSide(side)
      setMessage(message)
      setFeedback({ error: true, text: '저장을 확인하지 못했어요. 잠시 후 다시 보내 주세요.' })
    } finally {
      window.clearTimeout(timeout)
      active.current = false
      setPending(false)
    }
  }

  return <form className="guest-response-form" onSubmit={submit}>
    {attendance && <fieldset disabled={pending}>
      <legend>어느 쪽 하객이신가요?</legend>
      <div className="guest-response-sides">
        {[['groom', '신랑 측'], ['bride', '신부 측']].map(([value, label]) => <label key={value}>
          <input type="radio" name="guest-side" value={value} checked={side === value} onChange={() => setSide(value)} required />
          <span>{label}</span>
        </label>)}
      </div>
    </fieldset>}
    <label htmlFor={`${kind}-name`}>성함</label>
    <input id={`${kind}-name`} value={name} onChange={event => setName(event.target.value)} placeholder="이름을 입력해 주세요" disabled={pending} required maxLength={40} />
    {!attendance && <>
      <label htmlFor="guest-blessing-message">메시지</label>
      <textarea id="guest-blessing-message" value={message} onChange={event => setMessage(event.target.value)} placeholder="축하와 응원의 메시지를 남겨 주세요." disabled={pending} required rows={4} maxLength={500} />
    </>}
    <button className="guest-response-submit" type="submit" disabled={!endpoint || !ready || pending}>
      {attendance ? '참석하겠습니다' : '축하 메시지 남기기'}
    </button>
    <p className="guest-response-note">{attendance ? '참석하시는 분만 회신해 주세요.' : '보내주신 이름과 메시지는 청첩장에 공개됩니다.'}</p>
    {feedback && (feedback.error
      ? <p className="guest-response-error" role="alert">{feedback.text}</p>
      : <p className="guest-response-success" role="status">{feedback.text}</p>)}
  </form>
}

function BlessingCard({ name, message }: Blessing) {
  const id = useId()
  const body = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    const paragraph = body.current
    if (!paragraph || expanded) return
    const measure = () => setOverflowing(paragraph.scrollHeight > paragraph.clientHeight + 1)
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(paragraph)
    return () => observer.disconnect()
  }, [expanded, message])

  return <li className="guest-blessing-card">
    <strong>{name}</strong>
    <p id={id} ref={body} className={expanded ? undefined : 'guest-blessing-excerpt'}>{message}</p>
    {(overflowing || expanded) && <button className="guest-blessing-expand" type="button"
      aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
      {expanded ? '접기' : '더 보기'}
    </button>}
  </li>
}

export default function GuestResponses({ acceptSubmissions, cross }: { acceptSubmissions: boolean; cross: ReactNode }) {
  const endpoint = acceptSubmissions ? responsesUrl : undefined
  const [messages, setMessages] = useState<Blessing[]>([])
  const [localBlessings, setLocalBlessings] = useState<Blessing[]>([])
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [request, setRequest] = useState(0)
  const [page, setPage] = useState(1)
  const blessings = useMemo(() => {
    // Sheet rows can share a submission ID. Use each row's position in the fetched list for its key.
    const saved = messages.map((blessing, index) => ({ blessing, key: `saved:${index}:${blessing.id}` }))
    const local = localBlessings
      .filter(draft => !messages.some(saved => (
        saved.id === draft.id && saved.name === draft.name && saved.message === draft.message
      )))
      .map(blessing => ({ blessing, key: `local:${blessing.id}` }))
    return [...local, ...saved]
  }, [localBlessings, messages])
  const pageCount = Math.max(1, Math.ceil(blessings.length / BLESSINGS_PER_PAGE))
  const currentPage = Math.min(page, pageCount)
  const start = (currentPage - 1) * BLESSINGS_PER_PAGE
  const visibleBlessings = blessings.slice(start, start + BLESSINGS_PER_PAGE)

  const updateBlessing = (blessing: Blessing, visible: boolean) => {
    setLocalBlessings(current => visible
      ? [blessing, ...current]
      : current.filter(item => item.id !== blessing.id))
    if (visible) setPage(1)
  }

  useEffect(() => {
    if (!endpoint) return
    const controller = new AbortController()
    let mounted = true
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    const url = new URL(endpoint)
    url.searchParams.set('page', 'all')
    requestResponses(url.href, undefined, controller.signal).then(result => {
      if (!Array.isArray(result.blessings) || result.all !== true) {
        throw new Error('Missing full blessing list')
      }
      if (!mounted) return
      setMessages(result.blessings)
      setListStatus('ready')
    }).catch(() => {
      if (mounted) setListStatus('error')
    }).finally(() => window.clearTimeout(timeout))
    return () => {
      mounted = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [endpoint, request])

  return <>
    <section className="draft-poster-section guest-response" aria-labelledby="guest-attendance-title">
      <div className="draft-section-index">06 {cross}<span lang="en">RSVP</span></div>
      <h2 id="guest-attendance-title">참석 여부 회신</h2>
      <p>원활한 예식 준비를 위해 참석 여부를 알려주시면 감사하겠습니다.</p>
      <ResponseForm kind="attendance" endpoint={endpoint} />
    </section>
    <section className="draft-poster-section guest-response" aria-labelledby="guest-blessing-title">
      <div className="draft-section-index">07 {cross}<span lang="en">BLESSINGS</span></div>
      <h2 id="guest-blessing-title">축복의 메시지</h2>
      <p>두 사람의 새로운 시작을 축복하는 따뜻한 메시지를 남겨 주세요.</p>
      <ResponseForm kind="blessing" endpoint={endpoint} onBlessingChange={updateBlessing} />
      <div className="guest-blessings" aria-labelledby="guest-blessings-title">
        <h3 id="guest-blessings-title">축하 메시지</h3>
        {!endpoint && <p>공개된 메시지가 여기에 표시됩니다.</p>}
        {endpoint && listStatus === 'loading' && <p>축하 메시지를 불러오는 중이에요.</p>}
        {visibleBlessings.length > 0 && <ul>{visibleBlessings.map(({ blessing, key }) => <BlessingCard key={key} {...blessing} />)}</ul>}
        {listStatus === 'ready' && !blessings.length && <p>아직 공개된 메시지가 없어요.</p>}
        {pageCount > 1 && <nav className="guest-blessing-pages" aria-label="축하 메시지 페이지">
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>이전</button>
          <span role="status">{currentPage} / {pageCount} 페이지</span>
          <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>다음</button>
        </nav>}
        {listStatus === 'error' && <p role="alert">축하 메시지를 불러오지 못했어요.{' '}
          <button className="guest-blessing-expand" type="button" onClick={() => {
            setListStatus('loading')
            setRequest(value => value + 1)
          }}>다시 시도</button>
        </p>}
      </div>
    </section>
  </>
}
