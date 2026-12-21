// A hanging with a picture of the owner's own (package P13b part 4, spec DP2 and DP6): the picture itself, framed
// when it is a poster. Until the picture has arrived on this device (it comes with sync) the drawing shows.
import { usePhotoUrl } from '../../ui/photoUrl';
import { isSticker, type Hanging } from '../hangings';
import { HangArt } from './HangArt';

function HangPicture({ h }: { h: Hanging }) {
  const url = usePhotoUrl(h.picture);
  if (!url) return <HangArt kind={h.kind} flipped={h.flipped} />;
  return <img src={url} alt="" draggable={false} className={`hanging__photo${isSticker(h) ? '' : ' hanging__photo--framed'}`} style={h.flipped ? { transform: 'scaleX(-1)' } : undefined} />;
}

/** What a hanging shows: its picture when it has one of its own, else its drawing. */
export const HangView = ({ h }: { h: Hanging }) => (h.picture ? <HangPicture h={h} /> : <HangArt kind={h.kind} flipped={h.flipped} />);
