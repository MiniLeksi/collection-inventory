// The iPhone (decisions 93 to 97): four pages, Show / Group / Sort, one item, the look, and what comes from the laptop.
//   node unit-phone.mjs
import assert from 'assert';
import { mk } from './check.mjs';

const D = {};
window.localStorage = { getItem: (k) => D[k] ?? null, setItem: (k, v) => { D[k] = String(v); }, removeItem: (k) => { delete D[k]; } };
let m = mk(true), c = m.c, { IT, ALL } = m;
const kind = (k) => (IT[k].kind === 'CD' ? 'cds' : IT[k].k === 'book' ? 'books' : 'figs');
const live = ALL.filter((k) => c.stat(k) !== 'gone'), own = (k) => c.stat(k) === 'own';
const rows = (v) => v.groups.flatMap((g) => g.rows);
const tab = (n) => c.renderVals().phTabs.find((t) => t.n === n).go();
const seg = (l, n) => l.find((o) => o.n === n).go();

// it opens on Search, ready to type, and the room is nowhere
let v = c.renderVals();
assert(v.phone && !v.things && v.isFind && v.findHint && !v.groups.length && v.phTabs.length === 4, 'opens on Search');
assert.deepEqual(v.phTabs.map((t) => t.n), ['Books', 'CDs', 'Figures', 'Search']);

// every page shows its own things, each once
for (const [n, k] of [['Books', 'books'], ['CDs', 'cds'], ['Figures', 'figs']]) {
  tab(n); v = c.renderVals();
  const ids = rows(v).map((r) => r.id), want = live.filter((x) => kind(x) === k);
  assert(v.isList && !v.isFind && v.shows.length === 3, n);
  assert.equal(ids.length, want.length, n + ': each once'); assert.deepEqual(new Set(ids), new Set(want), n + ': only its own kind');
  assert(rows(v).every((r) => r.n && r.meta && /^(Have|Missing)$/.test(r.st) && r.pic), n + ': picture, name, details, mark');
  assert(/· you have \d+/.test(v.phL), v.phL);
}
// books by series: volumes in order, the missing ones named
tab('Books'); v = c.renderVals();
const bz = v.groups.find((g) => g.n === 'Berserk');
assert(bz && bz.count === '13 of 14' && /^Missing \d/.test(bz.sum), JSON.stringify(bz && [bz.count, bz.sum]));
for (const g of v.groups.filter((g) => g.n !== 'Other books')) { const l = g.rows.map((r) => IT[r.id].v); assert.deepEqual(l, l.slice().sort((a, b) => a - b), g.n + ' in volume order'); }
assert.equal(v.groups[v.groups.length - 1].n, 'Other books', 'single books come last');
assert(/Gege Akutami · Volume \d+/.test(rows(v).find((r) => r.id === 'jjk1').meta));
// fold a series away and back
bz.go(); v = c.renderVals(); assert(!v.groups.find((g) => g.n === 'Berserk').rows.length); v.groups.find((g) => g.n === 'Berserk').go(); assert.equal(c.renderVals().groups.find((g) => g.n === 'Berserk').rows.length, 14);
// Show: Missing and Have
seg(v.shows, 'Missing'); v = c.renderVals(); assert(rows(v).length && rows(v).every((r) => !own(r.id)) && rows(v).length === live.filter((k) => kind(k) === 'books' && !own(k)).length, 'only what is missing');
assert(rows(v).some((r) => /^up to \d+ €$/.test(r.price)), 'a wanted one shows the top price');
seg(v.shows, 'Have'); v = c.renderVals(); assert(rows(v).every((r) => own(r.id)));
seg(v.shows, 'All');
// Group by author, sorted; None with Sort by author
v.arrGo(); v = c.renderVals(); assert(v.sheetArr && v.grps.length === 3 && v.sortNote); seg(v.grps, 'Author'); v = c.renderVals();
assert(v.groups.every((g) => g.rows.every((r) => IT[r.id].by === g.n)), 'one author per group');
seg(v.grps, 'None'); v = c.renderVals(); seg(v.sorts, 'Author'); v = c.renderVals();
assert(v.groups.length === 1 && !v.groups[0].head, 'no headings');
const au = rows(v).map((r) => IT[r.id].by); assert.deepEqual(au, au.slice().sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })), 'sorted by author');
assert(/^Sort: Author$/.test(v.arrT), v.arrT); v.sheetEnd();
// CDs by artist, figures by anime and by kind, and by year
tab('CDs'); v = c.renderVals(); assert(v.groups.every((g) => g.rows.every((r) => IT[r.id].by === g.n)) && v.groups.some((g) => g.n === 'HIM'), 'CDs by artist');
tab('Figures'); v = c.renderVals(); assert(v.groups.every((g) => g.rows.every((r) => IT[r.id].from === g.n)), 'figures by anime');
assert(rows(v).some((r) => /· Pop \d+$/.test(r.meta)) && rows(v).some((r) => IT[r.id].k === 'fig' && r.meta.includes(IT[r.id].line)));
v.arrGo(); v = c.renderVals(); seg(v.grps, 'Kind'); v = c.renderVals(); assert.deepEqual(v.groups.map((g) => g.n), ['Figures', 'Funko Pops']);
seg(v.sorts, 'Year'); v = c.renderVals(); const ys = v.groups[0].rows.map((r) => IT[r.id].y || 0); assert.deepEqual(ys, ys.slice().sort((a, b) => b - a), 'newest first'); v.sheetEnd();

