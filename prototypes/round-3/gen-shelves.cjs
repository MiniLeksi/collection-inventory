// Generates the round 3 "place it yourself" shelf artboards (laptop + phone for each concept).
// Logic lives in engine.js (shared) + listzones.js (ordered shelves) + room.js / cubes.js / wall.js.
const fs = require('fs');
const path = require('path');
const here = __dirname;
const out = process.argv[2];
const read = (f) => fs.readFileSync(path.join(here, f), 'utf8');
const ENGINE = read('engine.js');
const LIST = read('listzones.js');

const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&amp;family=Figtree:wght@400;500;600;700&amp;display=swap" rel="stylesheet">';
const CSS = 'body{margin:0}.it:hover{filter:brightness(1.1)}.it:active{cursor:grabbing}.it:focus-visible,.btn:focus-visible,select:focus-visible,input:focus-visible,.grip:focus-visible{outline:3px solid #ffd36a;outline-offset:2px}.btn{cursor:pointer}.grip{cursor:grab;touch-action:none}@media (prefers-reduced-motion: reduce){*{transition:none!important;animation:none!important}}';

const ITEM = (list) => `<sc-for list="{{${list}}}" as="s" hint-placeholder-count="6"><sc-if value="{{s.marker}}" hint-placeholder-val="{{ false }}"><span aria-hidden="true" style="{{s.style}}"></span></sc-if><sc-if value="{{s.real}}" hint-placeholder-val="{{ true }}"><button type="button" class="it" data-item="{{s.id}}" aria-label="{{s.aria}}" aria-pressed="{{s.on}}" onPointerDown="{{s.down}}" onClick="{{s.click}}" style="{{s.style}}"><span style="{{s.topStyle}}">{{s.top}}</span><span style="{{s.textStyle}}">{{s.text}}</span><span style="{{s.winStyle}}"></span></button></sc-if></sc-for>`;

const GHOST = '<sc-if value="{{ghost.show}}" hint-placeholder-val="{{ false }}"><div aria-hidden="true" style="{{ghost.wrap}}"><div style="{{ghost.style}}"><span style="{{ghost.topStyle}}">{{ghost.top}}</span><span style="{{ghost.textStyle}}">{{ghost.text}}</span><span style="{{ghost.winStyle}}"></span></div></div></sc-if>';

const DETAIL = (T, tips) => `<sc-if value="{{det.show}}" hint-placeholder-val="{{ false }}"><div style="display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:12px;background:${T.card};border:1px solid ${T.line};color:${T.fg}">
<h3 style="margin:0;font:700 19px/1.2 Archivo, sans-serif">{{det.title}}</h3>
<p style="margin:0;font-size:14px;color:${T.muted}">{{det.sub}}</p>
<p style="margin:0;font-size:14px;font-weight:600">{{det.where}}</p>
<sc-if value="{{det.hasMissing}}" hint-placeholder-val="{{ false }}"><p style="margin:0;font-size:14px;font-weight:600;color:${T.warn}">{{det.missing}}</p></sc-if>
<label style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:${T.muted}">Move to
<select aria-label="Move to" value="{{det.at}}" onChange="{{det.moveTo}}" style="height:44px;border-radius:8px;border:1px solid ${T.line};background:${T.field};color:${T.fg};font:500 15px Figtree, sans-serif;padding:0 8px"><sc-for list="{{det.opts}}" as="o" hint-placeholder-count="5"><option value="{{o.id}}">{{o.name}}</option></sc-for></select></label>
<div style="display:flex;gap:8px"><button class="btn" type="button" onClick="{{det.tidy}}" style="flex:1;min-height:44px;border-radius:10px;border:1px solid ${T.line};background:transparent;color:${T.fg};font:600 15px Figtree, sans-serif">Tidy this shelf</button><button class="btn" type="button" onClick="{{det.close}}" style="flex:1;min-height:44px;border-radius:10px;border:0;background:${T.primary};color:${T.primaryFg};font:700 15px Figtree, sans-serif">Done</button></div>
</div></sc-if>${tips ? `<sc-if value="{{det.none}}" hint-placeholder-val="{{ true }}"><div style="font-size:14px;line-height:1.55;color:${T.muted}">${tips}</div></sc-if>` : ''}`;

