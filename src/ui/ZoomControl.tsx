// The zoom buttons (F8): − 100 % +. Pressing the percentage goes back to 100 %. In the rooms the same buttons come
// closer to the wall and step back (spec Z1).
import { ROOM_ZOOM_MAX, ROOM_ZOOM_MIN, stepRoomZoom, useRoomZoom, zoomRooms } from '../looks/roomZoom';
import { stepZoom, ZOOM_MAX, ZOOM_MIN, zoomPercent } from '../looks/looks';

interface Props {
  zoom: number;
  onChange: (zoom: number) => void;
}

interface ButtonsProps {
  zoom: number;
  min: number;
  max: number;
  /** One step in (1) or out (-1), or back to 100 % (0). */
  onStep: (direction: 1 | -1 | 0) => void;
}

function Buttons({ zoom, min, max, onStep }: ButtonsProps) {
  return (
    <div className="zoom" role="group" aria-label="Zoom">
      <button type="button" className="zoom__button" aria-label="Zoom out" disabled={zoom <= min} onClick={() => onStep(-1)}>
        −
      </button>
      <button type="button" className="zoom__value" aria-label={`Zoom ${zoomPercent(zoom)}, press to reset to 100 %`} onClick={() => onStep(0)}>
        {zoomPercent(zoom)}
      </button>
      <button type="button" className="zoom__button" aria-label="Zoom in" disabled={zoom >= max} onClick={() => onStep(1)}>
        +
      </button>
    </div>
  );
}

/** The app's own zoom: every word and button. */
export function ZoomControl({ zoom, onChange }: Props) {
  return <Buttons zoom={zoom} min={ZOOM_MIN} max={ZOOM_MAX} onStep={(d) => onChange(stepZoom(zoom, d))} />;
}

/** How close the rooms are; what stands around them keeps its size. */
export function RoomZoomControl() {
  const zoom = useRoomZoom();
  return <Buttons zoom={zoom} min={ROOM_ZOOM_MIN} max={ROOM_ZOOM_MAX} onStep={(d) => zoomRooms((z) => stepRoomZoom(z, d))} />;
}
