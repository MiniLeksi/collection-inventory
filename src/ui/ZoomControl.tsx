// The zoom buttons (F8): − 100 % +. Pressing the percentage goes back to 100 %.
import { stepZoom, ZOOM_MAX, ZOOM_MIN, zoomPercent } from '../looks/looks';

interface Props {
  zoom: number;
  onChange: (zoom: number) => void;
}

export function ZoomControl({ zoom, onChange }: Props) {
  return (
    <div className="zoom" role="group" aria-label="Zoom">
      <button type="button" className="zoom__button" aria-label="Zoom out" disabled={zoom <= ZOOM_MIN} onClick={() => onChange(stepZoom(zoom, -1))}>
        −
      </button>
      <button type="button" className="zoom__value" aria-label={`Zoom ${zoomPercent(zoom)}, press to reset to 100 %`} onClick={() => onChange(stepZoom(zoom, 0))}>
        {zoomPercent(zoom)}
      </button>
      <button type="button" className="zoom__button" aria-label="Zoom in" disabled={zoom >= ZOOM_MAX} onClick={() => onChange(stepZoom(zoom, 1))}>
        +
      </button>
    </div>
  );
}
