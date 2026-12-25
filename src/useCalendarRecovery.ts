import { useCallback, useEffect, useRef, useState } from 'react'

// Visibility can indicate a handoff, but cannot confirm an app imported the event.
export function useCalendarRecovery() {
  const [visible, setVisible] = useState(false)
  const pending = useRef(false)
  const wentAway = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const clearTimer = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }, [])
  const open = useCallback(() => {
    clearTimer()
    pending.current = false
    setVisible(true)
  }, [clearTimer])
  const offerHelp = useCallback(() => {
    if (pending.current) open()
  }, [open])
  const dismiss = useCallback(() => {
    clearTimer()
    pending.current = false
    wentAway.current = false
    setVisible(false)
  }, [clearTimer])
  const begin = useCallback(() => {
    dismiss()
    pending.current = true
    timer.current = window.setTimeout(() => {
      if (document.hidden) { wentAway.current = true; return }
      offerHelp()
    }, 3000)
  }, [dismiss, offerHelp])

  useEffect(() => {
    const leave = () => {
      if (!pending.current) return
      wentAway.current = true
      clearTimer()
    }
    const resume = () => {
      if (!document.hidden && wentAway.current) offerHelp()
    }
    const visibility = () => document.hidden ? leave() : resume()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', resume)
    window.addEventListener('focus', resume)
    return () => {
      clearTimer()
      pending.current = false
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('focus', resume)
    }
  }, [clearTimer, offerHelp])
  return { visible, begin, dismiss, open }
}
