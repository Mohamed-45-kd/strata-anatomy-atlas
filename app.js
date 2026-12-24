// The interface: layers, compare tools, search, details, close-ups, tour and quiz.
import { Viewer } from './viewer.js';
import { SYSTEMS, DEPTHS, REGIONS, ALIASES, NOTES, CLOSEUPS, TOUR, QUIZ, MOVES } from './content.js';
import { SAMPLES } from './lessons.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const press = (list, on) => list.forEach(b => b.setAttribute('aria-pressed', String(on(b))));
const SIDE = ['', 'Left', 'Right'], small = matchMedia('(max-width: 900px)');
const DIRS = { front: [0, 0.03, 1], back: [0, 0.03, -1], left: [1, 0.03, 0], right: [-1, 0.03, 0] };
const SWATCH = { skin: '#b5815f', fascia: '#d9d2c4', muscles: '#a63a30', joints: '#b9cdcb', bones: '#e6d9bd', arteries: '#c9202c', veins: '#2d5cab', heart: '#7d1f25', nerves: '#dfae22', brain: '#cf8f9e', senses: '#6b4a2c', organs: '#cf8270', repro: '#d3a794', lymph: '#5d9a63' };

let v;
try { v = new Viewer($('#gl')); } catch { $('#load').innerHTML = '<p>This browser could not start 3D graphics. Try a recent version of Chrome, Edge, Firefox or Safari, with hardware acceleration switched on.</p>'; throw new Error('WebGL2 unavailable'); }
window.strata = v;
let L = [];                               // labels on the current close-up
const S = { mode: 'explore', on: new Set(DEPTHS[1].on), ghost: new Set(), hidden: new Set(), only: null, off: new Set(), big: false, move: null, look: 1, t: 0, out: false, near: false, sel: [], faint: false, compare: 0, reveal: 'bones', cx: 0.5, cy: 0.42, close: null, tour: -1, quiz: null };

// ---------- small things kept on this device ----------
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('strata-' + k)) ?? d; } catch { return d; } }, set: (k, x) => { try { localStorage.setItem('strata-' + k, JSON.stringify(x)); } catch { /* private window: nothing is kept */ } } };
const framed = (() => { try { return window.top !== window; } catch { return true; } })();
const slug = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bySlug = h => v.parts.find(p => slug(full(p)) === h), setHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* not allowed in this frame */ } };
let saved = store.get('saved', []);
function savedList() {
  $('#savedbox').hidden = !saved.length;
  $('#saved').replaceChildren(...saved.map(h => { const p = bySlug(h); return p && el('li', {}, el('button', { textContent: full(p), onclick: () => select(p, true) }), el('button', { textContent: 'Remove', ariaLabel: 'Remove ' + full(p), onclick: () => keep(h) })); }).filter(Boolean));
}
function keep(h) { saved = saved.includes(h) ? saved.filter(x => x !== h) : [...saved, h]; store.set('saved', saved); savedList(); info(); }
// A link such as #left-femur, #beating-heart or #quiz opens that view
function route() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return false; const c = CLOSEUPS.find(c => slug(c.name) === h), m = MOVES.find(m => slug(m.name) === h), p = !c && !m && bySlug(h);
  if (h.startsWith('lesson=')) { const l = unpack(h.slice(7)); if (!l) return false; playLesson(l); } else if (h === 'quiz') $('#m-quiz').click(); else if (m) { setMode('move'); openMove(m); } else if (c) { setMode('close'); document.body.dataset.tab = ''; tab('left'); openClose(c); } else if (p) select(p, true); else return false; return true;
}
addEventListener('hashchange', route);

// ---------- what is drawn ----------
const inBox = (p, b) => !b || p.c.every((c, i) => c >= b[i] && c <= b[i + 3]);
const closeHas = (c, p) => c.show.some(([s, re, b]) => p.sys === s && re.test(p.name) && inBox(p, b));
const nearOf = p => (v.near?.[p.id] || []).map(i => v.parts[i]).filter(q => p.sys === 'heart' || !/papillary|leaflet/i.test(q.name));
const inGroup = ([, sys, re], p) => sys.includes(p.sys) && (!re || re.test(p.name));
const GLASS = new Set(['cornea']);
function refresh() {
  const sel = new Set(S.sel.map(p => p.id)), c = S.mode === 'close' && S.close, quiz = S.mode === 'quiz', mv = S.mode === 'move' && S.move, team = mv && teams(mv), by = S.near && S.sel[0] && !c && !mv ? new Set(nearOf(S.sel[0]).map(q => q.id)) : null, veil = by && ['organs', 'heart', 'nerves', 'arteries', 'veins', 'lymph'].includes(S.sel[0].sys), lay = mv && LOOKS[S.look][1];
  v.apply(p => {
    let a = c ? closeHas(c, p) && !c.groups?.some(g => S.off.has(g[0]) && inGroup(g, p)) : S.on.has(p.sys); if (mv) a = lay.includes(p.sys) || (S.look < 3 && S.look > 0 && p.side < 3 && p.sys === 'muscles' && (team.work.test(p.name) || team.rest.test(p.name)) && (mv.id === 'jaw' || p.side !== 2)); if (S.hidden.has(p.id) || (S.only && !S.only.has(p.id))) a = false;
    const picked = sel.has(p.id); let ghost = 0;
    if (picked && (!c || S.tour >= 0)) a = true; if (by?.has(p.id) && !['fascia', 'skin'].includes(p.sys)) a = true;
    if (GLASS.has(p.kind)) ghost = 1; if (c?.glass?.test(p.name)) ghost = 1; if (c?.back?.includes(p.sys)) ghost = 2; if (!c && S.ghost.has(p.sys)) ghost = 2; if ((S.faint || S.out || by) && sel.size && !mv) ghost = 2; if (by?.has(p.id) && !S.out) ghost = p.sys === 'fascia' ? 2 : veil && p.sys === 'muscles' ? 1 : 0;
    if (picked && !c?.glass?.test(p.name) && !c?.back?.includes(p.sys)) ghost = 0;
    return { a, b: !c && !quiz && !mv && S.compare && S.reveal === p.sys && !S.hidden.has(p.id), hi: picked ? 2 : mv && p.sys === 'muscles' && team.work.test(p.name) && (mv.id === 'jaw' || p.side !== 2) ? 1 : 0, ghost };
  });
  v.compare(c || quiz || mv ? 0 : S.compare, S.cx * v.w, S.cy * v.h, lensR());
  const l = $('#lens'), s = $('#split'), cmp = c || quiz || mv ? 0 : S.compare; l.hidden = cmp !== 1; s.hidden = cmp !== 2;
  l.style.cssText = `left:${S.cx * 100}%;top:${S.cy * 100}%;width:${lensR() * 2}px;height:${lensR() * 2}px`; s.style.left = S.cx * 100 + '%'; s.setAttribute('aria-valuenow', Math.round(S.cx * 100));
  press($$('#depths button, #peel button'), b => { const d = DEPTHS[b.dataset.d]; return d.on.length === S.on.size && d.on.every(x => S.on.has(x)) && !S.only; });
  const at = $('#depths [aria-pressed=true]'); $('#depthname').textContent = at ? at.textContent : 'Your own mix';
  for (const li of $$('#systems li')) { const k = li.dataset.s; li.querySelector('input').checked = S.on.has(k); li.querySelector('button').classList.toggle('on', S.on.has(k)); }
}
const lensR = () => Math.max(60, Math.min(v.w, v.h) * 0.19);

