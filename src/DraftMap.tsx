export default function DraftMap({ address }: { address: string }) {
  return <div className="draft-location-map" role="region" aria-label="예식장 지도 안내">
    <p className="draft-map-error">{!address || address.includes('000') ? '예식 장소가 정해지면 지도를 안내해 드릴게요.' : '아래 지도 버튼에서 예식장 위치를 확인해주세요.'}</p>
  </div>
}
