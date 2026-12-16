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

// Search looks only where you choose (request 80): at first manga, figures and Funko Pops
v = c.renderVals(); assert.deepEqual(v.cats.filter((o) => o.on === 'true').map((o) => o.n), ['Manga', 'Figures', 'Funko Pops']);
c.find('him'); v = c.renderVals();
assert(v.big === 'Not in Manga, Figures and Funko Pops' && /something like it in CDs/.test(v.line) && v.offOn && !v.no && !v.findNone, 'never a false “not in your list”');
v.offGo(); v = c.renderVals(); assert(v.groups.some((g) => g.n === 'CDs') && v.cats.find((o) => o.n === 'CDs').on === 'true', 'one tap searches CDs too');
c.find('bram stoker'); v = c.renderVals(); assert(v.offOn && v.offT === 'Search Books too');
v.cats.find((o) => o.n === 'Books').go(); v = c.renderVals(); assert.equal(v.big, 'You have it');
c.find('jujutsu'); for (const n of ['Books', 'CDs', 'Figures', 'Funko Pops']) c.renderVals().cats.find((o) => o.n === n).go();
v = c.renderVals(); assert.deepEqual(v.cats.filter((o) => o.on === 'true').map((o) => o.n), ['Manga']); assert.deepEqual(v.groups.map((g) => g.n), ['Books and manga'], 'figures left out');
assert(/More in Figures and Funko Pops/.test(v.line) && v.offOn && v.big === 'You have 10 of 12', v.line);
v.cats.find((o) => o.n === 'Manga').go(); assert.deepEqual(c.renderVals().cats.filter((o) => o.on === 'true').map((o) => o.n), ['Manga'], 'the last one stays on');
assert.deepEqual(JSON.parse(D['shelf-phone']).cats, ['manga'], 'kept on the phone');
assert.deepEqual(mk(true).c.renderVals().cats.filter((o) => o.on === 'true').map((o) => o.n), ['Manga'], 'the same next time');
for (const n of ['Figures', 'Funko Pops']) c.renderVals().cats.find((o) => o.n === n).go(); c.renderVals().clear();

// each page has its own search, which looks only through that page (request 79)
tab('CDs'); v = c.renderVals(); assert(v.pqAria === 'Search CDs only' && v.pqPh === 'Album or artist' && !v.pqOn);
v.pqType({ target: { value: 'him' } }); v = c.renderVals();
assert(v.pqOn && rows(v).length && rows(v).every((r) => IT[r.id].kind === 'CD' && IT[r.id].by === 'HIM'), 'only HIM CDs');
assert(/^\d+ found · you have \d+$/.test(v.phL), v.phL);
tab('Books'); v = c.renderVals(); assert(!v.pqOn && rows(v).length === live.filter((k) => kind(k) === 'books').length, 'the Books page has its own, empty search');
v.pqType({ target: { value: 'jujutsu' } }); v = c.renderVals();
assert.equal(rows(v).length, 12, 'only the 12 Jujutsu Kaisen volumes, no figures'); assert(rows(v).every((r) => kind(r.id) === 'books'));
v.groups[0].go(); v = c.renderVals(); assert.equal(rows(v).length, 12, 'a found group does not fold away');
seg(v.shows, 'Missing'); v = c.renderVals(); assert.deepEqual(rows(v).map((r) => IT[r.id].v), [7, 12], 'missing volumes only'); seg(v.shows, 'All');
tab('Figures'); v = c.renderVals(); v.pqType({ target: { value: 'jujutsu' } }); v = c.renderVals();
assert(rows(v).length && rows(v).every((r) => kind(r.id) === 'figs'), 'the figures of it');
v.pqType({ target: { value: 'qqqqzz' } }); v = c.renderVals(); assert(v.listEmpty && /Search: it covers every page/.test(v.listEmptyT) && v.phL === 'Nothing found on this page');
v.pqClear(); v = c.renderVals(); assert(!v.pqOn && !v.listEmpty);
tab('CDs'); assert(c.renderVals().pqOn, 'each page keeps its own words while you switch');
c.renderVals().pqClear(); assert(!D['shelf-phone'] || !/him/.test(D['shelf-phone']), 'the words are not kept on the phone');