const TRAY_ASIDE = (T, trayStyle, emptyColor) => `<aside aria-label="To place and details" style="width:340px;flex:none;box-sizing:border-box;padding:22px;display:flex;flex-direction:column;gap:14px;background:${T.panel};color:${T.fg};position:relative;z-index:2">
<div><h2 style="margin:0;font:800 20px Archivo, sans-serif">To place: {{trayCount}}</h2><p style="margin:4px 0 0;font-size:14px;line-height:1.45;color:${T.muted}">New things you add wait in this box. Drag them onto a shelf.</p></div>
<div data-shelf="tray" aria-label="The box of things to place" style="${trayStyle};display:flex;flex-wrap:wrap;align-items:flex-end;align-content:flex-end;gap:4px;min-height:190px;padding:14px;box-sizing:border-box">${ITEM('tray')}<sc-if value="{{trayEmpty}}" hint-placeholder-val="{{ false }}"><p style="margin:auto;font-size:14px;font-weight:600;color:${emptyColor}">Everything is placed.</p></sc-if></div>
${DETAIL(T, '<p style="margin:0 0 8px"><b>Drag</b> anything: along a shelf, to another shelf, or back into the box. A glowing line shows where it will land; red means it will not fit.</p><p style="margin:0 0 8px"><b>Click</b> an item to see it, move it from a list, or tidy its shelf by series and volume.</p><p style="margin:0">Search makes matching things glow.</p>')}
</aside>`;

const TRAY_PHONE = (T, trayStyle, emptyColor) => `<section aria-label="To place" style="position:absolute;left:0;right:0;bottom:0;height:190px;box-sizing:border-box;padding:10px 14px 16px;background:${T.panel};color:${T.fg};display:flex;flex-direction:column;gap:6px;box-shadow:0 -10px 24px rgb(0 0 0 / .25);z-index:2">
<div style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="margin:0;font:800 17px Archivo, sans-serif">To place: {{trayCount}}</h2><span style="font-size:13px;color:${T.muted}">Drag onto a shelf</span></div>
<div data-shelf="tray" aria-label="The box of things to place" style="${trayStyle};display:flex;align-items:flex-end;gap:4px;height:128px;padding:10px 12px;box-sizing:border-box;overflow-x:auto">${ITEM('tray')}<sc-if value="{{trayEmpty}}" hint-placeholder-val="{{ false }}"><p style="margin:auto;font-size:14px;font-weight:600;color:${emptyColor}">Everything is placed.</p></sc-if></div>
</section>
<sc-if value="{{det.show}}" hint-placeholder-val="{{ false }}"><div role="dialog" aria-label="Item options" style="position:absolute;left:0;right:0;bottom:0;z-index:40;padding:12px 14px 20px;background:${T.panel};border-radius:18px 18px 0 0;box-shadow:0 -16px 36px rgb(0 0 0 / .4)"><div aria-hidden="true" style="width:44px;height:5px;border-radius:3px;background:${T.line};margin:0 auto 10px"></div>${DETAIL(T, '')}</div></sc-if>`;

const HEAD_LAPTOP = (fg, muted, field, line, extra) => `<header style="display:flex;align-items:center;gap:18px;padding:14px 28px;position:relative;z-index:3">
<h1 style="margin:0;font:800 28px Archivo, sans-serif;font-stretch:125%;color:${fg}">Shelf</h1>
<input type="search" aria-label="Find something on your shelves" placeholder="Find on your shelves, try “frieren”" value="{{q}}" onChange="{{onQ}}" style="width:300px;height:42px;box-sizing:border-box;border-radius:10px;border:1px solid ${line};background:${field};color:${fg};padding:0 12px;font:500 15px Figtree, sans-serif">
<p style="margin:0;font-size:14px;color:${muted}">Drag anything to place it. Click it for options.</p>${extra || ''}
</header>`;

const HEAD_PHONE = (fg, muted, field, line, extra) => `<header style="padding:14px 16px 10px;display:flex;flex-direction:column;gap:8px;position:relative;z-index:3">
<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:0;font:800 24px Archivo, sans-serif;font-stretch:125%;color:${fg}">Shelf</h1><span style="flex:1;font-size:13px;color:${muted}">Drag to place, tap for options</span>${extra || ''}</div>
<input type="search" aria-label="Find something on your shelves" placeholder="Find on your shelves" value="{{q}}" onChange="{{onQ}}" style="height:44px;box-sizing:border-box;border-radius:10px;border:1px solid ${line};background:${field};color:${fg};padding:0 12px;font:500 16px Figtree, sans-serif">
</header>`;

