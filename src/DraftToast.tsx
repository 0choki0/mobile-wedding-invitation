import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { DraftToastContext } from './useDraftToast'

export function DraftToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState({ message: '', target: null as Element | null })
  const notify = useCallback((message: string) => {
    // Keep feedback above a modal dialog while retaining the same viewport position.
    setToast({ message, target: document.querySelector('dialog[open]') })
  }, [])
  useEffect(() => {
    if (!toast.message) return
    const timer = window.setTimeout(() => setToast({ message: '', target: null }), 4500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const feedback = <p className="draft-toast draft-share-status" role="status" aria-atomic="true">{toast.message}</p>
  return <DraftToastContext.Provider value={notify}>
    {children}
    {toast.target?.isConnected ? createPortal(feedback, toast.target) : feedback}
  </DraftToastContext.Provider>
}