// ---------- details ----------
const note = p => NOTES.find(([re]) => re.test(p.name))?.[1] || SYSTEMS[p.sys][1];
const full = p => (p.side ? SIDE[p.side] + ' ' + (/^[A-Z]{2}|^[A-Z][a-z]+ [A-Z]\d/.test(p.name) ? p.name : p.name[0].toLowerCase() + p.name.slice(1)) : p.name);
const size = p => { const d = Math.max(...p.hi.map((h, i) => h - p.lo[i])) * 100; return d >= 1 ? `${d.toFixed(d < 10 ? 1 : 0)} cm` : `${(d * 10).toFixed(0)} mm`; };
const say = window.speechSynthesis ? (t, lang = 'en-GB') => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = lang; u.rate = 0.95; speechSynthesis.speak(u); return u; } : null;
const hush = () => say && speechSynthesis.cancel();
const btn = (t, fn, on) => { const b = el('button', { textContent: t, onclick: fn }); if (on != null) b.setAttribute('aria-pressed', String(on)); return b; };
function info() {
  caption(); const box = $('#info'); box.replaceChildren(); hush(); const p = S.sel[0]; if (!p && S.mode === 'move' && S.move) return moveInfo(box);
  if (!p || S.mode === 'quiz') {
    const c = S.mode === 'close' && S.close, one = S.on.size === 1 && [...S.on][0];
    const [t, d] = c ? [c.name, c.text] : S.mode === 'quiz' ? ['Quiz', 'Find each structure on the body. Names stay hidden until you answer.'] : one ? SYSTEMS[one] : ['Human body', `${v.parts.filter(p => p.kind !== 'cloth').length.toLocaleString('en')} structures to turn, peel away and search. Press any part to learn about it.`];
    box.append(el('h3', { textContent: t }), el('p', { textContent: d })); const acts = el('div', { className: 'acts' });
    if (say && S.mode !== 'quiz') acts.append(btn('Read aloud', () => say(`${t}. ${d}`)));
    if (S.hidden.size || S.only) acts.append(btn('Show hidden parts', () => { S.hidden.clear(); S.only = null; refresh(); info(); }));
    box.append(acts); return;
  }
  const hop = ps => el('div', { className: 'chips' }, ...ps.map(q => { const dot = el('i'); dot.style.background = SWATCH[q.sys]; return el('button', { onclick: () => step(q) }, dot, full(q)); }));
  const pair = v.parts.filter(q => q.sys === p.sys && q.name === p.name && q.side && q.side !== p.side && p.side), both = S.sel.some(q => q.side !== p.side);
  box.append(el('h3', { textContent: p.name }), el('em', { textContent: p.latin, lang: 'la', hidden: !p.latin || p.latin.toLowerCase() === p.name.toLowerCase() }), el('p', { textContent: note(p) }));
  const dl = el('dl'); for (const [a, b] of [['System', SYSTEMS[p.sys][0]], p.side && ['Side', both ? 'Both' : SIDE[p.side]], ['Longest side', size(p)]].filter(Boolean)) dl.append(el('dt', { textContent: a }), el('dd', { textContent: b })); box.append(dl);
  const acts = el('div', { className: 'acts' });
  const seen = MOVES.find(m => p.sys === 'muscles' ? m.work.test(p.name) : p.sys === 'bones' && m.bones.test(p.name)) || (p.sys === 'muscles' && MOVES.find(m => m.rest.test(p.name)));
  if (S.mode === 'move') acts.append(btn('Back to the movement', clear)); else acts.append(btn(S.out ? 'Put it back' : 'Take it out', () => out(!S.out), S.out));
  if (seen && S.mode !== 'move') acts.append(btn('See it move', () => openMove(seen, p)));
  acts.append(btn('Zoom to it', () => fly(S.sel)));
  if (S.mode === 'explore' && S.tour < 0) acts.append(btn('Ask AI about it', () => askOpen(true, `What does the ${full(p).toLowerCase()} do?`)));
  const more = !!S.more; acts.append(btn(more ? 'Less' : 'More', () => { S.more = !more; info(); }, more));
  if (more) {
  acts.append(btn('Fade the rest', () => { S.faint = !S.faint; refresh(); info(); }, S.faint), btn('Isolate', isolate, !!S.only), btn('Hide', hide));
  if (pair.length) acts.append(btn(both ? 'One side' : 'Both sides', () => { S.sel = both ? [p] : [p, ...pair]; refresh(); info(); }));
  const h = slug(full(p)), has = saved.includes(h); acts.append(btn(has ? 'Saved' : 'Save', () => keep(h), has));
  if (!framed) acts.append(btn('Copy link', async e => { const b = e.target; try { await navigator.clipboard.writeText(location.href.split('#')[0] + '#' + h); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; } }));
  if (say) acts.append(btn('Read aloud', () => say(`${p.name}. ${note(p)}`)));
  } box.append(acts);
  const by = nearOf(p).slice(0, 8); if (by.length && S.mode === 'explore') { box.append(el('h4', { textContent: 'Right next to it' }), hop(by)); const b = btn(S.near ? 'Hide their names' : 'Show and name them', () => { S.near = !S.near; if (S.near) out(false); refresh(); info(); clearStage(); names(); }, S.near); box.append(el('div', { className: 'acts' }, b)); }
}
// In big view the panels are hidden, so a small caption names the chosen part
function caption() { const c = $('#cap'), p = S.sel[0]; c.hidden = !(S.big && p && S.mode !== 'quiz' && S.tour < 0); if (!c.hidden) c.replaceChildren(el('b', { textContent: full(p) }), el('p', { textContent: note(p) })); }
// On a phone, close the sheet so the body has the whole screen
function clearStage() { if (small.matches && S.near) { tab(''); v.inset = 60; fly(S.sel, null, 1.9); } }
// Step to a part that touches this one, and keep exploring from there
function step(q) { out(false); if (!S.on.has(q.sys)) S.faint = true; select(q); fly([q], null, 2.2); if (!S.near && !v.anchors([q])[0]) { S.faint = true; refresh(); info(); } }
// Label the parts that touch the selected one
function names() { document.body.toggleAttribute('data-near', S.near); if (S.mode !== 'explore') return; v.inset = S.near ? (small.matches ? 60 : 90) : 0; const p = S.sel[0]; labels(S.near && p && v.near ? nearOf(p).filter(q => v.parts[q.id].on && !['fascia', 'skin'].includes(q.sys)).slice(0, small.matches ? 6 : 8).map(q => ({ p: q, t: full(q) })) : []); settle(); }
// Lift the part out of the body and turn it on its own
function out(on) { if (on === S.out) return; S.out = on; $('#outbar').hidden = !on; document.body.toggleAttribute('data-out', on); if (on) { S.near = false; names(); if (small.matches) { tab(''); fly(S.sel); v.render(); } v.ctl.autoRotate = false; $('#spin').setAttribute('aria-pressed', 'false'); v.takeOut(S.sel); } else v.takeOut(null); refresh(); info(); }
$('#back').onclick = () => out(false);
const isolate = () => { if (!S.sel.length) return; S.only = S.only ? null : new Set(S.sel.map(p => p.id)); refresh(); info(); };
const hide = () => { if (!S.sel.length) return; out(false); S.sel.forEach(p => S.hidden.add(p.id)); S.sel = []; S.faint = false; refresh(); info(); };
const clear = () => { out(false); S.near = false; names(); if (S.sel.length && S.mode === 'explore') setHash(''); S.sel = []; S.faint = false; S.only = null; refresh(); info(); };
function fly(ps, dir, room = 1.5) {
  const lo = [0, 1, 2].map(i => Math.min(...ps.map(p => p.lo[i]))), hi = [0, 1, 2].map(i => Math.max(...ps.map(p => p.hi[i]))), c = lo.map((x, i) => (x + hi[i]) / 2), r = Math.hypot(...hi.map((h, i) => h - lo[i])) / 2;
  let d = dir || v.dir(); if (!dir) { const back = c[2] < -0.045 && c[1] > 0.6; if ((back && d[2] > 0) || (!back && d[2] < -0.2 && c[2] > 0.02)) d = [Math.sign(c[0]) * 0.35, 0.08, back ? -1 : 1]; }
  v.look([...c, Math.max(room > 2 ? 0.1 : 0.035, r * (r > 0.2 ? 1.2 : room))], d);
}
function select(p, go) {
  if (!p) return clear(); if (S.sel[0] !== p) out(false); S.sel = [p]; if (S.only && !S.only.has(p.id)) S.only = null; S.hidden.delete(p.id);
  if (go) { setMode('explore'); S.near = false; S.sel = [p]; S.faint = !S.on.has(p.sys) || S.ghost.has(p.sys) || ['brain', 'nerves', 'lymph', 'arteries', 'veins', 'organs', 'heart'].includes(p.sys); if (!S.on.has(p.sys)) { S.on = new Set([p.sys, 'bones']); S.ghost.clear(); } if (S.compare) setCompare(0); if (small.matches) { info(); document.body.dataset.tab = ''; tab('right'); } fly([p], null, S.faint ? 2.6 : 1.5); }
  if (S.mode === 'explore' || S.mode === 'close') setHash(slug(full(p)));
  refresh(); info(); names();
}

