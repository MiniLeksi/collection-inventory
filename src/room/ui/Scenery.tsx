// What is built into the Library and cannot be moved: the window with its sill, the chest, the unpacking box and the
// door to the Crypt (carried over from the prototype's drawings). The wall shelves are buttons (WoodButtons, P7a).
import { CRATE, type Wall } from '../wall';

/** The doorway stands past the end of the wall, where nothing can be put. */
export const DOOR = 260;

/** The way to the other room (spec CR1): the Crypt from the Library, the Library from the Crypt. Drawn after the books, so Tab reaches it after them. */
export function Door({ to, end, viewTop, onOpen }: { to: 'Crypt' | 'Library'; end: number; viewTop: number; onOpen: () => void }) {
  return (
    <button type="button" className="room__door" aria-label={`Door to the ${to}`} style={{ left: end, top: 180 - viewTop, width: DOOR - 60 }} onClick={onOpen}>
      <span aria-hidden="true">{to}</span>
    </button>
  );
}

function Window({ x, viewTop }: { x: number; viewTop: number }) {
  return (
    <svg aria-hidden="true" className="room__built room__window" style={{ left: x + 260, top: -viewTop }} width={1000} height={848}>
      <path d="M574 452V214Q580 138 690 92Q800 138 806 214V452Z" fill="#0c0b0d" />
      <path d="M584 442V216Q590 148 690 104Q790 148 796 216V442Z" fill="#3a343a" />
      <path d="M590 442V217Q596 152 690 110Q784 152 792 217V442Z" fill="#36404d" />
      <circle cx="736" cy="214" r="38" fill="#cfc6b2" />
      <path d="M736 176a38 38 0 0 1 0 76a56 56 0 0 0 0 -76Z" fill="#a39b8a" />
      <path d="M590 442V360L612 330L634 368L652 340L680 372L700 318L724 362L752 344L770 366L792 336V442Z" fill="#1b2027" />
      <path d="M690 104V442M590 322H792M588 236Q596 186 640 160Q684 186 690 236Q696 186 740 160Q784 186 792 236" fill="none" stroke="#3a343a" strokeWidth="9" />
      <path d="M566 440H814V456H566Z" fill="#4b444a" />
      <path d="M572 456H808L800 470H580Z" fill="#29252a" />
      <path d="M604 716H836V838H604Z" fill="#3a292b" />
      <path d="M598 702H842V722H598Z" fill="#50393b" />
      <path d="M604 722H836V728H604Z" fill="#1c1416" />
      <path d="M640 702V838M800 702V838" stroke="#1c1416" strokeWidth="12" />
      <path d="M706 722H734V752Q720 764 706 752Z" fill="#6f665e" />
    </svg>
  );
}

function Crate({ x, viewTop }: { x: number; viewTop: number }) {
  return (
    <svg aria-hidden="true" className="room__built" style={{ left: x, top: CRATE.y - 50 - viewTop }} width={CRATE.w} height={150}>
      <path d="M0 50H200V150H0Z" fill="#4d3a2c" />
      <path d="M0 50H200V56H0ZM0 81H200V85H0ZM0 115H200V119H0Z" fill="#231812" />
      <path d="M0 50H16V150H0ZM184 50H200V150H184Z" fill="#6a5140" />
      <path d="M74 94Q74 88 80 88H120Q126 88 126 94V104Q126 110 120 110H80Q74 110 74 104Z" fill="#120c09" />
    </svg>
  );
}

interface ChestProps {
  wall: Wall;
  viewTop: number;
  /** How many things wait in the unpacking box. */
  waiting: number;
  open: boolean;
  onPress: () => void;
}

/** The chest as a button over its drawing: pressing it opens the unpacking box (package P9, spec U2). */
export function Chest({ wall, viewTop, waiting, open, onPress }: ChestProps) {
  return (
    <button
      type="button"
      className="room__built room__chest"
      data-crate=""
      aria-label={`Unpacking box, ${waiting} waiting`}
      title={`Unpacking box, ${waiting} waiting`}
      aria-expanded={open}
      style={{ left: CRATE.x + wall.built.box, top: CRATE.y - viewTop, width: CRATE.w, height: CRATE.h }}
      onClick={onPress}
    />
  );
}

interface Props {
  wall: Wall;
  viewTop: number;
}

/** The Crypt's own: a rose window high on the wall and the stone tomb below it, moved along the wall with `x` (spec CR9). */
function Tomb({ x, viewTop }: { x: number; viewTop: number }) {
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return `M1020 292L${(1020 + 138 * Math.cos(a)).toFixed(1)} ${(292 + 138 * Math.sin(a)).toFixed(1)}`;
  }).join('');
  return (
    <svg aria-hidden="true" className="room__built room__tomb" style={{ left: x, top: -viewTop }} width={1400} height={848}>
      <circle cx="1020" cy="292" r="154" fill="#0c0b0d" />
      <circle cx="1020" cy="292" r="144" fill="#2c3340" />
      <circle cx="1020" cy="292" r="138" fill="#36404d" />
      <path d={spokes} stroke="#3a343a" strokeWidth="8" fill="none" />
      <circle cx="1020" cy="292" r="92" fill="none" stroke="#3a343a" strokeWidth="8" />
      <circle cx="1020" cy="292" r="40" fill="none" stroke="#3a343a" strokeWidth="8" />
      <circle cx="1020" cy="292" r="144" fill="none" stroke="#3a343a" strokeWidth="9" />
      <path d="M820 690H1220V838H820Z" fill="#3b3a40" />
      <path d="M810 676H1230V696H810Z" fill="#59575f" />
      <path d="M810 696H1230V702H810Z" fill="#1c1b20" />
      <path d="M846 722H950V814H846ZM1090 722H1194V814H1090Z" fill="#2a292e" />
      <path d="M965 818V754Q965 716 1020 716Q1075 716 1075 754V818Z" fill="#0f0f13" />
      <path d="M1020 728V808M994 758H1046" stroke="#59575f" strokeWidth="7" />
    </svg>
  );
}

export function Scenery({ wall, viewTop }: Props) {
  return (
    <>
      {wall.room === 'crypt' ? <Tomb x={wall.built.bay} viewTop={viewTop} /> : <Window x={wall.built.bay} viewTop={viewTop} />}
      <Crate x={CRATE.x + wall.built.box} viewTop={viewTop} />
    </>
  );
}
