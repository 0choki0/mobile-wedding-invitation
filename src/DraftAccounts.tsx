import { useId, useState } from 'react'
import { maskAccount } from './accountPrivacy'
import type { DraftCopy } from './draftCopy'

export default function DraftAccounts({ copy, familyFirst = false }: { copy: DraftCopy; familyFirst?: boolean }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const id = useId()
  const groomAccounts = [
      [copy.groomAccountName, copy.groomAccountBank, copy.groomAccountNumber],
      [copy.groomFamily1Name, copy.groomFamily1Bank, copy.groomFamily1Number],
      [copy.groomFamily2Name, copy.groomFamily2Bank, copy.groomFamily2Number],
  ]
  const groups = [
    { label: '신랑측', side: 'groom', accounts: familyFirst ? [groomAccounts[1], groomAccounts[2], groomAccounts[0]] : groomAccounts },
    { label: '신부측', side: 'bride', accounts: [[copy.brideAccountName, copy.brideAccountBank, copy.brideAccountNumber]] },
  ]
  return <div className="draft-accounts">
    {groups.filter(group => group.accounts.some(([, , number]) => number.trim())).map(({ label, side, accounts }) => <div key={side} className={`draft-account-group ${side} ${expanded[side] ? 'is-open' : ''}`}>
      <button type="button" className="draft-account-trigger" id={`${id}-${side}-trigger`} aria-expanded={!!expanded[side]} aria-controls={`${id}-${side}-panel`} onClick={() => setExpanded(current => ({ ...current, [side]: !current[side] }))}>
        <span>{label} 계좌 안내</span><span className="draft-account-toggle" aria-hidden="true">＋</span>
      </button>
      <div className="draft-account-panel" id={`${id}-${side}-panel`} role="region" aria-labelledby={`${id}-${side}-trigger`} aria-hidden={!expanded[side]} inert={!expanded[side]}>
        <div className="draft-account-panel-inner"><ul>{accounts.filter(([, , number]) => number.trim()).map(([name, bank, number], index) => <li key={index}>
          <div className="draft-account-copy" aria-label={`${name} 계좌번호 비공개`}>
            {familyFirst ? <span className="draft-account-identity"><strong>{name}</strong><span className="draft-account-bank">{bank}</span></span> : <><strong>{name}</strong><span className="draft-account-bank">{bank}</span></>}<span className="draft-account-number">{maskAccount(number)}</span><svg className="draft-account-copy-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
          </div>
        </li>)}</ul></div>
      </div>
    </div>)}
    <p className="draft-account-status">결혼식이 종료되어 계좌번호를 비공개로 전환했습니다.</p>
  </div>
}
