import DraftRouteImage from './DraftRouteImage'
import './DraftMap.css'

// A static venue route illustration, always visible in the invitation.
export default function DraftMap(_props: { address: string; venue?: string; transit?: string }) {
  return <div className="draft-location-map draft-location-route-map">
    <DraftRouteImage />
  </div>
}
