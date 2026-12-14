import { useState } from 'react'
import DraftRouteImage from './DraftRouteImage'

export default function DraftDirections() {
  const [isOpen, setIsOpen] = useState(true)

  return <div className="draft-directions" style={{ gridColumn:'1 / -1', display:'grid', gap:10 }}>
    <a className="draft-directions-tmap" href="https://tmap.life/2c2bb437" target="_blank" rel="noopener noreferrer" aria-label="TMAP에서 웨딩그룹위더스 영등포 길찾기" style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:10, minWidth:0, minHeight:54, padding:'10px 14px', border:'1px solid var(--draft-blue)', borderRadius:4, color:'var(--draft-blue)', textAlign:'left' }}>
      <span aria-hidden="true" style={{ display:'grid', placeItems:'center', flex:'0 0 30px', width:30, height:30, borderRadius:8, background:'#20b8a5', color:'#fff', fontWeight:800 }}>T</span>
      <span style={{ display:'grid', gap:3, minWidth:0 }}><strong style={{ fontSize:13 }}>TMAP ↗</strong><small style={{ fontSize:10, lineHeight:1.5, overflowWrap:'anywhere' }}>웨딩그룹위더스 영등포 · 서울 영등포구 영중로 55</small></span>
    </a>
    <button
      className="draft-directions-toggle"
      type="button"
      aria-expanded={isOpen}
      aria-controls="draft-route-map"
      onClick={() => setIsOpen(open => !open)}
      style={{ width:'100%', minHeight:48, border:'1px solid var(--draft-blue)', borderRadius:4, background:'transparent', color:'var(--draft-blue)', fontSize:14 }}
    >
      약도 {isOpen ? '닫기 −' : '보기 +'}
    </button>
    <div id="draft-route-map" className="draft-directions-map" role="region" aria-label="예식장 약도" hidden={!isOpen}>
      <DraftRouteImage />
    </div>
  </div>
}
