import { useState } from 'react'

export default function DraftMapLinks({ venue, address }: { venue: string; address: string }) {
  const [status, setStatus] = useState('')
  const [manual, setManual] = useState(false)
  const query = encodeURIComponent(venue + ' ' + address)
  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address)
      setManual(false)
      setStatus('주소를 복사했어요.')
    } catch {
      setManual(true)
      setStatus('아래 주소를 길게 눌러 복사해주세요.')
    }
  }
  return <>
    <nav className="draft-map-links" aria-label="예식장 지도 및 교통 안내">
      <a href={'https://map.naver.com/p/search/' + query} target="_blank" rel="noopener noreferrer"><img src="https://ssl.pstatic.net/static/maps/assets/icons/apple-icon-180x180.png" width="22" height="22" alt="" loading="lazy" />네이버 지도</a>
      <a href={'https://map.kakao.com/link/search/' + query} target="_blank" rel="noopener noreferrer"><img src="https://map.kakao.com/favicon.ico" width="22" height="22" alt="" loading="lazy" />카카오맵</a>
      <a href="https://tmap.life/2c2bb437" target="_blank" rel="noopener noreferrer"><img src={import.meta.env.BASE_URL + 'icons/tmap.png'} width="22" height="22" alt="" />티맵</a>
      <button type="button" onClick={() => void copyAddress()}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg>주소복사</button>
    </nav>
    <p className="draft-map-copy-status" role="status">{status}</p>
    {manual && <input className="draft-map-copy-address" aria-label="복사할 예식장 주소" readOnly value={address} onFocus={event => event.currentTarget.select()} />}
  </>
}
