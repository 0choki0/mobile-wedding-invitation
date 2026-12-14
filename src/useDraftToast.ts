import { createContext, useContext } from 'react'

export const DraftToastContext = createContext<(message: string) => void>(() => {})

export function useDraftToast() {
  return useContext(DraftToastContext)
}