// ---------- panels ----------
DEPTHS.forEach((d, i) => { const b = el('button', { textContent: d.name, title: d.name, onclick: () => depth(i) }); b.dataset.d = i; $('#depths').append(b); });
DEPTHS.forEach((d, i) => { const b = el('button', { textContent: d.short || d.name, onclick: () => depth(i) }); b.dataset.d = i; $('#peel').append(b); });
function depth(i) { out(false); S.near = false; names(); S.on = new Set(DEPTHS[i].on); S.ghost = new Set(DEPTHS[i].ghost); S.only = null; S.sel = []; S.faint = false; refresh(); info(); }
function systems() {
  $('#systems').replaceChildren(...Object.keys(SYSTEMS).map(k => {
    const name = SYSTEMS[k][2] || SYSTEMS[k][0], box = el('input', { type: 'checkbox', id: 'sys-' + k, ariaLabel: 'Show ' + name, onchange: () => { box.checked ? S.on.add(k) : S.on.delete(k); S.ghost.delete(k); S.only = null; refresh(); info(); } });
    const dot = el('i'); dot.style.background = SWATCH[k]; const li = el('li', {}, box, el('button', { onclick: () => { if ($('#left').hasAttribute('data-combine')) return box.click(); S.on = new Set([k]); S.ghost.clear(); S.only = null; S.sel = []; S.faint = false; refresh(); info(); } }, dot, name, el('small', { textContent: v.sys[k]?.count ?? '' }))); li.dataset.s = k; return li;
  }));
}
$('#with').append(...Object.keys(SYSTEMS).map(k => el('option', { value: k, textContent: SYSTEMS[k][0] }))); $('#with').value = S.reveal; $('#with').onchange = e => { S.reveal = e.target.value; refresh(); };
function setCompare(m) { S.compare = m; press($$('#modes button'), b => +b.dataset.c === m); $('#withrow').hidden = !m; if (m) { S.cx = 0.5 + v.ox / v.w; S.cy = 0.4; } refresh(); }
$$('#modes button').forEach(b => { b.onclick = () => { if (+b.dataset.c && S.on.has(S.reveal) && S.on.size === 1) { S.reveal = S.reveal === 'bones' ? 'organs' : 'bones'; $('#with').value = S.reveal; } setCompare(+b.dataset.c); }; });
$('#regions').append(...Object.keys(REGIONS).map(k => btn(k, () => v.look(REGIONS[k], k === 'Whole body' ? [0.12, 0.04, 1] : v.dir()))));
$('#apart').oninput = e => { const c = S.mode === 'close' && S.close; c ? (v.explode(e.target.value / 100, c.at.slice(0, 3), [1.3, 1.3, 1.3]), settle()) : v.explode(e.target.value / 100, [0, 1, 0], [1.2, 0.3, 1.6]); };
$$('#view [data-v]').forEach(b => { b.onclick = () => v.look(v.home[0], DIRS[b.dataset.v]); }); $$('#view [data-z]').forEach(b => { b.onclick = () => v.zoom(+b.dataset.z); });
$('#reset').onclick = () => { const c = S.mode === 'close' && S.close; S.hidden.clear(); if (c) return openClose(c); $('#apart').value = 0; v.explode(0); setCompare(0); clear(); v.look(REGIONS['Whole body'], [0.12, 0.04, 1]); };
// Free space around the body: what the panels, the card and the open sheet leave over
v.pads = () => {
  const box = v.canvas.getBoundingClientRect(), shown = e => e && !e.hidden && e.offsetWidth, card = $('#banner'), head = $('header'), vw = $('#view');
  const p = { l: 0, r: 0, t: 8, b: 8 }, whole = v.home?.[0][3] > 0.5; if (shown(card)) p.t = card.getBoundingClientRect().bottom - box.top + 8;
  if (S.mode === 'move' || S.out) p.b = 72;
  if (S.big) { if (S.mode === 'close') p.b = 60; return p; }
  if (small.matches) { const sheet = $(document.body.dataset.tab === 'left' ? '#left' : document.body.dataset.tab === 'right' ? '#right' : '#none'); if (shown(sheet)) p.b += sheet.offsetHeight; if (S.mode === 'close') p.b += 54; return p; }
  p.l = $('#left').getBoundingClientRect().right - box.left + 8; p.r = box.right - vw.getBoundingClientRect().left + 8; if (!shown(card) && (!whole || v.w < 1120)) p.t = head.offsetHeight;
  return p;
};
function big(on) {
  S.big = on; document.body.toggleAttribute('data-big', on); $('#big').setAttribute('aria-pressed', String(on)); $('#unbig').hidden = !on;
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  caption(); v.moved ? v.recenter() : v.look(...v.home); settle();
}
$('#big').onclick = () => big(true); $('#unbig').onclick = () => big(false); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.big) big(false); });
$('#spin').onclick = e => { const on = !v.ctl.autoRotate; v.ctl.autoRotate = on; v.ctl.autoRotateSpeed = 2.2; e.target.setAttribute('aria-pressed', String(on)); v.draw(); };
setInterval(() => { if (v.ctl.autoRotate && L.length) settle(); }, 700);
function tab(t) { if (small.matches && t && t === document.body.dataset.tab) t = ''; document.body.dataset.tab = t; press($$('#tabs button'), b => b.dataset.t === t); const sh = t && small.matches ? $('#' + t).offsetHeight : 0; document.body.style.setProperty('--sheet', sh + 8 + 'px'); place(); } $$('#tabs button').forEach(b => { b.onclick = () => { tab(b.dataset.t); if (!v.moved && S.mode !== 'explore') v.look(...v.home); }; }); tab(small.matches ? '' : 'left');

