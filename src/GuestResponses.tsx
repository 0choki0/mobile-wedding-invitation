import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useDraftToast } from './useDraftToast'
import './GuestResponses.css'

export const responsesUrl = (import.meta.env.VITE_GUEST_RESPONSES_URL as string | undefined)?.trim()

type Kind = 'attendance' | 'blessing'
type Blessing = { id: string; name: string; message: string }

async function requestResponses(url: string, body?: string, signal?: AbortSignal) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body,
    // A string body uses text/plain and avoids a cross-origin preflight on Apps Script.
    credentials: 'omit',
    cache: 'no-store',
    signal,
  })
  if (!response.ok) throw new Error('Guest responses request failed')
  const result = await response.json()
  if (result.ok !== true) throw new Error('Guest response was not confirmed')
  return result
}

function ResponseForm({ kind, endpoint, onSubmitted }: { kind: Kind; endpoint?: string; onSubmitted?: () => void }) {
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

    const data = { kind, name: name.trim(), ...(attendance ? { side } : { message: message.trim() }) }
    const payload = JSON.stringify(data)
    const id = attempt.current?.payload === payload ? attempt.current.id : crypto.randomUUID()
    attempt.current = { payload, id }
    active.current = true
    setPending(true)
    setFeedback(undefined)
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    try {
      await requestResponses(endpoint, JSON.stringify({ ...data, id }), controller.signal)
      const text = attendance ? '참석 회신을 받았어요. 감사합니다!' : '축복의 메시지를 받았어요. 감사합니다!'
      setFeedback({ text })
      notify(text)
      setName('')
      setSide('')
      setMessage('')
      attempt.current = null
      onSubmitted?.()
    } catch {
      setFeedback({ error: true, text: '저장을 확인하지 못했어요. 잠시 후 다시 보내 주세요.' })
    } finally {
      window.clearTimeout(timeout)
      active.current = false
      setPending(false)
    }
  }

  return <form className="guest-response-form" onSubmit={submit} aria-busy={pending}>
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
      {pending ? '보내는 중…' : attendance ? '참석하겠습니다' : '축하 메시지 남기기'}
    </button>
    <p className="guest-response-note">{attendance ? '참석하시는 분만 회신해 주세요.' : '보내주신 이름과 메시지는 청첩장에 공개됩니다.'}</p>
    {feedback && (feedback.error
      ? <p className="guest-response-error" role="alert">{feedback.text}</p>
      : <p className="guest-response-success">{feedback.text}</p>)}
  </form>
}

export default function GuestResponses({ acceptSubmissions, cross }: { acceptSubmissions: boolean; cross: ReactNode }) {
  const endpoint = acceptSubmissions ? responsesUrl : undefined
  const [blessings, setBlessings] = useState<Blessing[]>([])
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [listRevision, setListRevision] = useState(0)

  useEffect(() => {
    if (!endpoint) return
    const controller = new AbortController()
    let mounted = true
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    requestResponses(endpoint, undefined, controller.signal).then(result => {
      if (!Array.isArray(result.blessings)) throw new Error('Missing blessings')
      if (!mounted) return
      setBlessings(result.blessings)
      setListStatus('ready')
    }).catch(() => {
      if (mounted) setListStatus('error')
    }).finally(() => window.clearTimeout(timeout))
    return () => {
      mounted = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [endpoint, listRevision])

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
      <ResponseForm kind="blessing" endpoint={endpoint} onSubmitted={() => setListRevision(revision => revision + 1)} />
      <div className="guest-blessings" aria-labelledby="guest-blessings-title">
        <h3 id="guest-blessings-title">축하 메시지</h3>
        {blessings.length > 0 ? <ul>{blessings.map(blessing => <li key={blessing.id}>
          <strong>{blessing.name}</strong><p>{blessing.message}</p>
        </li>)}</ul> : <p>{!endpoint ? '공개된 메시지가 여기에 표시됩니다.'
          : listStatus === 'loading' ? '축하 메시지를 불러오는 중이에요.'
            : listStatus === 'error' ? '축하 메시지를 불러오지 못했어요.' : '아직 공개된 메시지가 없어요.'}</p>}
      </div>
    </section>
  </>
}
