import { useCallback, useEffect, useRef, useState } from 'react'
import { useDraftToast } from './useDraftToast'

export default function DraftBgm({ src, autoStart = true }: { src: string; autoStart?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const attempt = useRef(0)
  const userPaused = useRef(false)
  const wanted = useRef(autoStart)
  const needsGesture = useRef(autoStart)
  const [enabled, setEnabled] = useState(autoStart)
  const [pending, setPending] = useState(false)
  const notify = useDraftToast()

  const pause = useCallback(() => {
    attempt.current += 1
    audio.current?.pause()
    setPending(false)
  }, [])

  const start = useCallback(async () => {
    const player = audio.current
    if (!player || document.hidden || userPaused.current || !wanted.current) return
    const id = ++attempt.current
    setPending(true)
    try {
      await player.play()
      if (id === attempt.current) needsGesture.current = false
    } catch (error) {
      if (id !== attempt.current) return
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        // ON is the user's preference; retry playback inside the next trusted gesture.
        needsGesture.current = true
      } else {
        wanted.current = false
        setEnabled(false)
        notify('음악을 재생하지 못했어요. 잠시 후 다시 눌러주세요.')
      }
    } finally { if (id === attempt.current) setPending(false) }
  }, [notify])

  useEffect(() => {
    const player = audio.current
    if ((autoStart || wanted.current) && !userPaused.current) {
      wanted.current = true
      setEnabled(true)
      void start()
    }
    const resumeOnGesture = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.draft-bgm-toggle')) return
      if (wanted.current && needsGesture.current && !userPaused.current) void start()
    }
    const visibility = () => {
      if (document.hidden) pause()
      else if (wanted.current && !userPaused.current) void start()
    }
    document.addEventListener('click', resumeOnGesture, true)
    document.addEventListener('keydown', resumeOnGesture, true)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      attempt.current += 1
      player?.pause()
      document.removeEventListener('click', resumeOnGesture, true)
      document.removeEventListener('keydown', resumeOnGesture, true)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [src, autoStart, start, pause])

  const toggle = () => {
    if (wanted.current) {
      userPaused.current = true
      wanted.current = false
      setEnabled(false)
      pause()
    } else {
      userPaused.current = false
      wanted.current = true
      setEnabled(true)
      void start()
    }
  }

  return <div className="draft-bgm">
    <audio ref={audio} src={src} loop autoPlay={autoStart} preload="auto" onPlaying={() => { if (!wanted.current || userPaused.current) { audio.current?.pause(); return }; needsGesture.current = false; setEnabled(true); setPending(false) }} onError={() => { wanted.current = false; setEnabled(false); pause(); notify('음악을 불러오지 못했어요. 잠시 후 다시 눌러주세요.') }} />
    <button type="button" className="draft-bgm-toggle" role="switch" aria-label="배경음악" aria-checked={enabled} aria-busy={pending} onClick={toggle}>
      <span className="draft-bgm-glass" style={{ backdropFilter:'blur(10px) saturate(140%)', WebkitBackdropFilter:'blur(10px) saturate(140%)' }} aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13M9 9l11-2" /><ellipse cx="6" cy="18" rx="3" ry="2.5" /><ellipse cx="17" cy="16" rx="3" ry="2.5" /></svg>
        <span className="draft-bgm-track" aria-hidden="true"><span /></span>
      </span>
    </button>
  </div>
}