// ---------- modes ----------
function setMode(m) {
  if (S.tour >= 0) endTour(); const was = S.mode; S.mode = m; v.floor = m === 'explore' || m === 'quiz'; press($$('nav button'), b => b.id === 'm-' + m); $$('[data-mode]').forEach(d => { d.hidden = d.dataset.mode !== m; }); tipHide();
  if (was !== m) { S.sel = []; S.faint = false; S.only = null; S.hidden.clear(); S.quiz = null; $('#banner').hidden = true; $('#apart').value = 0; v.explode(0); S.close = null; out(false); S.near = false; S.move = null; play2(false); if (v.move) v.setMove(null); v.inset = 0; labels([]); live(null); } document.body.dataset.view = m;
  $('#apartbox').hidden = m === 'move' || m === 'quiz' || (m === 'close' && !!S.close?.live); $('#find').style.visibility = m === 'quiz' ? 'hidden' : ''; $('#tabs button').textContent = { explore: 'Layers', close: 'Close-ups', quiz: 'Quizzes', move: 'Movements' }[m];
}
$('#m-explore').onclick = () => { const back = S.mode !== 'explore'; setMode('explore'); if (back) setHash(''); refresh(); info(); if (back) v.look(REGIONS['Whole body'], [0.12, 0.04, 1]); };
$('#m-close').onclick = () => { setMode('close'); document.body.dataset.tab = ''; tab('left'); openClose(CLOSEUPS[0]); }; $('#m-quiz').onclick = () => { setMode('quiz'); setHash('quiz'); startQuiz('Bones'); };
CLOSEUPS.forEach(c => { const b = btn(c.name, () => openClose(c), false); b.dataset.id = c.id; $('#closeups').append(el('li', {}, b)); });
// Heartbeat, breathing, blood flow and the cut through the heart
function live(c) {
  const L = c?.live; v.live = L || null; $('#live').hidden = !L; $('#cutbox').hidden = c?.cut == null; v.cut(c?.cut ?? null); if (c?.cut != null) $('#cut').value = c.cut * 100; S.off.clear(); $('#apartbox').hidden = !!L;
  $('#groups').replaceChildren(...(c?.groups || []).map(g => { const b = btn(g[0], () => { S.off.has(g[0]) ? S.off.delete(g[0]) : S.off.add(g[0]); b.setAttribute('aria-pressed', String(!S.off.has(g[0]))); refresh(); settle(); }, true); return b; }));
  if (!L) sound(false); play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function play(on) { v.playing = on; $('#play').textContent = on ? 'Pause' : 'Play'; $('#play').setAttribute('aria-pressed', String(on)); v.draw(); }
$('#play').onclick = () => play(!v.playing); $('#rate').oninput = e => { v.bpm = +e.target.value; $('#bpm').textContent = e.target.value; }; $('#cut').oninput = e => { v.cut(e.target.value / 100); clearTimeout(S.cutT); S.cutT = setTimeout(settle, 200); };
let ac = null, loud = false;
function sound(on) { loud = on; $('#sound').setAttribute('aria-pressed', String(on)); if (on) { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { loud = false; } if (!v.playing) play(true); } }
$('#sound').onclick = () => sound(!loud);
v.onbeat = k => { if (!loud || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), len = k ? 0.09 : 0.14; o.type = 'triangle'; o.frequency.setValueAtTime(k ? 130 : 95, t); o.frequency.exponentialRampToValueAtTime(k ? 70 : 45, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(k ? 0.45 : 0.8, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02); };
function openClose(c) {
  setHash(slug(c.name));
  S.close = c; live(c); S.sel = []; S.faint = false; S.only = null; S.hidden.clear(); press($$('#closeups button'), b => b.dataset.id === c.id);
  $('#apart').value = (c.explode || 0) * 100; v.explode(c.explode || 0, c.at.slice(0, 3), [1.3, 1.3, 1.3]); refresh(); info(); v.inset = !c.labels.length ? 0 : small.matches ? 70 : 96; labels([]);
  const list = (c.labels.map(([s, n, side, t]) => { const p = v.parts.find(q => q.sys === s && q.name === n && (!side || q.side === side)); if (!p) console.warn('label not found', n); return p && { p, t: t || n }; }).filter(Boolean)); labels(list); v.look(c.at, c.dir);
}

// ---------- moving the joints ----------
const LOOKS = [['Bones', ['bones', 'joints']], ['Working muscles', ['bones', 'joints']], ['All muscles', ['bones', 'joints', 'muscles', 'senses']], ['Skin', ['skin', 'senses']]];
const teams = m => S.t < -1 ? { work: m.rest, rest: m.work } : { work: m.work, rest: m.rest };      // sliding the other way swaps the team
MOVES.forEach(m => { const b = btn(m.name, () => openMove(m), false); b.dataset.id = m.id; $('#moves').append(el('li', {}, b)); });
$('#m-move').onclick = () => { setMode('move'); document.body.dataset.tab = ''; tab('left'); openMove(MOVES[0]); };
function openMove(m, p) {
  if (S.mode !== 'move') setMode('move'); setHash(slug(m.name)); S.move = m; S.look = Math.min(S.look, (m.looks || 4) - 1); S.sel = []; S.faint = false; S.only = null; S.t = 0; press($$('#moves button'), b => b.dataset.id === m.id);
  $('#ang').min = m.min; $('#ang').max = m.max; v.setMove(m); turn(m.min < 0 ? 0 : m.min); refresh(); info(); v.look(m.at, m.dir); if (p && small.matches) tab(''); if (matchMedia('(prefers-reduced-motion: reduce)').matches) turn(m.max * 0.6); else play2(true);
}
function turn(t) {
  const m = S.move; if (!m) return; const was = S.t < -1; S.t = Math.max(m.min, Math.min(m.max, t)); $('#ang').value = S.t; const n = Math.round(Math.abs(S.t)); $('#deg').textContent = `${n}° ${m.min < 0 && S.t < -1 ? 'up' : m.min < 0 && n ? 'down' : ''}`.trim();
  v.bend(S.t, S.t < 0 ? S.t / m.min : S.t / m.max); if (was !== (S.t < -1)) { refresh(); if (!S.sel.length) info(); }
}
let loop = 0;
function play2(on) {
  cancelAnimationFrame(loop); loop = 0; $('#go').textContent = on ? 'Pause' : 'Play'; $('#go').setAttribute('aria-pressed', String(on)); if (!on || !S.move) return;
  const m = S.move, span = m.max - m.min; let k = Math.acos(1 - 2 * (S.t - m.min) / span), last = performance.now();
  const f = now => { k += Math.min(60, now - last) / 1000 * 1.25; last = now; turn(m.min + span * (0.5 - 0.5 * Math.cos(k))); loop = requestAnimationFrame(f); }; loop = requestAnimationFrame(f);
}
$('#go').onclick = () => play2(!loop); $('#ang').oninput = e => { play2(false); turn(+e.target.value); };
function moveInfo(box) {
  const m = S.move, t = teams(m), pick = re => { const seen = new Set(); return v.parts.filter(p => p.sys === 'muscles' && p.side !== 2 && re.test(p.name) && !seen.has(p.name) && seen.add(p.name)); };
  const chips = re => el('div', { className: 'chips' }, ...pick(re).map(p => el('button', { textContent: p.name.replace(/ muscle$/, ''), onclick: () => { play2(false); select(p); } })));
  const seg = el('div', { className: 'chips' }, ...LOOKS.slice(0, m.looks || 4).map(([n], i) => btn(n, () => { S.look = i; refresh(); info(); }, i === S.look)));
  seg.className = 'acts'; box.append(el('h3', { textContent: m.name }), el('p', { textContent: m.text }), el('h4', { textContent: 'Pulling' }), chips(t.work), el('h4', { textContent: 'Letting go' }), chips(t.rest), el('h4', { textContent: 'Show' }), seg);
  if (say) box.append(el('div', { className: 'acts' }, btn('Read aloud', () => say(`${m.name}. ${m.text}`))));
}

// ---------- labels with leader lines, set in two columns like a printed plate ----------
function labels(list) {
  $('#labels').replaceChildren(); $('#lines').replaceChildren();
  L = list.map(({ p, t }) => { const b = el('button', { textContent: t, onclick: () => select(p) }), ns = 'http://www.w3.org/2000/svg', ln = document.createElementNS(ns, 'line'), dot = document.createElementNS(ns, 'circle'); dot.setAttribute('r', 3.5); $('#labels').append(b); $('#lines').append(ln, dot); return { p, b, ln, dot }; });
  place();
}
function place() {
  if (!L.length) return; const pts = L.map(l => ({ ...l, at: v.project(l.p, l.pt) })).sort((a, b) => a.at[0] - b.at[0]), half = Math.ceil(pts.length / 2), pd = v.pads(), free = v.w - pd.l - pd.r, top = pd.t + 24, bot = v.h - pd.b - 24, pad = small.matches ? 4 : 10;
  [pts.slice(0, half), pts.slice(half)].forEach((col, right) => {
    col.sort((a, b) => a.at[1] - b.at[1]); const gap = Math.min(54, (bot - top) / Math.max(1, col.length)); let y = top - gap; const ys = col.map(c => (y = Math.max(y + gap, Math.min(bot, Math.max(top, c.at[1])))));
    for (let i = ys.length - 1, lim = bot; i >= 0; i--) { ys[i] = Math.min(ys[i], lim); lim = ys[i] - gap; }
    col.forEach((c, i) => {
      c.b.classList.toggle('r', !!right); c.b.classList.toggle('l', !right); const w = c.b.offsetWidth, cw = Math.min(small.matches ? 96 : 136, free * 0.28), x = right ? v.w - pd.r - pad - cw : pd.l + pad + cw - w; c.b.style.left = x + 'px'; c.b.style.top = ys[i] + 'px';
      const x1 = right ? x - 2 : x + w + 2; for (const [k, val] of [['x1', x1], ['y1', ys[i]], ['x2', c.at[0]], ['y2', c.at[1]]]) c.ln.setAttribute(k, val); c.dot.setAttribute('cx', c.at[0]); c.dot.setAttribute('cy', c.at[1]);
    });
  });
}
function settle() { if (!L.length || v.tween) return; v.anchors(L.map(l => l.p)).forEach((pt, i) => { const l = L[i]; l.pt = pt || l.p.c; l.b.classList.toggle('hid', !pt); l.ln.classList.toggle('hid', !pt); l.dot.classList.toggle('hid', !pt); l.b.title = pt ? '' : 'Hidden behind other parts from this angle'; }); place(); }
v.onsettle = settle; v.onframe = place; v.onresize = () => { if (v.atlas) refresh(); settle(); };

// ---------- search ----------
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let hits = [], cur = 0;
function find(q) {
  q = norm(q.trim()); if (q.length < 2) return []; const alias = Object.keys(ALIASES).filter(k => k === q || (q.length > 3 && k.startsWith(q))).flatMap(k => ALIASES[k]), seen = new Map(), words = q.split(/\s+/);
  for (const p of v.parts) {
    const n = norm(p.name), la = norm(p.latin), side = norm(SIDE[p.side]); let sc = 0;
    if (n === q) sc = 100; else if (alias.includes(n)) sc = 99; else if (alias.some(a => n.includes(a))) sc = alias.some(a => n.startsWith(a)) ? 90 : 80; else if (n.startsWith(q)) sc = 70; else if (words.every(w => n.includes(w) || side === w)) sc = 50; else if (la.includes(q)) sc = 30;
    if (!sc) continue; sc -= n.length / 20 + (p.side === 2 && !words.includes('right') ? 1 : 0) + (['skin', 'fascia', 'joints'].includes(p.sys) ? 8 : 0); const key = p.id; seen.set(key, { p, sc });
  }
  return [...seen.values()].sort((a, b) => b.sc - a.sc).slice(0, 40).map(x => x.p);
}
function showHits() { const u = $('#hits'); u.replaceChildren(...(hits.length ? hits.map((p, i) => { const li = el('li', { role: 'option', onpointerdown: e => { e.preventDefault(); choose(p); } }, full(p), el('small', { textContent: SYSTEMS[p.sys][0] })); li.setAttribute('aria-selected', String(i === cur)); return li; }) : [el('li', { textContent: 'Nothing found. Try another word.' })])); u.hidden = false; $('#q').setAttribute('aria-expanded', 'true'); u.children[cur]?.scrollIntoView({ block: 'nearest' }); }
const closeHits = () => { $('#hits').hidden = true; $('#q').setAttribute('aria-expanded', 'false'); }, choose = p => { $('#q').value = ''; closeHits(); $('#q').blur(); select(p, true); };
$('#q').oninput = e => { cur = 0; hits = find(e.target.value); e.target.value.trim().length < 2 ? closeHits() : showHits(); }; $('#q').onblur = closeHits;
$('#q').onkeydown = e => { if (e.key === 'Escape') { e.target.value = ''; closeHits(); e.target.blur(); } else if (e.key === 'Enter' && hits[cur]) choose(hits[cur]); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(hits.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); showHits(); } e.stopPropagation(); };

// ---------- pointer ----------
const gl = $('#gl'), tip = $('#tipbox'), tipHide = () => { tip.hidden = true; v.hover(null); }; let down = null, want = null, lensDrag = false;
const xy = e => { const r = gl.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const moveCmp = (x, y) => { S.cx = Math.max(0.02, Math.min(0.98, x / v.w)); S.cy = Math.max(0.02, Math.min(0.98, y / v.h)); const l = $('#lens'); l.style.left = S.cx * 100 + '%'; l.style.top = S.cy * 100 + '%'; $('#split').style.left = S.cx * 100 + '%'; v.compare(S.compare, S.cx * v.w, S.cy * v.h, lensR()); };
let grab = null;
gl.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || !v.atlas) return; const [x, y] = xy(e);
  if (S.out) grab = { x, y }; else if (S.mode === 'move') { const p = v.pick(x, y); if (!p) return; const a = v.bentAt(p, S.t), b = v.bentAt(p, S.t + (S.t < S.move.max - 2 ? 2 : -2)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) return; grab = { x, y, p }; v.ctl.enabled = false; }
  if (grab) gl.setPointerCapture(e.pointerId);
}, true);
gl.addEventListener('pointermove', e => {
  if (!grab || !e.isPrimary) return; const [x, y] = xy(e), dx = x - grab.x, dy = y - grab.y; if (S.out) { v.turnOut(dx, dy); grab.x = x; grab.y = y; return; }
  if (!grab.on && Math.hypot(dx, dy) < 5) return; if (!grab.on) { grab.on = true; play2(false); }
  const s = S.t > S.move.max - 2 ? -1 : 1, a = v.bentAt(grab.p, S.t), b = v.bentAt(grab.p, S.t + s), ux = (b[0] - a[0]) * s, uy = (b[1] - a[1]) * s, k = (dx * ux + dy * uy) / Math.max(0.6, ux * ux + uy * uy); grab.x = x; grab.y = y; turn(S.t + Math.max(-12, Math.min(12, k)));
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (grab) { grab = null; v.ctl.enabled = true; } });
gl.addEventListener('pointerdown', e => { down = [...xy(e), e.pointerId]; tipHide(); if (S.compare === 1 && S.mode === 'explore' && e.pointerType !== 'mouse' && Math.hypot(down[0] - S.cx * v.w, down[1] - S.cy * v.h) < lensR()) { lensDrag = true; v.ctl.enabled = false; } }, true);
gl.addEventListener('pointermove', e => { const [x, y] = xy(e); if (S.compare === 1 && S.mode === 'explore' && (lensDrag || (e.pointerType === 'mouse' && !e.buttons))) moveCmp(x, y); if (e.pointerType === 'mouse' && !e.buttons && S.mode !== 'quiz' && !S.out && !loop) { want = [x, y]; } });
setInterval(() => { if (!want || !v.atlas) return; const [x, y] = want; want = null; const p = v.pick(x, y); v.hover(p ? p.id : null); tip.hidden = !p; if (p) { tip.textContent = full(p); tip.style.left = Math.min(x + 14, v.w - tip.offsetWidth - 6) + 'px'; tip.style.top = Math.max(4, y - 34) + 'px'; } }, 70);
gl.addEventListener('pointerleave', () => { want = null; tipHide(); });
addEventListener('pointerup', () => { if (lensDrag) { lensDrag = false; v.ctl.enabled = true; } });
gl.addEventListener('pointerup', e => { if (!down) return; const [x, y] = xy(e), far = Math.hypot(x - down[0], y - down[1]); down = null; if (far > 6 || !v.atlas) return; const p = v.pick(x, y); tipHide(); if (S.mode === 'quiz') return answer(p); if (S.tour >= 0 || S.out) return; if (S.mode === 'move') { if (p) play2(false); } select(p); if (p && small.matches && !S.big && S.mode !== 'move' && document.body.dataset.tab !== 'right') tab('right'); });
gl.addEventListener('dblclick', e => { const p = S.mode !== 'quiz' && S.mode !== 'move' && !S.out && v.pick(...xy(e)); if (p) { select(p); fly([p]); } });
const sp = $('#split'); sp.onpointerdown = e => { sp.setPointerCapture(e.pointerId); sp.onpointermove = m => moveCmp(xy(m)[0], S.cy * v.h); }; sp.onpointerup = sp.onpointercancel = () => { sp.onpointermove = null; };
sp.onkeydown = e => { const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); moveCmp((S.cx + d) * v.w, S.cy * v.h); sp.setAttribute('aria-valuenow', Math.round(S.cx * 100)); } };
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
  if (k === '/') { e.preventDefault(); $('#q').focus(); } else if (k.toLowerCase() === 'f') big(!S.big); else if (k === 'Escape') { if (S.out) return out(false); if (S.big) return big(false); S.tour >= 0 ? endTour(true) : S.mode === 'explore' ? clear() : (S.mode === 'close' || S.mode === 'move') && clear(); } else if (k >= '1' && k <= '5' && S.mode === 'explore' && S.tour < 0) depth(k - 1); else if (S.mode !== 'quiz' && k.toLowerCase() === 'h') hide(); else if (S.mode !== 'quiz' && k.toLowerCase() === 'i') isolate(); else if (k === 'ArrowLeft') v.turn(-0.2); else if (k === 'ArrowRight') v.turn(0.2); else if (k === 'ArrowUp') v.zoom(0.88); else if (k === 'ArrowDown') v.zoom(1.14);
});