const ROOT_OPEN = (styleHole) => `<div data-root="1" onPointerMove="{{move}}" onPointerUp="{{up}}" onPointerCancel="{{cancel}}" style="{{${styleHole}}}">`;

// ---- Themes ----
const T_ROOM = { panel: '#eef0f3', fg: '#1b2230', muted: '#4d5869', line: '#c3cad5', card: '#ffffff', field: '#ffffff', warn: '#8a4b00', primary: '#2d3b52', primaryFg: '#ffffff' };
const T_CUBE = { panel: '#ffffff', fg: '#1d2321', muted: '#4f5a55', line: '#ccd3cf', card: '#f3f5f3', field: '#ffffff', warn: '#8a4b00', primary: '#1f6f5c', primaryFg: '#ffffff' };
const T_WALL = { panel: '#17181c', fg: '#eceae4', muted: '#b5b1a7', line: '#3a3c44', card: '#202227', field: '#111214', warn: '#ffcf7a', primary: '#d9ab6f', primaryFg: '#1d1406' };
const BOX_ROOM = 'border-radius:4px;background:linear-gradient(#b88a5a, #c99c6b 30%, #c49465);box-shadow:inset 0 14px 18px rgb(0 0 0 / .25), 0 8px 16px rgb(0 0 0 / .18);border-top:10px solid #a9784a';
const BOX_CUBE = 'border-radius:10px;background:repeating-linear-gradient(45deg, #d8cfbd 0 6px, #cfc5b1 6px 12px);box-shadow:inset 0 12px 16px rgb(0 0 0 / .14)';
const BOX_WALL = 'border-radius:3px;background:repeating-linear-gradient(#7a5530 0 22px, #5b3d20 22px 25px);box-shadow:inset 0 12px 18px rgb(0 0 0 / .45)';

const GRIP_MOVE = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"></path></svg>';
const GRIP_SIZE = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"></path></svg>';

function roomBody(phone) {
  const T = T_ROOM;
  const head = phone ? HEAD_PHONE('#eef1f6', '#c4ccd8', 'rgb(255 255 255 / .08)', '#53647f') : HEAD_LAPTOP('#eef1f6', '#c4ccd8', 'rgb(255 255 255 / .08)', '#53647f');
  const board = phone
    ? '<div style="{{sh.boardStyle}}"><span style="font:700 12px Figtree, sans-serif;white-space:nowrap">{{sh.name}}</span><span style="{{sh.noteStyle}}">{{sh.note}}</span></div>'
    : '<div style="{{sh.boardStyle}}"><input aria-label="Shelf name" value="{{sh.name}}" onChange="{{sh.rename}}" style="width:190px;height:22px;border:0;background:transparent;color:{{labelColor}};font:700 13px Figtree, sans-serif;padding:0"><span style="{{sh.noteStyle}}">{{sh.note}}</span><button class="btn" type="button" onClick="{{sh.tidy}}" style="height:20px;padding:0 10px;border-radius:10px;border:1px solid currentColor;background:transparent;color:{{labelColor}};font:600 12px Figtree, sans-serif">Tidy</button></div>';
  const kase = `<div style="{{caseStyle}}"><sc-for list="{{shelves}}" as="sh" hint-placeholder-count="4"><section aria-label="{{sh.name}}"><div data-shelf="{{sh.id}}" style="{{sh.rowStyle}}">${ITEM('sh.entries')}</div>${board}</section></sc-for></div>`;
  if (phone) return ROOT_OPEN('wallStyle') + head + `<main style="padding:0 12px">${kase}</main>` + TRAY_PHONE(T, BOX_ROOM, '#2a1a08') + GHOST + '</div>';
  return ROOT_OPEN('wallStyle') + `<main style="flex:1;min-width:0;display:flex;flex-direction:column">${head}<div style="padding:0 28px">${kase}</div></main>` + TRAY_ASIDE(T, BOX_ROOM, '#2a1a08') + GHOST + '</div>';
}

