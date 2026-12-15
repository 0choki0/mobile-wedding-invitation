export default function DraftMap({ address, venue = '', transit = '' }: { address: string; venue?: string; transit?: string }) {
  const url = 'https://map.naver.com/p/search/' + encodeURIComponent(venue + ' ' + address)
  return <div className="draft-location-map" role="region" aria-label="예식장 지도 안내">
    <a className="draft-naver-map" href={url} target="_blank" rel="noopener noreferrer" aria-label="예식장 지도 크게 보기"><span className="draft-naver-canvas"><img src={import.meta.env.BASE_URL + 'images/draft/venue-naver-map.png'} loading="lazy" alt={venue + ' 지도'} /></span></a>
    <a className="draft-naver-credit" href={url} target="_blank" rel="noopener noreferrer"><span className="draft-map-source"><strong>{venue || '예식장 위치'}</strong></span><span>지도 크게 보기 ↗</span></a>
    {transit && <p className="draft-map-error">{transit}</p>}
  </div>
}