// ---------- guided tour ----------
let voice = false, STEPS = TOUR, lesson = null;
$('#tour').onclick = () => { lesson = null; STEPS = TOUR; begin(); };
function begin() { askOpen(false); setMode('explore'); $('#apart').value = 0; v.explode(0); setCompare(0); S.tour = 0; if (small.matches) tab(''); stop(); }
const VIEWS = { front: [0.12, 0.05, 1], back: [-0.12, 0.05, -1], left: [1, 0.08, 0.25], right: [-1, 0.08, 0.25] };
// A lesson step can open a close-up (beating heart, breathing chest...) without leaving the tour
function stageClose(c) {
  if (c) { S.mode = 'close'; document.body.dataset.view = 'close'; openClose(c); return; }
  if (S.mode === 'close') { S.mode = 'explore'; document.body.dataset.view = 'explore'; S.close = null; live(null); labels([]); v.inset = 0; $('#apart').value = 0; v.explode(0); setHash(''); }
}
const findPart = ([sys, name, side]) => v.parts.filter(q => q.sys === sys && q.name === name && (!side || !q.side || q.side === side));
const DEEP = { muscles: 1, arteries: 2, veins: 2, nerves: 2, lymph: 2, organs: 3, heart: 3, brain: 3, repro: 3, senses: 3, bones: 4, joints: 4, skin: 0, fascia: 1 };
function stop() {
  document.body.toggleAttribute('data-tour', true);
  const t = STEPS[S.tour], b = $('#banner'), last = S.tour === STEPS.length - 1, c = t.closeup && CLOSEUPS.find(x => x.id === t.closeup);
  stageClose(c); if (!c) depth(t.depth);
  const picks = (t.picks || (t.pick ? [t.pick] : [])).flatMap(findPart);
  if (picks.length) { S.sel = picks; S.faint = !c && picks.some(p => ['nerves', 'arteries', 'veins', 'heart', 'organs', 'brain', 'joints'].includes(p.sys)); if (!c) picks.forEach(p => { if (!S.on.has(p.sys)) { S.on.add(p.sys); S.faint = true; } }); }
  refresh(); info();
  const go = el('div', { className: 'go' }); if (S.tour) go.append(btn('Back', () => { S.tour--; stop(); }));
  const nx = btn(last ? (lesson ? 'Finish' : 'Finish') : 'Next', () => { if (last) { lesson ? lessonEnd() : endTour(true); } else { S.tour++; stop(); } }); nx.className = 'main'; go.append(nx);
  if (say) go.append(btn(voice ? 'Stop voice' : 'Read aloud', () => { voice = !voice; voice ? stop() : (hush(), stop()); }));
  go.append(btn('Close', () => endTour(true)), el('span', { textContent: `${S.tour + 1} of ${STEPS.length}` }));
  const head = lesson ? [el('small', { className: 'kicker', textContent: (lesson.ai ? 'AI lesson · ' : 'Lesson · ') + lesson.title, dir: 'auto' })] : [];
  b.replaceChildren(...head, el('b', { textContent: t.name, dir: 'auto' }), el('p', { textContent: t.text, dir: 'auto' }), go); b.lang = lesson?.lang || 'en'; b.hidden = false;
  const aim = picks.filter(p => p.side !== 2).length ? picks.filter(p => p.side !== 2) : picks;
  if (c) { if (aim.length && c.id !== 'blood') fly(aim, c.dir, 2.6); }
  else if (Array.isArray(t.at)) v.look(t.at, t.dir); else if (aim.length && t.zoom) fly(aim, t.dir, 2.2); else { const r = REGIONS[t.at] || REGIONS['Whole body']; v.look(lesson ? [...r.slice(0, 3), Math.min(0.885, r[3] * 1.7)] : r, t.dir); }
  if (voice) say(t.text, lesson?.lang || 'en-GB');
}
function endTour(home) { document.body.removeAttribute('data-tour'); stageClose(null); S.tour = -1; voice = false; hush(); $('#banner').hidden = true; if (home) { depth(1); S.sel = []; S.faint = false; refresh(); info(); v.look(REGIONS['Whole body'], [0.12, 0.04, 1]); } }

