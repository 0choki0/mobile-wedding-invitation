import { copyGroups } from './draftCopy'
import type { CopyKey, DraftCopy } from './draftCopy'
import { parseCeremonyDate, validCeremonyTime } from './draftDate'

export default function DraftCopyEditor({ group, copy, onChange, saveState }: {
  group: string; copy: DraftCopy; onChange: (key: CopyKey, value: string) => void; saveState: string
}) {
  const { title, fields } = copyGroups[group]
  return <details className="draft-copy-editor" id={`edit-${group}`}>
    <summary>{title} 문구 편집 ✎</summary>
    <div className="draft-copy-fields">
      <p>입력하면 바로 반영돼요. 빈칸으로 두면 해당 문구를 숨깁니다.</p>
      {fields.map(([key, label]) => <label key={key}>{label}{key === 'ceremonyDate' || key === 'ceremonyTime' || key === 'ceremonyEndTime'
        ? <input aria-label={`${title} · ${label}`} type={key === 'ceremonyDate' ? 'date' : 'time'} value={copy[key]} onInput={event => {
          const value = event.currentTarget.value
          if (!value || (key === 'ceremonyDate' ? parseCeremonyDate(value) : validCeremonyTime(value))) onChange(key, value)
        }} />
        : <textarea aria-label={`${title} · ${label}`} value={copy[key]} rows={copy[key].includes('\n') ? 3 : 2} maxLength={1000} onChange={event => onChange(key, event.target.value)} />}</label>)}
      {group === 'date' && <p>날짜를 바꾸면 달력·강조 표시·요일이 함께 바뀝니다. 시간은 24시간제로 입력해주세요. 캘린더 종료 시간은 선택 항목이며, 입력할 경우 같은 날의 시작 시간 이후로 입력해주세요.</p>}
      {group === 'accounts' && <p>계좌번호는 입력한 그대로 표시·저장됩니다. 빈칸으로 두면 해당 계좌를 숨깁니다.</p>}
      {group === 'location' && <p>예식장·홀은 날짜 카드에도 반영됩니다. 입력한 예식장 이름과 주소로 지도 검색이 연결됩니다. 별도 약도나 셔틀 영상은 실제 자료가 있을 때 추가해주세요.</p>}
      <p role="status">{saveState}</p>
    </div>
  </details>
}