// Filter (request 82): tap an artist, album, manga series or anime; type to narrow the choices
tab('CDs'); v = c.renderVals(); v.filtGo(); v = c.renderVals();
assert(v.sheetFilt && v.filts.map((f) => f.n).join() === 'Artists,Albums', 'CDs: by artist or album');
const him = v.filts[0].items.find((o) => o.n === 'HIM'); assert(him && /^\d+ of \d+$/.test(him.count)); him.go(); v = c.renderVals();
assert(!v.sheetOn && v.filtOn && v.filtT === 'HIM' && rows(v).length && rows(v).every((r) => IT[r.id].by === 'HIM'), 'only HIM');
assert(/^\d+ · you have \d+/.test(v.phL) && +v.phL.split(' ')[0] === rows(v).length, v.phL);
v.filtGo(); v = c.renderVals(); v.pfqType({ target: { value: 'join' } }); v = c.renderVals();
assert.deepEqual(v.filts[1].items.map((o) => o.n), ['Join Me'], 'typing narrows the albums'); assert(!v.filts[0].items.length && v.filts[0].none);
v.filts[1].items[0].go(); v = c.renderVals(); assert.equal(rows(v).length, 1, 'one album'); v.filtEnd(); v = c.renderVals(); assert(!v.filtOn && rows(v).length === live.filter((k) => kind(k) === 'cds').length);
tab('Books'); v = c.renderVals(); v.filtGo(); v = c.renderVals(); assert.deepEqual(v.filts.map((f) => f.n), ['Manga series']);
assert(v.filts[0].items.length > 5 && v.filts[0].items.every((o) => o.n && / of /.test(o.count)), 'every series with its count'); v.pfqType({ target: { value: 'juj' } }); v = c.renderVals();
assert.deepEqual(v.filts[0].items.map((o) => o.n), ['Jujutsu Kaisen']); assert.equal(v.filts[0].items[0].count, '10 of 12'); v.filts[0].items[0].go(); v = c.renderVals();
assert(rows(v).length === 12 && rows(v).every((r) => IT[r.id].s === IT.jjk1.s), 'all of Jujutsu Kaisen, no figures');
seg(v.shows, 'Missing'); v = c.renderVals(); assert.deepEqual(rows(v).map((r) => IT[r.id].v), [7, 12]); seg(v.shows, 'All'); c.renderVals().filtEnd();
// from an item: "All by …" / "All of …"
tab('CDs'); v = c.renderVals(); const cd = rows(v).find((r) => IT[r.id].by === 'Kate Bush'); { cd.go(); v = c.renderVals(); assert(v.pSee && /^All by /.test(v.pSeeT)); v.pSeeGo(); v = c.renderVals();
  assert(v.isList && v.phT === 'CDs' && v.filtOn && !v.pItem && rows(v).length === 1 && v.filtT === 'Kate Bush', 'jumps to the CDs of that artist'); v.filtEnd(); }
tab('Books'); v = c.renderVals(); rows(v).find((r) => r.id === 'jjk1').go(); v = c.renderVals(); assert.equal(v.pSeeT, 'All of Jujutsu Kaisen'); v.pSeeGo(); v = c.renderVals(); assert.equal(rows(v).length, 12); v.filtEnd();
v = c.renderVals(); const single = rows(v).find((r) => IT[r.id].kind === 'Book'); single.go(); assert(!c.renderVals().pSee, 'a single book has no series to show'); c.renderVals().pClose();
tab('Figures'); v = c.renderVals(); v.filtGo(); v = c.renderVals(); assert.deepEqual(v.filts.map((f) => f.n), ['Anime or manga']); v.sheetEnd(); c.renderVals().pqType({ target: { value: '' } }); c.find(''); c.state.pf = {};