// ---------- AI lessons ----------
// A lesson is a list of steps that the tour engine plays: layer, camera, parts to light up, optional close-up.
const lessons = store.get('lessons', []);
const toSteps = l => l.steps.map(s => ({ name: s.title, text: s.text, depth: s.depth, at: s.region, dir: VIEWS[s.view] || VIEWS.front, closeup: s.closeup || '', picks: s.parts.map(p => [p.system, p.name, p.side]), zoom: s.region !== 'Whole body' && s.parts.length > 0 && s.parts.length < 3 }));
function playLesson(l) {
  if (!l?.steps?.length) return; lesson = l; STEPS = toSteps(l);
  if (l.ai && !lessons.some(x => x.title === l.title && x.question === l.question)) { lessons.unshift(l); lessons.length = Math.min(lessons.length, 12); store.set('lessons', lessons); myLessons(); }
  begin();
}
function lessonEnd() {
  const l = lesson, b = $('#banner'), go = el('div', { className: 'go' });
  stageClose(null); depth(1); S.sel = []; S.faint = false; refresh(); info(); v.look(REGIONS['Whole body'], [0.12, 0.04, 1]);
  if (l.quiz?.length) { const q = btn(`Take the quiz (${l.quiz.length})`, () => aiQuiz(l)); q.className = 'main'; go.append(q); }
  go.append(btn('Watch again', () => playLesson(l)), btn('Share lesson', e => share(l, e.currentTarget)), btn('Close', () => endTour(true)));
  const more = el('div', { className: 'chips' }, ...(l.followups || []).map(f => el('button', { textContent: f, dir: 'auto', onclick: () => ask(f) })));
  b.replaceChildren(el('small', { className: 'kicker', textContent: 'Lesson finished' }), el('b', { textContent: l.title, dir: 'auto' }), ...(l.safety ? [el('p', { className: 'safety', textContent: l.safety, dir: 'auto' })] : []), el('p', { textContent: 'Test yourself on the body, share it with your class, or keep going.' }), go, ...(l.followups?.length ? [el('h4', { textContent: 'Ask next' }), more] : [])); b.hidden = false;
}
function aiQuiz(l) {
  const items = l.quiz.map(x => [x.name, x.hint, x.name, DEEP[x.system] ?? 1, x.system]);
  setMode('quiz'); startQuiz('lesson', { depth: 1, sys: [...new Set(l.quiz.map(x => x.system))], items });
}
// Lessons travel inside the link itself, so a teacher can send one to a class with no account and no server
const pack = l => { const j = JSON.stringify({ ...l, ai: undefined }), u = new TextEncoder().encode(j); let bin = ''; u.forEach(x => { bin += String.fromCharCode(x); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function unpack(t) { try { const bin = atob(t.replace(/-/g, '+').replace(/_/g, '/')), u = Uint8Array.from(bin, c => c.charCodeAt(0)), l = JSON.parse(new TextDecoder().decode(u)); l.ai = true; return l; } catch { return null; } }
async function share(l, b) { const url = location.href.split('#')[0] + '#lesson=' + pack(l); try { if (navigator.share && mobile) await navigator.share({ title: l.title, text: 'A 3D anatomy lesson: ' + l.title, url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } } catch { b.textContent = 'Could not copy'; } }

const LEVEL_NAMES = { kids: 'Kids', school: 'School', university: 'University' };
let level = store.get('level', 'school');
function askOpen(on, text) {
  const box = $('#askbox'); box.hidden = !on; $('#ask').setAttribute('aria-pressed', String(on)); document.body.toggleAttribute('data-ask', on);
  if (on) { if (S.tour >= 0) endTour(false); if (S.mode !== 'explore') { setMode('explore'); refresh(); info(); v.look(REGIONS['Whole body'], [0.12, 0.04, 1]); } if (text != null) $('#aq').value = text; status(''); setTimeout(() => $('#aq').focus(), 50); }
}
$('#ask').onclick = () => askOpen($('#askbox').hidden); $('#askx').onclick = () => askOpen(false);
$('#levels').append(...Object.entries(LEVEL_NAMES).map(([k, t]) => { const b = btn(t, () => { level = k; store.set('level', k); press($$('#levels button'), x => x.dataset.k === level); }, k === level); b.dataset.k = k; return b; }));
$('#samples').append(...SAMPLES.map(l => el('li', {}, el('button', { onclick: () => { askOpen(false); playLesson({ ...l, ai: false }); } }, el('span', { textContent: l.question, dir: 'auto' }), el('small', { textContent: 'Ready · works offline' })))));
function myLessons() { $('#minebox').hidden = !lessons.length; $('#mine').replaceChildren(...lessons.map(l => el('li', {}, el('button', { onclick: () => { askOpen(false); playLesson(l); } }, el('span', { textContent: l.title, dir: 'auto' }), el('small', { textContent: l.question, dir: 'auto' }))))); } myLessons();
const status = (t, bad) => { const s = $('#astatus'); s.textContent = t; s.hidden = !t; s.classList.toggle('bad', !!bad); };
let busy = false;
async function ask(q) {
  q = (q ?? $('#aq').value).trim(); if (q.length < 3 || busy) return; askOpen(true, q);
  const pre = SAMPLES.find(l => l.question.toLowerCase() === q.toLowerCase()); if (pre) { askOpen(false); return playLesson({ ...pre, ai: false }); }
  if (!navigator.onLine) return status('You are offline. The ready lessons below work without internet.', true);
  busy = true; $('#ago').disabled = true; $('#askbox').setAttribute('aria-busy', 'true'); status('Planning your lesson on the body…');
  const slow = setTimeout(() => status('Choosing the parts to show you…'), 3500);
  try {
    const r = await fetch('api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, level }), signal: AbortSignal.timeout(70000) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'The AI tutor could not answer just now.');
    if (!j.ok) return status(j.message || 'Try a question about the human body.', true);
    askOpen(false); playLesson({ ...j, ai: true });
  } catch (e) { status((e.name === 'TimeoutError' ? 'The AI tutor took too long.' : e.message) + ' The ready lessons below still work.', true); }
  finally { clearTimeout(slow); busy = false; $('#ago').disabled = false; $('#askbox').removeAttribute('aria-busy'); }
}
$('#askform').onsubmit = e => { e.preventDefault(); ask(); };
$('#aq').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } if (e.key === 'Escape') askOpen(false); e.stopPropagation(); };
// Speak the question in the device's language
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Rec) { const mic = $('#amic'); mic.hidden = false; mic.onclick = () => { const r = new Rec(); r.lang = navigator.language || 'en-US'; r.interimResults = true; mic.setAttribute('aria-pressed', 'true'); status('Listening…'); r.onresult = e => { $('#aq').value = [...e.results].map(x => x[0].transcript).join(''); }; r.onend = () => { mic.setAttribute('aria-pressed', 'false'); status(''); if ($('#aq').value.trim()) ask(); }; r.onerror = () => status('I could not hear that. Try typing instead.', true); r.start(); }; }

// ---------- quiz ----------
$('#quizzes').append(...Object.keys(QUIZ).map(k => { const b = btn(k, () => startQuiz(k), false); b.dataset.k = k; return el('li', {}, b); }));
const best = store.get('best', {}), bests = () => $$('#quizzes button').forEach(b => { const n = best[b.dataset.k]; b.replaceChildren(b.dataset.k, ...(n == null ? [] : [el('small', { textContent: `Best ${n} of 10` })])); }); bests();
const isIt = (it, p, q) => p && [].concat(q.sys).includes(p.sys) && (it[0] instanceof RegExp ? it[0].test(p.name) : p.name === it[0]);
function startQuiz(k, custom) {
  press($$('#quizzes button'), b => b.dataset.k === k); const q = custom || QUIZ[k], items = [...q.items]; for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  S.quiz = { k, q, items: items.slice(0, 10), i: 0, score: 0, tries: 0, done: false, custom: !!custom }; S.quiz.n = S.quiz.items.length; quizAsk();
}
function quizAsk(msg) {
  const z = S.quiz, b = $('#banner'), d = z.items[z.i][3] ?? z.q.depth; if (!msg) { z.tries = 0; z.done = false; S.on = new Set(DEPTHS[d].on); S.ghost = new Set(DEPTHS[d].ghost); if (z.items[z.i][4]) S.on.add(z.items[z.i][4]); S.sel = []; S.faint = false; S.only = null; refresh(); info(); if (small.matches) tab(''); }
  const it = z.items[z.i], name = it[2] || it[0], go = el('div', { className: 'go' }), next = z.i === z.n - 1 ? 'See score' : 'Next'; if (z.done) { const n = btn(next, () => { z.i++; z.i > z.n - 1 ? score() : quizAsk(); }); n.className = 'main'; go.append(n); } else go.append(btn('Show me', () => reveal('Here it is.')));
  go.append(el('span', { textContent: `${z.i + 1} of ${z.n}, score ${z.score}` })); b.replaceChildren(el('b', { textContent: 'Find: ' + name, dir: 'auto' }), el('p', { textContent: msg || `Hint: ${it[1]}.`, dir: 'auto' }), go); b.hidden = false; if (!msg) v.look(REGIONS['Whole body'], [0.12, 0.04, 1]);
}
function reveal(msg) { const z = S.quiz, it = z.items[z.i]; z.done = true; S.sel = v.parts.filter(p => isIt(it, p, z.q)); S.faint = true; refresh(); quizAsk(`${msg} ${note(S.sel[0])}`); fly(S.sel.filter(p => p.side !== 2).length ? S.sel.filter(p => p.side !== 2) : S.sel); }
function answer(p) {
  const z = S.quiz; if (!z || z.done || !p) return; const it = z.items[z.i];
  if (isIt(it, p, z.q)) { if (!z.tries) z.score++; reveal(z.tries ? 'Yes, that is it.' : 'Correct.'); } else if (++z.tries > 1) reveal(`That was the ${full(p).toLowerCase()}. This is the right one.`); else { S.sel = [p]; refresh(); quizAsk(`That is the ${full(p).toLowerCase()}. Try once more.`); }
}
function score() { const z = S.quiz, record = !z.custom && z.score > (best[z.k] ?? -1); if (record) { best[z.k] = z.score; store.set('best', best); bests(); } const go = el('div', { className: 'go' }), n = btn('Play again', () => z.custom ? startQuiz(z.k, z.q) : startQuiz(z.k)); n.className = 'main'; go.append(n); S.sel = []; S.faint = false; refresh(); v.look(REGIONS['Whole body'], [0.12, 0.04, 1]); $('#banner').replaceChildren(el('b', { textContent: `You got ${z.score} of ${z.n} on the first try` }), el('p', { textContent: (record && z.score ? 'A new best. ' : '') + (z.score > 7 ? 'Strong work. Try another set.' : 'Use Explore to look again at the ones you missed, then have another go.') }), go); z.done = true; }

// ---------- start ----------
const look = l => { if (l) document.documentElement.dataset.look = 'light'; else delete document.documentElement.dataset.look; $('#look').textContent = l ? 'Dark background' : 'Light background'; v.u.uDark.value = l ? 0 : 1; store.set('look', l ? 1 : 0); };
$('#look').onclick = () => { look(!store.get('look', 0)); theme(); };
$('#combine').onclick = e => { const on = $('#left').toggleAttribute('data-combine'); e.target.setAttribute('aria-pressed', String(on)); e.target.textContent = on ? 'Done combining' : 'Combine systems'; };
const theme = () => { const c = getComputedStyle(document.documentElement), d = document.createElement('i'); d.style.color = 'var(--ac)'; document.body.append(d); const m = getComputedStyle(d).color.match(/[\d.]+/g).map(Number); d.remove(); v.colors(m.slice(0, 3).map(x => x / 255)); };
look(store.get('look', 0)); theme();
const bar = $('#load i'), start = async () => {
  try {
    await v.load('data/', (what, k, s) => { bar.style.width = k * 100 + '%'; if (what === 'index') { systems(); refresh(); info(); } if (s) { v.sync(); v.draw(); if (s === 'bones') { $('#load').className = 'small'; $('#load p').textContent = 'Loading deeper layers'; } } if (what === 'done') { $('#load').hidden = true; settle(); savedList(); route(); hello(); document.body.dataset.ready = '1'; } });
  } catch (e) { console.error(e); $('#load').className = ''; $('#load p').textContent = 'The body did not finish loading. Check your connection and reload the page.'; }
};

// ---------- installing and working offline ----------
let asked = null;
const mobile = matchMedia('(pointer: coarse)').matches, alone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); asked = e; offer(); });
addEventListener('appinstalled', () => { asked = null; $('#hello').hidden = true; offer(); });
function offer() { const can = !!asked; $('#install').hidden = $('#install2').hidden = !can; }
async function install() {
  if (!asked) return; try { asked.prompt(); await asked.userChoice; } catch (e) { console.error(e); } asked = null; offer();
}
$('#install').onclick = $('#install2').onclick = install; $('#hellox').onclick = () => { $('#hello').hidden = true; store.set('seen', 1); };
function hello() {
  if (store.get('seen', 0) || S.mode !== 'explore' || S.sel.length) return; const ios = !framed && !alone && /iPhone|iPad/.test(navigator.userAgent);
  $('#hellotext').textContent = (mobile ? 'Drag to turn the body, pinch to zoom, and tap any part to learn about it.' : 'Drag to turn the body, scroll to zoom, and press any part to learn about it.') + (ios ? ' To install: tap Share, then Add to Home Screen.' : ''); $('#hello').hidden = false;
}
if (!framed && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { $('#offline').textContent = 'Saved on this device. Strata also works with no internet.'; $('#offline').hidden = false; document.body.dataset.offline = '1'; navigator.storage?.persist?.(); }).catch(e => console.warn('Offline copy not saved', e));
}
start();