// one item: everything, nothing to change
tab('Books'); v = c.renderVals(); rows(v).find((r) => r.id === 'jjk1').go(); v = c.renderVals();
assert(v.pItem && v.pN === IT.jjk1.n && v.pAnsT === 'You have it' && v.pBig.pc, 'the item');
const facts = Object.fromEntries(v.pFacts.map((f) => [f.t, f.v])); assert(facts.Series === 'Jujutsu Kaisen' && facts.Volume === '1' && facts.Author === 'Gege Akutami' && facts['At home'], JSON.stringify(facts));
assert(!Object.keys(v).some((k) => /^(found|lose|save|toWheel|pics|spineGo)$/.test(k) && typeof v[k] === 'function'), 'nothing on the phone changes the collection');
v.pClose(); tab('CDs'); v = c.renderVals(); rows(v)[0].go(); v = c.renderVals(); assert(v.pDisc && v.pRing && Object.fromEntries(v.pFacts.map((f) => [f.t, f.v])).Artist, 'a CD shows case and disc'); v.pClose();

// Search: the big answer and everything of it, on every page kind
tab('Search'); c.find('jujutsu'); v = c.renderVals();
assert.equal(v.big, 'You have 10 of 12'); assert(v.asked2 && v.vols && v.chips.length === 12);
assert.deepEqual(v.groups.map((g) => g.n), ['Books and manga', 'Figures and Pops'], 'manga and figures together');
c.find('zzz'); v = c.renderVals(); assert(v.findNone && v.big === 'Not in your list'); v.clear(); v = c.renderVals(); assert(v.findHint);

// the look: on at once, kept on this phone, never in the room's save
v.lookGo(); v = c.renderVals(); assert(v.sheetLook && v.themes.length === 3 && v.sizes.length === 3 && v.pics.length === 3);
v.themes.find((t) => t.n === 'Candle').go(); v = c.renderVals(); assert(/background:#140e09/.test(v.phPage), 'theme');
seg(v.sizes, 'Largest'); seg(c.renderVals().pics, 'Small'); v = c.renderVals(); assert(/font-size:22\.1px/.test(v.phPage), v.phPage.slice(-160));
seg(v.pics, 'Off'); v = c.renderVals(); tab('Books'); v = c.renderVals(); assert(rows(v).every((r) => !r.pic), 'pictures off');
const kept = JSON.parse(D['shelf-phone']); assert(kept.theme === 'candle' && kept.size === 'l' && kept.pics === 'off' && kept.tab === 'books');
assert(!D['shelf-room'], 'the phone never saves the room');
let p2 = mk(true).c; v = p2.renderVals(); assert(v.isList && /#140e09/.test(v.phPage), 'the same next time');
D['shelf-phone'] = JSON.stringify({ theme: 'pink', size: 'huge', tab: 'nowhere', group: { books: 'colour' } }); v = mk(true).c.renderVals(); assert(v.isFind && /#0f0d10/.test(v.phPage), 'nonsense falls back');
delete D['shelf-phone'];

// from the laptop: your own photo of a CD reaches the phone (the save stands in for sync)
const L = mk(false), lap = L.c;
L.cdPhoto(lap, 'h24', 'pc', (cc, label, max, then) => { cc.setState({ hp: { ...cc.state.hp, p1700000000001: 'data:image/webp;base64,MINE' } }); then('p1700000000001', 1, null); });
L.writeRoom(lap); assert(D['shelf-room'] && D['shelf-room-pic:p1700000000001']);
p2 = mk(true).c; p2.renderVals(); p2.state.pl = { ...p2.state.pl, tab: 'cds' }; v = p2.renderVals();
assert(/MINE/.test(rows(v).find((r) => r.id === 'h24').pcS), 'the phone shows the photo made on the laptop');
console.log('the phone: opens on Search; Books, CDs and Figures each show their own things once, with picture, details and Have or Missing;');
console.log('  Show, Group and Sort work and are kept; volumes stay in order; one item shows everything and changes nothing;');
console.log('  the look changes at once and stays on the phone; a photo added on the laptop shows on the phone');
