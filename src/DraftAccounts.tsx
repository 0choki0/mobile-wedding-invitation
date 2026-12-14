import { useEffect, useId, useState } from 'react'
import type { DraftCopy } from './draftCopy'
import { copyText } from './copyText'

export default function DraftAccounts({ copy, familyFirst = false }: { copy: DraftCopy; familyFirst?: boolean }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 4500)
    return () => window.clearTimeout(timer)
  }, [status])
  const copyNumber = async (number: string) => {
    const copied = await copyText(number)
    setStatus(copied ? '계좌번호를 복사했어요.' : '계좌번호를 복사하지 못했어요. 번호를 길게 눌러 복사해주세요.')
  }
  const id = useId()
  const groomAccounts = [
      [copy.groomAccountName, copy.groomAccountBank, copy.groomAccountNumber],
      [copy.groomFamily1Name, copy.groomFamily1Bank, copy.groomFamily1Number],
      [copy.groomFamily2Name, copy.groomFamily2Bank, copy.groomFamily2Number],
  ]
  const brideAccounts = [
    [copy.brideAccountName, copy.brideAccountBank, copy.brideAccountNumber],
    [copy.brideFamily1Name, copy.brideFamily1Bank, copy.brideFamily1Number],
    [copy.brideFamily2Name, copy.brideFamily2Bank, copy.brideFamily2Number],
  ]
  const groups = [
    { label: '신랑측', side: 'groom', accounts: familyFirst ? [groomAccounts[1], groomAccounts[2], groomAccounts[0]] : groomAccounts },
    { label: '신부측', side: 'bride', accounts: familyFirst ? [brideAccounts[1], brideAccounts[2], brideAccounts[0]] : brideAccounts },
  ]
  return <div className="draft-accounts">
    {groups.filter(group => group.accounts.some(([, , number]) => number.trim())).map(({ label, side, accounts }) => <div key={side} className={`draft-account-group ${side} ${expanded[side] ? 'is-open' : ''}`}>
      <button type="button" className="draft-account-trigger" id={`${id}-${side}-trigger`} aria-expanded={!!expanded[side]} aria-controls={`${id}-${side}-panel`} onClick={() => setExpanded(current => ({ ...current, [side]: !current[side] }))}>
        <span>{label} 계좌 안내</span><span className="draft-account-toggle" aria-hidden="true">＋</span>
      </button>
      <div className="draft-account-panel" id={`${id}-${side}-panel`} role="region" aria-labelledby={`${id}-${side}-trigger`} aria-hidden={!expanded[side]} inert={!expanded[side]}>
        <div className="draft-account-panel-inner"><ul>{accounts.filter(([, , number]) => number.trim()).map(([name, bank, number], index) => <li key={index}>
          <button type="button" className="draft-account-copy" aria-label={`${name} ${bank} 계좌번호 복사`} onClick={() => void copyNumber(number)}>
            {familyFirst ? <span className="draft-account-identity"><strong>{name}</strong><span className="draft-account-bank">{bank}</span></span> : <><strong>{name}</strong><span className="draft-account-bank">{bank}</span></>}<span className="draft-account-number">{number}</span><svg className="draft-account-copy-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg>
          </button>
        </li>)}</ul></div>
      </div>
    </div>)}
    <p className="draft-account-hint">계좌번호를 누르면 복사됩니다.</p>
    <p className="draft-account-status" role="status">{status}</p>
  </div>
}