// the look (requests 83): eight ready templates, your own ones, text size; on at once, kept on this phone, never in the room's save
v.lookGo(); v = c.renderVals(); assert(v.sheetLook && v.tpls.length === 8 && v.isBuilt && !v.isOwn && v.pics.length === 3);
assert.deepEqual(v.tpls.map((o) => o.n), ['Crypt', 'Candle', 'Moonlight', 'Absinthe', 'Oxblood', 'Ash', 'Velvet', 'Parchment']);
// every ready template is easy to read: text 7:1 or more on dark ones, soft text and marks 4.5:1, the Have pill's own text 4.5:1
for (const [k, T] of Object.entries(m.PHTHEMES)) {
  assert(m.phCon(T.ink, T.bg) >= 7 && m.phCon(T.soft, T.bg) >= 4.5 && m.phCon(T.soft, T.card) >= 4.5, k + ' text');
  assert(m.phCon(T.haveInk, T.have) >= 4.5 && m.phCon(T.ink, T.missBg) >= 4.5 && m.phCon(T.miss, T.bg) >= 4.5 && m.phCon(T.gold, T.bg) >= 4.5, k + ' marks');
}
v.tpls.find((t) => t.n === 'Candle').go(); v = c.renderVals(); assert(/background:#140e09/.test(v.phPage), 'theme');
v.tpls.find((t) => t.n === 'Parchment').go(); v = c.renderVals(); assert(/background:#efe6d4/.test(v.phPage) && /color:#231b14/.test(v.phPage), 'a light one for bright shops');
v.tpls.find((t) => t.n === 'Candle').go(); v = c.renderVals();
v.zoomGo({ target: { value: '130' } }); seg(c.renderVals().pics, 'Small'); v = c.renderVals(); assert(/font-size:22\.1px/.test(v.phPage), v.phPage.slice(-160));
v.zoomGo({ target: { value: '500' } }); assert.equal(c.renderVals().zoomT, '130%', 'nonsense size is ignored');
// your own template: a copy of Candle, then your colours, fonts, picture
v = c.renderVals(); v.makeGo(); v = c.renderVals();
assert(v.isOwn && v.ownN === 'My look 1' && v.tpls.length === 9 && v.tpls[8].on === 'true' && /background:#140e09/.test(v.phPage), 'a copy of what you see');
v.ownName({ target: { value: 'Shop at night' } }); v.cols.find((o) => o.n === 'Background').go({ target: { value: '#102030' } }); v = c.renderVals();
assert(v.ownN === 'Shop at night' && /background:#102030/.test(v.phPage) && v.tpls[8].n === 'Shop at night');
v.cols.find((o) => o.n === 'Background').go({ target: { value: 'red' } }); assert(/background:#102030/.test(c.renderVals().phPage), 'only real colours');
v.cols.find((o) => o.n === 'Text').go({ target: { value: '#203040' } }); v = c.renderVals(); assert(v.warn, 'text too close to the background');
v.fixGo(); v = c.renderVals(); assert(!v.warn && /color:#f2ece2/.test(v.phPage), 'fixed with one tap');
v.bodies.find((o) => o.n === 'Atkinson').go(); v = c.renderVals(); assert(/font-family:'Atkinson Hyperlegible'/.test(v.phPage) && v.bodies.every((o) => /font-family:/.test(o.style)), 'each font shown in itself');
v.heads.find((o) => o.n === 'Cinzel').go(); assert(/Cinzel/.test(c.renderVals().phD));
const id = c.state.pl.theme;
m.phBgPick(c, (cc, label, max, then) => { cc.setState({ hp: { ...cc.state.hp, p99: 'data:image/webp;base64,BACK' } }); then('p99', 1, null); }); v = c.renderVals();
assert(v.hasImg && /url\(data:image\/webp;base64,BACK\)/.test(v.phPage) && /linear-gradient\(#102030b3/.test(v.phPage), 'the picture, darkened 70%');
assert(!c.state.hp.p99 && D['shelf-phone-bg:' + id] === 'data:image/webp;base64,BACK', 'kept on the phone, not among the laptop photos');
v.dimGo({ target: { value: '40' } }); v = c.renderVals(); assert(v.dimT === '40%' && /#10203066/.test(v.phPage));
// it all comes back next time, and a broken template is dropped
let kept = JSON.parse(D['shelf-phone']); assert(kept.own.length === 1 && kept.own[0].body === 'atkinson' && kept.zoom === 130 && kept.pics === 'small' && kept.theme === id);
let p2 = mk(true).c; v = p2.renderVals(); assert(/url\(data:image/.test(v.phPage) && /Atkinson/.test(v.phPage), 'the same next time');
D['shelf-phone'] = JSON.stringify({ ...kept, own: kept.own.concat({ id: 'o1', n: 'x', bg: 'blue' }, { id: 'nope' }) }); assert.equal(mk(true).c.renderVals().tpls.length, 9, 'broken ones dropped');
D['shelf-phone'] = JSON.stringify(kept);
// six at most; delete asks twice and takes the picture with it
for (let n = 0; n < 6; n++) c.renderVals().makeGo();
v = c.renderVals(); assert(v.tpls.length === 14 && /six|6/.test(v.lookSay), v.lookSay);
c.renderVals().tpls[8].go(); v = c.renderVals(); v.delGo(); v = c.renderVals(); assert(/^Tap again/.test(v.delT) && v.tpls.length === 14); v.delGo(); v = c.renderVals();
assert(v.tpls.length === 13 && !D['shelf-phone-bg:' + id] && /background:#0f0d10/.test(v.phPage), 'deleted, back to Crypt');
assert(!D['shelf-room'], 'the phone never saves the room');
// old phones kept a size word: it becomes a size
D['shelf-phone'] = JSON.stringify({ size: 'l', theme: 'moon' }); v = mk(true).c.renderVals(); assert(v.zoomT === '130%' && /#0b0f15/.test(v.phPage));
D['shelf-phone'] = JSON.stringify({ theme: 'pink', size: 'huge', tab: 'nowhere', group: { books: 'colour' } }); v = mk(true).c.renderVals(); assert(v.isFind && /#0f0d10/.test(v.phPage) && v.zoomT === '100%', 'nonsense falls back');
for (const k of Object.keys(D)) if (k.startsWith('shelf-phone')) delete D[k];

// from the laptop: your own photo of a CD reaches the phone (the save stands in for sync)
const L = mk(false), lap = L.c;
L.cdPhoto(lap, 'h24', 'pc', (cc, label, max, then) => { cc.setState({ hp: { ...cc.state.hp, p1700000000001: 'data:image/webp;base64,MINE' } }); then('p1700000000001', 1, null); });
L.writeRoom(lap); assert(D['shelf-room'] && D['shelf-room-pic:p1700000000001']);
p2 = mk(true).c; p2.renderVals(); p2.state.pl = { ...p2.state.pl, tab: 'cds' }; v = p2.renderVals();
assert(/MINE/.test(rows(v).find((r) => r.id === 'h24').pcS), 'the phone shows the photo made on the laptop');
console.log('the phone: opens on Search; Books, CDs and Figures each show their own things once, with picture, details and Have or Missing;');
console.log('  Show, Group and Sort work and are kept; volumes stay in order; one item shows everything and changes nothing;');
console.log('  Search looks only in the kinds you pick, and says so when the rest has a match;');
console.log('  each page has its own search that stays on that page;');
console.log('  Filter picks one artist, album, manga series or anime, by tapping or typing, and an item jumps to all of its kind;');
console.log('  eight readable templates and up to six of your own (colours, fonts, background picture), text size; kept on the phone; a photo added on the laptop shows on the phone');