function cubeBody(phone, cols, cube) {
  const T = T_CUBE;
  const head = phone ? HEAD_PHONE('#1d2321', '#4f5a55', '#ffffff', '#b9c2bd') : HEAD_LAPTOP('#1d2321', '#4f5a55', '#ffffff', '#b9c2bd');
  const grid = `<div role="list" aria-label="Cube shelf" style="display:grid;grid-template-columns:repeat(${cols}, minmax(0, 1fr));gap:10px;padding:10px;width:${cols * cube + (cols + 1) * 10}px;box-sizing:border-box;background:#f4f2ec;border-radius:3px;box-shadow:0 26px 40px rgb(40 50 45 / .28), inset 0 0 0 1px #e2ded4"><sc-for list="{{cubes}}" as="sh" hint-placeholder-count="${phone ? 8 : 15}"><div role="listitem" data-shelf="{{sh.id}}" aria-label="{{sh.name}}" style="{{sh.style}}">${ITEM('sh.entries')}<sc-if value="{{sh.empty}}" hint-placeholder-val="{{ false }}"><span aria-hidden="true" style="position:absolute;inset:0;display:grid;place-items:center;font-size:12px;color:#8a938e;pointer-events:none">empty</span></sc-if></div></sc-for></div>`;
  if (phone) return ROOT_OPEN('wallStyle') + head + `<main style="flex:1;min-height:0;overflow-y:auto;padding:4px 0 210px;display:flex;justify-content:center">${grid}</main>` + TRAY_PHONE(T, BOX_CUBE, '#2c2a24') + GHOST + '</div>';
  return ROOT_OPEN('wallStyle') + `<main style="flex:1;min-width:0;display:flex;flex-direction:column">${head}<div style="flex:1;display:flex;align-items:flex-start;justify-content:center;padding-top:16px">${grid}</div></main>` + TRAY_ASIDE(T, BOX_CUBE, '#2c2a24') + GHOST + '</div>';
}

function wallBody(phone) {
  const T = T_WALL;
  const g = phone ? 40 : 30;
  const add = `<button class="btn" type="button" onClick="{{addBoard}}" style="${phone ? '' : 'margin-left:auto;'}min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #5a5d66;background:transparent;color:#eceae4;font:600 14px Figtree, sans-serif">Add a shelf</button>`;
  const head = phone ? HEAD_PHONE('#eceae4', '#b5b1a7', '#111214', '#3a3c44', add) : HEAD_LAPTOP('#eceae4', '#b5b1a7', '#111214', '#3a3c44', add);
  const gripStyle = (side) => `position:absolute;${side}:-${g / 2}px;bottom:-${g / 2 - 4}px;width:${g}px;height:${g}px;border-radius:50%;border:1px solid #5a5d66;background:#111214;color:#eceae4;display:grid;place-items:center;padding:0;z-index:2`;
  const boards = `<div aria-label="Your wall" style="position:relative;flex:1;min-height:0">
<sc-for list="{{boards}}" as="b" hint-placeholder-count="4"><div data-shelf="{{b.id}}" role="group" aria-label="{{b.name}}" style="{{b.style}}"><span aria-hidden="true" style="{{b.light}}"></span>${ITEM('b.entries')}<sc-if value="{{b.hasPreview}}" hint-placeholder-val="{{ false }}"><span aria-hidden="true" style="{{b.preview}}"></span></sc-if><div style="{{b.plank}}"></div><button class="grip" type="button" aria-label="Move this shelf" onPointerDown="{{b.moveDown}}" style="${gripStyle('left')}">${GRIP_MOVE}</button><button class="grip" type="button" aria-label="Make this shelf longer or shorter" onPointerDown="{{b.sizeDown}}" style="${gripStyle('right')}">${GRIP_SIZE}</button></div></sc-for>
</div>`;
  if (phone) return ROOT_OPEN('rootStyle') + head + boards + `<div style="height:190px;flex:none"></div>` + TRAY_PHONE(T, BOX_WALL, '#f3e3c8') + GHOST + '</div>';
  return ROOT_OPEN('rootStyle') + `<main style="flex:1;min-width:0;display:flex;flex-direction:column">${head}${boards}</main>` + TRAY_ASIDE(T, BOX_WALL, '#f3e3c8') + GHOST + '</div>';
}

