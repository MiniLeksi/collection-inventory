// How the Crypt looks when you open it for the first time. After that you arrange it yourself.
// Every thing is put down with the same rules you play by, so nothing can float, overlap or be too tall.
// Two tall cabinets, nearly empty: with them there is room for 150 figures and the Pops. They use the height of the wall, so the room does not get endless.
const TALL = [1, 2, 3, 4, 5, 6].map((n) => (n < 6 ? { id: 's' + n, h: 152, t: 14 } : { id: 's6', h: 236, t: 14 }));
const ROOMY = {
  cases: [{ id: 'k3', x: 3400, n: 'The gallery', k: 'glass', glow: 'candle', w: 860, rows: TALL }, { id: 'k4', x: 4480, n: 'The vault', k: 'stone', w: 860, rows: TALL }],
  at: { k3s2: [['candle-14', 800]], k3s4: [['skull-14', 784]], k3s6: [['trio-14', 752]], k4s1: [['raven-14', 774]], k4s3: [['lantern-14', 792]], k4s5: [['skull-15', 784]] },
};
const CRYPT = {
  fu: { bay: 130, box: 1095 }, wall: 'Slate',
  cases: [
    { id: 'k0', x: 0, n: 'Behind glass', k: 'glass', glow: 'candle', w: 560 },
    { id: 'k1', x: 1400, n: 'The undead', k: 'coffin', w: 560 },
    { id: 'k2', x: 2130, n: 'Pop graves', k: 'stone', w: 772, rows: [{ id: 's1', h: 140, t: 14 }, { id: 's2', h: 236, t: 14 }, { id: 's3', h: 236, t: 16 }],
      div: ['s2', 's3'].flatMap((r, j) => [0, 1, 2].map((i) => ({ id: 'k2d' + (j * 3 + i + 1), x: 184 + i * 196, t: 12, a: r, b: r }))) },
    ...ROOMY.cases,
  ],
  sh: [{ id: 'p1', k: 'plinth', x: 726, y: 650, w: 170, n: 'Plinth' }, { id: 'w8', x: 3080, y: 520, w: 220, c: 170, n: 'Crypt shelf' }],
  hang: [
    { id: 'x1', k: 'memento', x: 752, y: 120, z: 1 },
    { id: 'x2', k: 'moons', x: 3106, y: 150, z: 1 },
    { id: 'x3', k: 'web', x: 2998, y: 690, z: 0.7, f: false, at: { e: 'k2:r', d: 0 } },
    { id: 'x4', k: 'spider', x: 1342, y: CEIL, z: 1.2, at: { e: 'top', d: 1342 } },
    { id: 'x5', k: 'sskull', x: 0, y: 0, z: 0.9, a: -8, on: { id: 'tomb', s: 'l', u: 52, v: 46 } },
  ],
  // where: [what, how far along, which picture (1 is a Pop out of its box), turned around]
  at: {
    k0s1: [['f_guts', 24], ['f_grif', 130], ['candle-11', 200], ['f_levi', 300], ['f_eren', 366], ['raven-11', 462, 0, 1]],
    k0s2: [['f_gojo', 20, 1], ['f_toji', 86], ['f_suku', 150], ['f_powr', 290], ['f_chai', 356], ['f_maki', 486]],
    k0s3: [['f_edel', 24], ['f_alel', 92], ['skull-11', 224], ['f_kane', 330], ['f_frie', 440]],
    k0s4: [['f_ligh', 18], ['f_ell', 66], ['orb-11', 150], ['f_emma', 262], ['f_norm', 320], ['roses-11', 420]],
    p1: [['f_gber', 18]],
    tomb: [['trio-11', 8], ['p_poch', 126, 1], ['skull-12', 300]],
    k1s1: [['f_doll', 80], ['f_cast', 150], ['candle-12', 216]],
    k1s2: [['f_pyra', 28], ['f_aluc', 170], ['f_ande', 320]],
    k1s3: [['f_hunt', 70], ['f_mari', 180], ['headjar-11', 320]],
    k1s4: [['hand-11', 60], ['cauldron-11', 170], ['eyejar-11', 300]],
    k2s1: [['p_nosf', 16, 1], ['p_othr', 84, 1], ['lantern-11', 168], ['p_mort', 262, 1], ['p_poe', 326, 1], ['brainjar-11', 420], ['p_seba', 540, 1], ['p_ciel', 604, 1], ['p_grel', 668, 1]],
    k2s2: [['p_ryuk', 6], ['p_kane', 98], ['p_levi', 202], ['p_edel', 294], ['p_unde', 400], ['candle-13', 512], ['p_emil', 594], ['p_vlad', 686]],
    k2s3: [['p_colo', 8], ['hourglass-11', 124], ['p_suku', 197], ['p_gojo', 300], ['p_go14', 398], ['skull-13', 490], ['p_powr', 590]],
    p_ryuk: [['p_ell', 0]], p_kane: [['p_touk', 0]], p_levi: [['p_mika', 0]], p_edel: [['p_alel', 0]],
    p_emil: [['p_vict', 0]], p_vlad: [['p_cast', 0]], p_suku: [['p_yuji', 11]], p_gojo: [['p_yogo', 0]], p_powr: [['p_reze', 11]],
    w8: [['bottle-11', 14], ['raven-12', 84]],
    ...ROOMY.at,
  },
};
const furnish = (c) => {
  const { cases, sh, hang, fu, wall, at } = CRYPT, o = { room: 'crypt', cases, sh, hang, fu, wall };
  let P = {};
  c.as(o, () => {
    for (const s in at) for (const [id, x, v, f] of at[s]) P = c.put(P, id, { p: 'stand', ...(f ? { f: true } : {}), ...(v ? { v } : {}) }, s, x) || P;
  });
  const left = ALL.filter((k) => IT[k].vs && IT[k].st === 'own' && !P[k]);
  c.state = { ...c.state, box: left.concat(c.state.box), other: { ...o, P } };
};
// A room saved before the tall cabinets were there gets them too, at the end of its wall, where nothing of yours can be.
// all: today and every edit, so that undo never takes the cabinets away
const roomier = (all) => {
  const crypts = all.map((o) => (o.room === 'crypt' ? o : o.other)), x = Math.max(ROOMY.cases[0].x, ...crypts.map((r) => wallW(r.cases, r.sh) + 70)) - ROOMY.cases[0].x;
  return all.map((o, n) => {
    const r = crypts[n], P = { ...r.P };
    if (r.cases.some((q) => q.id === 'k3')) return o;
    for (const s in ROOMY.at) for (const [id, at] of ROOMY.at[s]) if (!o.P[id] && !o.other.P[id] && !o.box.includes(id)) P[id] = { p: 'stand', s, x: at };
    const now = { P, cases: r.cases.concat(ROOMY.cases.map((q) => ({ ...q, x: q.x + x }))) };
    return r === o ? { ...o, ...now } : { ...o, other: { ...r, ...now } };
  });
};