function page(title, body, logic, props, w, h) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${FONTS}
<style>${CSS}</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${JSON.stringify(Object.assign({ $preview: { width: w, height: h } }, props))}'>
class Component extends DCLogic {
${logic}
${ENGINE}
}
</script>
</body>
</html>
`;
}

const fill = (src, vars) => Object.keys(vars).reduce((t, k) => t.split('__' + k + '__').join(String(vars[k])), src);
const LAP = { W: 1280, H: 800, DIR: '' };
const PHO = { W: 390, H: 844, DIR: 'flex-direction:column;' };

const wallProp = (def, opts) => ({ wall: { editor: 'color', default: def, options: opts } });
const roomProps = Object.assign(wallProp('#2f3e57', ['#2f3e57', '#3f4a3c', '#2b2b2e', '#5e3b3b']), { wood: { editor: 'enum', default: 'walnut', options: ['walnut', 'oak', 'white'] } });
const cubeProps = wallProp('#d6ddd7', ['#d6ddd7', '#e6dccf', '#cfd8e3', '#e9d6d6']);
const wallProps = wallProp('#25272e', ['#25272e', '#2e2a26', '#1f2a2a', '#3a2433']);

const BOARDS_LAP = JSON.stringify([
  { id: 'b1', name: 'the Jujutsu Kaisen shelf', x: 40, y: 250, w: 420, items: ['jjk1', 'jjk2', 'jjk3', 'jjk4', 'jjk5', 'jjk6', 'jjk8', 'gojo'] },
  { id: 'b2', name: 'the Chainsaw Man shelf', x: 520, y: 210, w: 340, items: ['pochita', 'csm1', 'csm2', 'csm3'] },
  { id: 'b3', name: 'the Frieren and music shelf', x: 110, y: 500, w: 330, items: ['fr1', 'fr2', 'cd1', 'cd2'] },
  { id: 'b4', name: 'the book shelf', x: 560, y: 560, w: 260, items: ['bk1', 'bk2'] }]);
const BOARDS_PHO = JSON.stringify([
  { id: 'b1', name: 'the Jujutsu Kaisen shelf', x: 14, y: 150, w: 300, items: ['jjk1', 'jjk2', 'jjk3', 'jjk4', 'jjk5', 'jjk6', 'jjk8', 'gojo'] },
  { id: 'b2', name: 'the Chainsaw Man shelf', x: 120, y: 290, w: 240, items: ['pochita', 'csm1', 'csm2', 'csm3'] },
  { id: 'b3', name: 'the Frieren and music shelf', x: 14, y: 430, w: 200, items: ['fr1', 'fr2', 'cd1', 'cd2'] },
  { id: 'b4', name: 'the book shelf', x: 240, y: 495, w: 130, items: ['bk1', 'bk2'] }]);

const files = [
  ['Room-Laptop', 'Bookcase you arrange, laptop', fill(roomBody(false), {}), fill(read('room.js') + LIST, Object.assign({ SC: 0.85, CAP: 830, FRAME: 14, ROWH: 150, BOARDH: 24, ROWPAD: 10, NOTEFS: 13 }, LAP)), roomProps, LAP],
  ['Room-Phone', 'Bookcase you arrange, phone', roomBody(true), fill(read('room.js') + LIST, Object.assign({ SC: 0.58, CAP: 336, FRAME: 8, ROWH: 106, BOARDH: 22, ROWPAD: 6, NOTEFS: 11 }, PHO)), roomProps, PHO],
  ['Cubes-Laptop', 'Cube shelf, laptop', cubeBody(false, 5, 156), fill(read('cubes.js') + LIST, Object.assign({ SC: 0.58, CAP: 144, CUBE: 156, COLS: 5, COUNT: 15 }, LAP)), cubeProps, LAP],
  ['Cubes-Phone', 'Cube shelf, phone', cubeBody(true, 2, 160), fill(read('cubes.js') + LIST, Object.assign({ SC: 0.58, CAP: 148, CUBE: 160, COLS: 2, COUNT: 8 }, PHO)), cubeProps, PHO],
  ['Wall-Laptop', 'Free wall shelves, laptop', wallBody(false), fill(read('wall.js'), Object.assign({ SC: 0.85, ZH: 160, PL: 14, WW: 940, WH: 730, BOARDS: BOARDS_LAP }, LAP)), wallProps, LAP],
  ['Wall-Phone', 'Free wall shelves, phone', wallBody(true), fill(read('wall.js'), Object.assign({ SC: 0.62, ZH: 118, PL: 12, WW: 390, WH: 515, BOARDS: BOARDS_PHO }, PHO)), wallProps, PHO],
];
for (const [name, title, body, logic, props, dim] of files) {
  const html = page(title, body, logic, props, dim.W, dim.H);
  if (html.includes('__')) { const m = html.match(/__[A-Z]+__/); if (m) throw new Error(name + ' unfilled ' + m[0]); }
  fs.writeFileSync(path.join(out, name + '.dc.html'), html);
  console.log(name, html.length);
}
