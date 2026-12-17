// Pierro 1.0 — interface, presets, teclado, MIDI e gravação
'use strict';
{
const $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('pierro.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pierro.' + k, JSON.stringify(v)); } catch (e) { } }
};
let lang = LS.get('lang', (navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en');
const t = k => (TX[lang][k] ?? TX.pt[k] ?? k);
const inArtifact = typeof window.claude?.use === 'function';
const dlP = inArtifact ? window.claude.use('downloads').catch(() => null) : null;

// ---------- estado ----------
let P = { ...DEF };
const UIDEF = { kv: { id: 'kv', min: 0.1, max: 1, def: 0.8, ty: 'l', u: '%' } };
const UI = { kv: LS.get('kv', 0.8) };
let curName = '', modified = false, selEnv = 1, knobMode = LS.get('knobMode', 'v');
let ctx = null, node = null, an = null, starting = null;
let seqRun = false, loopSt = 0, loopHas = false, loopBars = 2, recOn = false, recChunks = [];
let userP = LS.get('user', []);
let midi = null, midiOutPort = null, midiMap = LS.get('midimap', {}), learn = 0, learnId = null;
const hist = []; let hi = -1;

const NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const nn = n => NOTE[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
const def = id => PDM[id] || UIDEF[id];
const get = id => UIDEF[id] ? UI[id] : P[id];
function norm(d, v) { return d.ty === 'g' ? Math.log(v / d.min) / Math.log(d.max / d.min) : (v - d.min) / (d.max - d.min); }
function denorm(d, n) { n = Math.min(1, Math.max(0, n)); let v = d.ty === 'g' ? d.min * Math.pow(d.max / d.min, n) : d.min + n * (d.max - d.min); if (d.ty === 'i') v = Math.round(v); return v; }

const CH = {
  poly: ['Poly', 'Mono'], prio: ['pLast', 'pLow', 'pHigh'], vca: ['Env 2', 'vGate'], subo: ['subo1', 'subo2'], noc: ['white', 'pink'],
  flt: ['mLad', 'mSvf', 'mDio', 'mSk', 'mFor'], ft: ['LP', 'HP', 'BP'], chm: ['I', 'II', 'I+II'], rvt: ['spring', 'plate', 'room'], arpm: ['up', 'dn', 'updn', 'rnd']
};
const WN = ['Saw', 'Pulse', 'Tri', 'Sine'], LWN = ['Tri', 'Saw ↑', 'Saw ↓', 'Square', 'S&H'], OCTL = ["32'", "16'", "8'", "4'", "2'"];
function fmt(id, v) {
  const d = def(id);
  if (CH[id]) return t(CH[id][v]);
  if (/^o\dw$/.test(id)) return WN[v];
  if (/^l\dw$/.test(id)) return LWN[v];
  if (/^o\do$/.test(id)) return OCTL[v + 2];
  if (d.ty === 'i' && d.max === 1 && d.min === 0 && !d.u) return v ? 'On' : 'Off';
  switch (d.u) {
    case 'hz': return v < 1000 ? v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0) + ' Hz' : (v / 1000).toFixed(2) + ' kHz';
    case 's': return v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(2) + ' s';
    case '%': return Math.round(v * 100) + '%';
    case 'ct': return (v > 0 ? '+' : '') + v.toFixed(1) + ' ct';
    case 'st': return (v > 0 ? '+' : '') + v + ' st';
    case 'db': return (v > 0 ? '+' : '') + v.toFixed(1) + ' dB';
    case 'x': return (Math.round(v * 10) / 10) + '×';
    case 'bpm': return v + ' BPM';
    case 'div': return DIVS[v];
    case 'sdiv': return SDIVS[v];
    case 'note': return (v > 0 ? '+' : '') + v + ' · ' + nn(48 + v);
    case 'bit': return v + ' bits';
    case 'ratio': return v.toFixed(1) + ':1';
    default: return String(Math.round(v * 100) / 100);
  }
}

// ---------- construção do painel ----------
function arc(a0, a1) {
  if (Math.abs(a1 - a0) < 0.5) return '';
  const p = a => [28 + 24 * Math.sin(a * Math.PI / 180), 28 - 24 * Math.cos(a * Math.PI / 180)];
  const [x0, y0] = p(Math.min(a0, a1)), [x1, y1] = p(Math.max(a0, a1));
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A24 24 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const TRACK = arc(-135, 135);
const K = (id, lab, cls = '') => `<div class="ctl ${cls}"><div class="kn" data-p="${id}" role="slider" tabindex="0" aria-label="${esc(lab)}"><svg viewBox="0 0 56 56" aria-hidden="true"><path class="tr" d="${TRACK}"/><path class="ar"/></svg><div class="cap"><i></i></div></div>${lab ? `<span class="lb">${esc(lab)}</span>` : ''}</div>`;
const SW = (id, labs, vals, cls = '') => `<div class="sw ${cls}" data-p="${id}" role="radiogroup">${labs.map((l, i) => `<button type="button" data-v="${vals ? vals[i] : i}" role="radio" title="${esc(typeof l === 'string' && !l.startsWith('<') ? l : '')}">${l}</button>`).join('')}</div>`;
const TG = (id, lab, cls = '') => `<button type="button" class="tg ${cls}" data-p="${id}" aria-pressed="false">${esc(lab)}</button>`;
const ICO = d => `<svg viewBox="0 0 22 12" aria-hidden="true"><path d="${d}"/></svg>`;
const WICO = ['M1 11L11 1V11L21 1', 'M1 11V1H8V11H15V1H21', 'M1 11L6 1L16 11L21 1', 'M1 6C3 -1 6 -1 8.5 6S14 13 16 6S19 1 21 3'].map(ICO);
const LICO = ['M1 11L6 1L16 11L21 1', 'M1 11L11 1V11L21 1', 'M1 1L11 11V1L21 11', 'M1 11V1H11V11H21V1', 'M1 8H5V3H9V10H13V5H17V9H21'].map(ICO);
const sec = (id, title, body, cls = '') => `<fieldset class="mod ${cls}" id="m-${id}"><legend>${esc(title)}</legend>${body}</fieldset>`;
const lab = k => esc(t(k));

function build() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  const osc = [1, 2, 3, 4].map(i => `<div class="strip" data-sec="${t('o' + i)}"><h3>${t('o' + i)}</h3>
    ${SW('o' + i + 'w', WICO, null, 'ico')}${SW('o' + i + 'o', OCTL, [-2, -1, 0, 1, 2], 'oct')}
    <div class="row">${K('o' + i + 's', t('semi'))}${K('o' + i + 'f', t('fine'))}${K('o' + i + 'p', t('pw'))}</div>
    ${i > 1 ? `<div class="row">${TG('o' + i + 'y', t('sync'))}${K('o' + i + 'm', t('fm'), 'sm')}</div>` : `<p class="hint">${lab('master')}</p>`}</div>`).join('');
  const mix = `<div class="grid2" data-sec="${t('mix')}">${[1, 2, 3, 4].map(i => K('o' + i + 'l', t('o' + i))).join('')}
    <div class="stk">${K('sub', t('sub'))}${SW('subo', [t('subo1'), t('subo2')])}</div>
    <div class="stk">${K('noi', t('noise'))}${SW('noc', [t('white'), t('pink')])}</div></div>
    <div class="row c" data-sec="${t('mix')}">${K('drv', t('drive'))}</div>`;
  const flt = `<div data-sec="${t('flt')}">${SW('flt', CH.flt.map(t), null, 'col')}${SW('ft', CH.ft, null)}
    <div class="row">${K('cut', t('cut'), 'lg')}${K('res', t('res'), 'lg')}</div>
    <div class="row">${K('fenv', t('fenv'))}${K('fkey', t('fkey'))}${K('fsat', t('fsat'))}${K('flfo', t('flfo'))}</div></div>`;
  const env = [1, 2, 3, 4].map(e => `<div class="erow${e === selEnv ? ' sel' : ''}" data-e="${e}" data-sec="${t('e' + e)}"><button type="button" class="ename" data-act="selenv" data-e="${e}">${lab('e' + e)}</button>
    ${K('e' + e + 'a', 'A', 'sm')}${K('e' + e + 'd', 'D', 'sm')}${K('e' + e + 's', 'S', 'sm')}${K('e' + e + 'r', 'R', 'sm')}${K('e' + e + 'v', t('vel'), 'sm')}${TG('e' + e + 'l', t('loopT'))}</div>`).join('');
  const amp = `<div data-sec="${t('amp')}"><div class="row"><div class="stk"><span class="cap2">${lab('vca')}</span>${SW('vca', [t('Env 2'), t('vGate')])}</div>${K('spread', t('spread'))}</div>
    <div class="row"><div class="stk"><span class="cap2">${lab('voices')}</span>${SW('poly', CH.poly)}</div>${K('uni', t('uni'))}${K('ud', t('ud'))}${K('us', t('us'))}</div>
    <div class="row"><div class="stk"><span class="cap2">${lab('prio')}</span>${SW('prio', CH.prio.map(t))}</div>${K('bend', t('bend'))}</div>
    <div class="row c">${K('vint', t('vint'), 'lg acc')}</div></div>`;
  const lfo = [1, 2, 3].map(l => `<div class="strip" data-sec="LFO ${l}"><h3>LFO ${l}</h3>${SW('l' + l + 'w', LICO, null, 'ico')}
    <div class="row">${K('l' + l + 'r', t('rate'))}${K('l' + l + 'v', t('div'))}</div>
    <div class="row">${K('l' + l + 'd', t('fade'))}<div class="stk">${TG('l' + l + 'y', t('bpmS'))}${TG('l' + l + 'k', t('retrig'))}</div></div></div>`).join('');
  const opts = (arr, id, l) => `<select data-p="${id}" aria-label="${esc(l)}">${arr.map((s, i) => `<option value="${i}">${esc(s)}</option>`).join('')}</select>`;
  const mod = `<div class="row" data-sec="${t('fixed')}"><span class="cap2">${lab('fixed')}</span>${K('vib', t('vib'))}${K('mwv', t('mwv'))}${K('pwm', t('pwm'))}</div>
    <div class="mtx" data-sec="${t('matrix')}"><div class="mh"><span>#</span><span>${lab('src')}</span><span>${lab('dst')}</span><span>${lab('amt')}</span></div>
    ${[1, 2, 3, 4, 5, 6, 7, 8].map(m => `<div class="mr"><span>${m}</span>${opts(t('srcs'), 'm' + m + 's', t('src') + ' ' + m)}${opts(t('dsts'), 'm' + m + 'd', t('dst') + ' ' + m)}${K('m' + m + 'a', '', 'xs')}</div>`).join('')}</div>`;
  const mon = `<div class="mon">${['scope', 'spec', 'envd', 'fcurve'].map(k => `<figure><canvas id="cv-${k}"></canvas><figcaption>${lab(k)}${k === 'envd' ? ` <b id="envn">${selEnv}</b>` : ''}</figcaption></figure>`).join('')}</div>`;
  const U = (id, name, body) => `<div class="fxu" data-sec="${esc(name)}"><div class="fxh">${TG(id, name, 'pw')}</div><div class="row">${body}</div></div>`;
  const fx = `<div class="fxs">
    ${U('ds', t('ds'), K('dsa', t('amount'), 'sm') + K('dst', t('tone'), 'sm') + K('dsm', t('mixK'), 'sm'))}
    ${U('bc', t('bc'), K('bcb', t('bits'), 'sm') + K('bcr', t('down'), 'sm') + K('bcm', t('mixK'), 'sm'))}
    ${U('ph', t('ph'), K('phr', t('rate'), 'sm') + K('phd', t('depth'), 'sm') + K('phf', t('fb'), 'sm') + K('phm', t('mixK'), 'sm'))}
    ${U('fl', t('fl'), K('flr', t('rate'), 'sm') + K('fld', t('depth'), 'sm') + K('flf', t('fb'), 'sm') + K('flm', t('mixK'), 'sm'))}
    ${U('ch', t('ch'), SW('chm', CH.chm) + K('chx', t('mixK'), 'sm'))}
    ${U('dl', t('dl'), K('dlt', t('time'), 'sm') + K('dld', t('div'), 'sm') + `<div class="stk">${TG('dly', t('bpmS'))}${TG('dlp', t('ping'))}</div>` + K('dlf', t('fb'), 'sm') + K('dlc', t('tone'), 'sm') + K('dlm', t('mixK'), 'sm'))}
    ${U('rv', t('rv'), SW('rvt', CH.rvt.map(t), null, 'col') + K('rvs', t('size'), 'sm') + K('rvd', t('damp'), 'sm') + K('rvm', t('mixK'), 'sm'))}
    ${U('eq', t('eq'), K('eql', t('low'), 'sm') + K('eqm', t('mid'), 'sm') + K('eqf', t('freq'), 'sm') + K('eqh', t('high'), 'sm'))}
    ${U('cp', t('cp'), K('cpt', t('thr'), 'sm') + K('cpr', t('ratio'), 'sm') + K('cpg', t('gain'), 'sm') + TG('lim', t('lim')))}</div>`;
  const arp = `<div class="row" data-sec="${t('arp')}">${TG('arp', t('arpOn'), 'pw')}${SW('arpm', CH.arpm.map(t), null, 'col')}${K('arpo', t('octs'))}${K('arpd', t('div'))}${K('arpg', t('gate'))}</div>
    <div class="row" data-sec="Clock">${K('bpm', 'BPM', 'lg')}${K('sw', t('swing'))}</div>`;
  const seq = `<div class="row" data-sec="${t('seq')}"><button type="button" class="tg pw big" data-act="seq" id="seqbtn">${lab('play')}</button>
    ${K('seql', t('steps'))}${K('seqd', t('div'))}${K('seqg', t('gate'))}${TG('seqk', t('transp'))}</div>
    <div class="steps">${Array.from({ length: 16 }, (_, i) => `<div class="st" data-sec="${t('note')} ${i + 1}" data-st="${i}">${TG('s' + i + 'o', String(i + 1), 'led')}${K('s' + i + 'n', '', 'xs')}${TG('s' + i + 'a', t('acc'), 'mini')}${TG('s' + i + 's', t('slide'), 'mini')}</div>`).join('')}</div>`;
  const loop = `<div data-sec="${t('loop')}"><div class="sw" id="bars" role="radiogroup" aria-label="${lab('bars')}">${[1, 2, 4, 8].map(b => `<button type="button" data-act="bars" data-v="${b}">${b}</button>`).join('')}</div><span class="cap2">${lab('bars')}</span>
    <div class="row lpb">${['rec', 'play', 'dub', 'stop', 'clear'].map(a => `<button type="button" class="tg" data-act="lp-${a}" id="lp-${a}">${lab(a)}</button>`).join('')}</div>
    <div class="prog"><i id="lpprog"></i></div></div>`;

  $('#panel').innerHTML = `<div class="rowm">${sec('osc', t('osc'), `<div class="strips">${osc}</div>`, 'g3')}${sec('mix', t('mix'), mix)}${sec('flt', t('flt'), flt)}</div>
   <div class="rowm">${sec('env', t('env'), env, 'g2')}${sec('amp', t('amp'), amp)}${sec('lfo', t('lfo'), `<div class="strips">${lfo}</div>`, 'g2')}</div>
   <div class="rowm">${sec('mod', t('mod'), mod, 'g2')}${sec('mon', t('mon'), mon, 'g2')}</div>
   <div class="rowm">${sec('fx', t('fx'), fx, 'g1')}</div>
   <div class="rowm">${sec('arp', t('arp'), arp)}${sec('seq', t('seq'), seq, 'g3')}${sec('loop', t('loop'), loop)}</div>`;

  $('#deck').innerHTML = `<div class="wheels"><div class="whl" id="wp" role="slider" tabindex="0" aria-label="Pitch bend"><i></i></div><span>${lab('pitch')}</span></div>
    <div class="wheels"><div class="whl" id="wm" role="slider" tabindex="0" aria-label="Mod"><i></i></div><span>${lab('modw')}</span></div>
    <div class="xyw"><div class="xy" id="xy" role="application" aria-label="${lab('xy')}"><i></i></div><span>${lab('xy')}</span></div>
    <div class="kbw"><div class="kbbar"><button type="button" class="tg" data-act="oct-">−</button><span id="octv"></span><button type="button" class="tg" data-act="oct+">+</button>${K('kv', t('kvel'), 'xs')}</div><div class="kb" id="kb"></div></div>`;
  buildKeys();

  $('#tb-actions').innerHTML = [['init', 'init'], ['rand', 'rand'], ['undo', 'undo'], ['redo', 'redo'], ['save', 'save'], ['exp', 'exp'], ['imp', 'imp'], ['link', 'link']].map(([a, k]) => `<button type="button" class="tb" data-act="${a}">${lab(k)}</button>`).join('');
  $('#tb-right').innerHTML = `<div class="sw lang" role="radiogroup" aria-label="Idioma / Language"><button type="button" data-act="lang" data-v="pt" class="${lang === 'pt' ? 'on' : ''}">PT</button><button type="button" data-act="lang" data-v="en" class="${lang === 'en' ? 'on' : ''}">EN</button></div>
    <button type="button" class="tb" data-act="midi">${lab('midi')}</button><button type="button" class="tb rec" data-act="recw" id="recbtn">${lab('recW')}</button>
    <button type="button" class="tb" data-act="panic">${lab('panic')}</button><button type="button" class="tb" data-act="help">${lab('help')}</button>
    <div class="meter" aria-hidden="true"><i id="mtL"></i><i id="mtR"></i></div>${K('vol', t('vol'), 'sm')}`;
  $('#pprev').setAttribute('aria-label', t('prev')); $('#pnext').setAttribute('aria-label', t('next'));
  buildPresetList();
  cacheCtl(); refreshAll(); sizeCanvases();
  $$('#bars button').forEach(b => b.classList.toggle('on', +b.dataset.v === loopBars));
  setSeqBtn(); setLoopBtns();
}

// ---------- controles ----------
let CTL = {};
function cacheCtl() { CTL = {}; for (const el of $$('[data-p]')) (CTL[el.dataset.p] ||= []).push(el); }
function paint(id) {
  const v = get(id), d = def(id); if (!d) return;
  for (const el of CTL[id] || []) {
    if (el.classList.contains('kn')) {
      const n = norm(d, v), a = -135 + 270 * n, bip = d.min < 0 && d.max > 0 && d.ty !== 'i';
      el.querySelector('.cap').style.transform = `rotate(${a}deg)`;
      el.querySelector('.ar').setAttribute('d', bip ? arc(0, a) : arc(-135, a));
      el.setAttribute('aria-valuenow', String(v)); el.setAttribute('aria-valuetext', fmt(id, v));
    } else if (el.classList.contains('sw')) {
      for (const b of el.children) { const on = +b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
    } else if (el.classList.contains('tg')) {
      el.classList.toggle('on', !!v); el.setAttribute('aria-pressed', !!v);
    } else if (el.tagName === 'SELECT') el.value = String(v);
  }
  deps(id);
}
function deps(id) {
  const dim = (pid, on) => (CTL[pid] || []).forEach(el => el.closest('.ctl')?.classList.toggle('dim', on));
  let m = /^l(\d)[yrv]$/.exec(id); if (m) { const y = P['l' + m[1] + 'y']; dim('l' + m[1] + 'r', !!y); dim('l' + m[1] + 'v', !y); }
  if (id === 'dly' || id === 'dlt' || id === 'dld') { dim('dlt', !!P.dly); dim('dld', !P.dly); }
  if (id === 'flt' || id === 'ft') (CTL.ft || []).forEach(el => el.classList.toggle('dim', P.flt === 4));
  if (id === 'uni' || id === 'ud' || id === 'us') { dim('ud', P.uni < 2); dim('us', P.uni < 2); }
  if (id === 'poly' || id === 'prio') (CTL.prio || []).forEach(el => el.classList.toggle('dim', P.poly !== 1));
  if (id === 'seql' || /^s\d+o$/.test(id)) $$('.st').forEach((s, i) => s.classList.toggle('off', i >= P.seql));
  if (/^e\d/.test(id) && +id[1] === selEnv) drawEnv();
  if (['cut', 'res', 'flt', 'ft'].includes(id)) drawFilter();
}
function refreshAll() { for (const id in CTL) paint(id); drawEnv(); drawFilter(); showName(); }
function setP(id, v, opts = {}) {
  const d = def(id); if (!d) return;
  if (d.ty === 'i') v = Math.round(v); v = Math.min(d.max, Math.max(d.min, v));
  if (UIDEF[id]) { UI[id] = v; LS.set(id, v); paint(id); lcd2(t('kvel') + ': ' + fmt(id, v)); return; }
  if (P[id] === v && !opts.force) return;
  P[id] = v; send({ t: 'p', k: id, v }); paint(id);
  if (!opts.quiet) { readout(id); if (!modified) { modified = true; showName(); } saveCur(); }
}
function readout(id) {
  const el = (CTL[id] || [])[0]; if (!el) return;
  const s = el.closest('[data-sec]')?.dataset.sec, l = el.getAttribute('aria-label') || el.closest('.ctl,.st')?.querySelector('.lb')?.textContent || '';
  lcd2(`${s ? s + ' · ' : ''}${l && l !== s ? l + ': ' : ''}${fmt(id, get(id))}`);
}
let curT = 0;
function saveCur() { clearTimeout(curT); curT = setTimeout(() => LS.set('cur', { n: curName, p: diff(P) }), 400); }
function diff(o) { const r = {}; for (const k in o) if (k !== 'vol' && DEF[k] !== o[k]) r[k] = o[k]; return r; }

// ---------- histórico ----------
function commit() { const s = JSON.stringify(P); if (hist[hi] === s) return; hist.splice(hi + 1); hist.push(s); if (hist.length > 120) hist.shift(); hi = hist.length - 1; }
function undo(dir) { const j = hi + dir; if (j < 0 || j >= hist.length) return; hi = j; const vol = P.vol; P = { ...JSON.parse(hist[hi]), vol }; send({ t: 'all', p: P }); refreshAll(); modified = true; showName(); saveCur(); lcd2(t(dir < 0 ? 'undo' : 'redo')); }

// ---------- presets ----------
function presetList() {
  const L = FACTORY.map((f, i) => ({ k: 'f' + i, n: f.n, c: f.c, p: f.p }));
  userP.forEach((u, i) => L.push({ k: 'u' + i, n: u.n, c: 'user', p: u.p }));
  return L;
}
function buildPresetList() {
  const L = presetList(), cats = ['pad', 'str', 'brs', 'key', 'bas', 'led', 'seq', 'fx', 'user'];
  $('#pre').innerHTML = `<option value="">—</option>` + cats.map(c => { const g = L.filter(x => x.c === c); return g.length ? `<optgroup label="${lab('cat_' + c)}">${g.map(x => `<option value="${x.k}">${esc(x.n)}</option>`).join('')}</optgroup>` : ''; }).join('');
  const cur = L.find(x => x.n === curName); $('#pre').value = cur ? cur.k : '';
}
function loadPatch(p, name, keepHist) {
  const vol = P.vol; P = { ...DEF, ...p, vol }; curName = name; modified = false;
  send({ t: 'all', p: P }); refreshAll(); if (!keepHist) commit();
  const cur = presetList().find(x => x.n === name); $('#pre').value = cur ? cur.k : '';
  saveCur();
}
function loadKey(k) { const x = presetList().find(x => x.k === k); if (x) { loadPatch(x.p, x.n); lcd2(lab('cat_' + x.c)); } }
function stepPreset(d) {
  const L = presetList(); let i = L.findIndex(x => x.k === $('#pre').value);
  i = (i + d + L.length) % L.length; if (i < 0) i = 0; loadKey(L[i].k);
}
function showName() { $('#lcd1').textContent = (curName || t('initName')) + (modified ? ' *' : ''); }
function randomize() {
  const r = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], lr = (a, b) => a * Math.pow(b / a, Math.random());
  const p = {};
  const n = pick([1, 2, 2, 3, 4]);
  for (let i = 1; i <= 4; i++) {
    p[`o${i}w`] = pick([0, 0, 1, 1, 2, 3]); p[`o${i}o`] = pick([-1, 0, 0, 0, 1]); p[`o${i}s`] = i === 1 ? 0 : pick([0, 0, 0, 7, 12, -12, 5, 3]);
    p[`o${i}f`] = r(-15, 15); p[`o${i}p`] = r(0.15, 0.85); p[`o${i}l`] = i <= n ? r(0.4, 0.8) : 0;
    if (i > 1) { p[`o${i}y`] = Math.random() < 0.15 ? 1 : 0; p[`o${i}m`] = Math.random() < 0.2 ? r(0, 0.5) : 0; }
  }
  Object.assign(p, {
    sub: Math.random() < 0.3 ? r(0.2, 0.6) : 0, noi: Math.random() < 0.2 ? r(0, 0.3) : 0, drv: r(0, 0.5),
    flt: pick([0, 0, 1, 1, 2, 3, 4]), ft: pick([0, 0, 0, 1, 2]), cut: lr(200, 9000), res: r(0, 0.8), fenv: r(-0.3, 0.7), fkey: r(0.2, 0.8), fsat: r(0, 0.7), flfo: Math.random() < 0.3 ? r(0, 0.4) : 0,
    vib: Math.random() < 0.3 ? r(0, 0.2) : 0, pwm: r(0, 0.5), vint: r(0.1, 0.6), spread: r(0.2, 0.8), uni: pick([1, 1, 1, 2, 4]), ud: r(5, 25)
  });
  for (let e = 1; e <= 4; e++) Object.assign(p, { [`e${e}a`]: lr(0.001, e === 2 ? 2 : 3), [`e${e}d`]: lr(0.05, 4), [`e${e}s`]: r(0, 1), [`e${e}r`]: lr(0.05, 4), [`e${e}v`]: r(0, 0.7) });
  for (let l = 1; l <= 3; l++) Object.assign(p, { [`l${l}w`]: pick([0, 1, 2, 3, 4]), [`l${l}r`]: lr(0.1, 8), [`l${l}d`]: Math.random() < 0.3 ? r(0, 2) : 0 });
  for (let m = 1; m <= 8; m++) Object.assign(p, m <= 2 && Math.random() < 0.6 ? { [`m${m}s`]: pick([1, 2, 3, 6, 7, 14]), [`m${m}d`]: pick([2, 3, 6, 7, 8, 10, 11]), [`m${m}a`]: r(-0.5, 0.5) } : { [`m${m}s`]: 0, [`m${m}d`]: 0, [`m${m}a`]: 0 });
  Object.assign(p, { ch: Math.random() < 0.5 ? 1 : 0, chm: pick([0, 1, 2]), dl: Math.random() < 0.4 ? 1 : 0, dld: pick([7, 8, 9]), rv: Math.random() < 0.6 ? 1 : 0, rvt: pick([0, 1, 2]), rvm: r(0.1, 0.35), ph: Math.random() < 0.15 ? 1 : 0, ds: Math.random() < 0.15 ? 1 : 0 });
  for (const k of ['bpm', 'sw', 'arp', 'arpm', 'arpo', 'arpd', 'arpg', 'seql', 'seqd', 'seqg', 'seqk', 'poly', 'prio', 'bend']) p[k] = P[k];
  for (let s = 0; s < 16; s++) for (const x of 'onas') p[`s${s}${x}`] = P[`s${s}${x}`];
  loadPatch(p, t('randName'));
}

// ---------- link compartilhável ----------
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function encodeP() { return 's1-' + PD.map(d => { const q = Math.round(norm(d, P[d.id]) * 3843); return B62[Math.floor(q / 62)] + B62[q % 62]; }).join(''); }
function decodeP(h) {
  if (!/^s1-[0-9A-Za-z]+$/.test(h)) return null; const s = h.slice(3), p = {};
  PD.forEach((d, i) => { if (s.length >= 2 * i + 2) { const q = B62.indexOf(s[2 * i]) * 62 + B62.indexOf(s[2 * i + 1]); p[d.id] = denorm(d, q / 3843); } });
  return p;
}

// ---------- áudio ----------
function send(m) { if (node) node.port.postMessage(m); }
async function ensureAudio() {
  if (ctx && ctx.state === 'running') return true;
  if (ctx) { await ctx.resume(); return true; }
  if (starting) return starting;
  starting = (async () => {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      await ctx.audioWorklet.addModule('synth-worklet.js');
      node = new AudioWorkletNode(ctx, 'pierro', { numberOfInputs: 0, outputChannelCount: [2] });
      an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.75;
      node.connect(an); an.connect(ctx.destination);
      node.port.onmessage = e => onWorklet(e.data);
      send({ t: 'all', p: P }); send({ t: 'loop', c: 'bars', v: loopBars }); send({ t: 'mo', v: !!midiOutPort });
      if (ctx.state !== 'running') await ctx.resume();
      $('#power').classList.add('on'); lcd2(curName || t('initName'));
      requestAnimationFrame(frame);
      return true;
    } catch (e) { console.error(e); lcd2(t('audioErr')); ctx = null; node = null; starting = null; return false; }
  })();
  return starting;
}
let meter = [0, 0], nv = 0, lpPos = 0;
function onWorklet(d) {
  if (d.t === 'm') { meter[0] = Math.max(meter[0] * 0.8, d.l); meter[1] = Math.max(meter[1] * 0.8, d.r); nv = d.nv; lpPos = d.lp; }
  else if (d.t === 'step') { $$('.st.cur').forEach(s => s.classList.remove('cur')); if (d.i >= 0) $(`.st[data-st="${d.i}"]`)?.classList.add('cur'); }
  else if (d.t === 'loop') { loopSt = d.st; loopHas = d.has; setLoopBtns(); }
  else if (d.t === 'rec') { if (d.l) recChunks.push([d.l, d.r]); if (d.end) finishRec(); }
  else if (d.t === 'n') midiSend(d.n, d.v);
}

// ---------- notas ----------
const held = new Map(), pend = new Set();
async function noteOn(n, v, src) {
  if (n < 0 || n > 127) return;
  if (!node) { pend.add(n); const ok = await ensureAudio(); if (!pend.has(n) || !ok) return; pend.delete(n); }
  if (ctx.state !== 'running') ctx.resume();
  held.set(n, (held.get(n) || 0) + 1); keyLight(n, true);
  send({ t: 'on', n, v }); if (src !== 'midi') midiSend(n, v);
}
function noteOff(n, src) {
  if (pend.has(n)) { pend.delete(n); return; }
  const c = (held.get(n) || 0) - 1; if (c > 0) { held.set(n, c); return; }
  held.delete(n); keyLight(n, false); send({ t: 'off', n }); if (src !== 'midi') midiSend(n, 0);
}
function panic() { send({ t: 'panic' }); held.clear(); $$('.key.on').forEach(k => k.classList.remove('on')); qk.clear(); ptrs.clear(); }

let kbBase = 36, qOct = LS.get('qoct', 0);
function buildKeys() {
  const kb = $('#kb'), isB = n => [1, 3, 6, 8, 10].includes(n % 12); let h = '', w = 0;
  const whites = []; for (let n = kbBase; n <= kbBase + 48; n++) if (!isB(n)) whites.push(n);
  const W = 100 / whites.length;
  for (let n = kbBase; n <= kbBase + 48; n++) {
    if (!isB(n)) { h += `<div class="key w" data-n="${n}" style="left:${w * W}%;width:${W}%"><span>${n % 12 === 0 ? nn(n) : ''}</span></div>`; w++; }
    else h += `<div class="key b" data-n="${n}" style="left:${w * W - W * 0.32}%;width:${W * 0.64}%"></div>`;
  }
  kb.innerHTML = h; $('#octv').textContent = `${t('octD')} ${nn(kbBase)}`;
  for (const n of held.keys()) keyLight(n, true);
}
function keyLight(n, on) { $(`.key[data-n="${n}"]`)?.classList.toggle('on', on); }
const ptrs = new Map();
function keyAt(x, y) { const el = document.elementFromPoint(x, y)?.closest('.key'); if (!el) return null; const r = el.getBoundingClientRect(); return { n: +el.dataset.n, v: Math.min(1, Math.max(0.25, 0.25 + 0.85 * (y - r.top) / r.height)) }; }

// ---------- teclado do computador ----------
const QM = { KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
  KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28 };
const qk = new Map();
function typing(e) { const t2 = e.target; return t2 && (t2.tagName === 'INPUT' || t2.tagName === 'TEXTAREA' || t2.tagName === 'SELECT' || t2.isContentEditable) || $('#dlg').open; }

// ---------- displays ----------
const CV = {};
function sizeCanvases() {
  for (const k of ['scope', 'spec', 'envd', 'fcurve']) {
    const c = $('#cv-' + k); if (!c) continue; CV[k] = c;
    const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    c.width = Math.max(10, Math.round(r.width * dpr)); c.height = Math.max(10, Math.round(r.height * dpr));
  }
  drawEnv(); drawFilter();
}
const ink = '#8fe3d0', grid = 'rgba(143,227,208,.13)';
function bg(c) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.strokeStyle = grid; g.lineWidth = 1; for (let i = 1; i < 4; i++) { const x = Math.round(c.width * i / 4) + 0.5, y = Math.round(c.height * i / 4) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); } return g; }
const tbuf = new Float32Array(2048), fbuf = new Float32Array(1024);
function drawScope() {
  const c = CV.scope; if (!c || !an) return; const g = bg(c); an.getFloatTimeDomainData(tbuf);
  let s = 0; for (let i = 1; i < 1024; i++) if (tbuf[i - 1] < 0 && tbuf[i] >= 0) { s = i; break; }
  g.strokeStyle = ink; g.lineWidth = 1.6 * (window.devicePixelRatio || 1); g.beginPath();
  for (let i = 0; i < 1024; i++) { const x = i / 1023 * c.width, y = (0.5 - tbuf[s + i] * 0.45) * c.height; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
}
function drawSpec() {
  const c = CV.spec; if (!c || !an) return; const g = bg(c); an.getFloatFrequencyData(fbuf);
  const ny = ctx.sampleRate / 2; g.fillStyle = 'rgba(143,227,208,.35)'; g.strokeStyle = ink; g.lineWidth = 1.2 * (window.devicePixelRatio || 1); g.beginPath(); g.moveTo(0, c.height);
  for (let x = 0; x <= c.width; x += 2) { const f = 20 * Math.pow(1000, x / c.width), b = Math.min(1023, Math.round(f / ny * 1024)), db = fbuf[b]; const y = c.height * Math.min(1, Math.max(0, (-db - 10) / 90)); g.lineTo(x, y); }
  g.lineTo(c.width, c.height); g.closePath(); g.fill(); g.stroke();
}
function drawEnv() {
  const c = CV.envd; if (!c) return; const g = bg(c), e = selEnv;
  const a = P[`e${e}a`], d = P[`e${e}d`], s = P[`e${e}s`], r = P[`e${e}r`];
  const hold = (a + d + r) * 0.3 + 0.05, T = a + d + hold + r, W = c.width, H = c.height, pad = H * 0.08;
  const pts = []; let x = 0; const steps = 240, dt = T / steps;
  const co = (tt, ratio) => tt / dt <= 1 ? 0 : Math.exp(-Math.log((1 + ratio) / ratio) / (tt / dt));
  const aC = co(a, 0.3), dC = co(d, 0.0001), rC = co(r, 0.0001); let st = 1;
  for (let i = 0; i <= steps; i++) {
    const tm = i * dt;
    if (st === 1) { x = 1.3 * (1 - aC) + x * aC; if (x >= 1) { x = 1; st = 2; } }
    else if (st === 2) { x = (s - 0.0001) * (1 - dC) + x * dC; if (x <= s) { x = s; st = 3; } }
    if (st === 3 && tm >= a + d + hold) st = 4;
    if (st === 4) x = -0.0001 * (1 - rC) + x * rC;
    if (st < 3 && tm >= a + d + hold) st = 4;
    pts.push(Math.max(0, x));
  }
  g.strokeStyle = ink; g.lineWidth = 1.8 * (window.devicePixelRatio || 1); g.beginPath();
  pts.forEach((v, i) => { const X = i / steps * W, Y = H - pad - v * (H - 2 * pad); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
  const en = $('#envn'); if (en) en.textContent = e;
}
function cx(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
function cdiv(a, b) { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]], csc = (a, k) => [a[0] * k, a[1] * k], cabs = a => Math.hypot(a[0], a[1]);
function filterMag(f) {
  const fc = P.cut, rs = P.res, m = P.flt, ft = P.ft, s = [0, f / fc], one = [1, 0];
  if (m === 0 || m === 2) {
    const P1 = cdiv(one, cadd(one, s)), n = m === 0 ? 4 : 3, k = rs * (m === 0 ? 4.25 : 8.6);
    let Pn = one; for (let i = 0; i < n; i++) Pn = cx(Pn, P1);
    const u = cdiv(one, cadd(one, csc(Pn, k))), H1 = cadd(one, csc(P1, -1));
    let H; if (ft === 0) H = Pn; else if (ft === 1) { H = one; for (let i = 0; i < n; i++) H = cx(H, H1); } else H = m === 0 ? csc(cx(cx(P1, P1), cx(H1, H1)), 4) : csc(cx(P1, H1), 2);
    return cabs(cx(u, H));
  }
  if (m === 4) {
    const pos = Math.min(1, Math.max(0, Math.log2(fc / 20) / 9.97)) * 4, i0 = Math.min(3, Math.floor(pos)), fr = pos - i0, R = 1 / (2 * (3 + rs * 20));
    let H = [0, 0];
    for (let k = 0; k < 3; k++) { const ff = VOWF[i0][k] * (1 - fr) + VOWF[i0 + 1][k] * fr, sk = [0, f / ff]; const D = cadd(cadd(cx(sk, sk), csc(sk, 2 * R)), one); H = cadd(H, csc(cdiv(sk, D), [2, 1.3, 0.8][k] * R * 4)); }
    return cabs(H);
  }
  const R = Math.max(0.02, 1 - rs * (m === 3 ? 1.06 : 1.02)), D = cadd(cadd(cx(s, s), csc(s, 2 * R)), one);
  return cabs(cdiv(ft === 0 ? one : ft === 1 ? cx(s, s) : s, D));
}
const VOWF = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]];
function drawFilter() {
  const c = CV.fcurve; if (!c) return; const g = bg(c), W = c.width, H = c.height;
  g.strokeStyle = ink; g.lineWidth = 1.8 * (window.devicePixelRatio || 1); g.beginPath();
  for (let x = 0; x <= W; x += 2) { const f = 20 * Math.pow(1000, x / W), db = 20 * Math.log10(filterMag(f) + 1e-6), y = H * (1 - (Math.max(-42, Math.min(24, db)) + 42) / 66); x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  const xc = Math.log(P.cut / 20) / Math.log(1000) * W; g.fillStyle = '#ff5a36'; g.fillRect(xc - 1, 0, 2, H);
}
function frame() {
  if (!document.hidden) {
    drawScope(); drawSpec();
    const db = v => Math.max(0, Math.min(1, (20 * Math.log10(v + 1e-6) + 48) / 48));
    $('#mtL').style.transform = `scaleY(${db(meter[0])})`; $('#mtR').style.transform = `scaleY(${db(meter[1])})`;
    meter[0] *= 0.92; meter[1] *= 0.92;
    $('#lpprog').style.width = (lpPos * 100).toFixed(1) + '%';
    const vn = $('#lcdv'); if (vn) vn.textContent = `${nv}/8 ${t('voicesN')}`;
  }
  requestAnimationFrame(frame);
}

// ---------- LCD ----------
let lcdT = 0;
function lcd2(s) { $('#lcd2').textContent = s; clearTimeout(lcdT); lcdT = setTimeout(() => { $('#lcd2').textContent = node ? (modified ? t('modified') : '') : t('audioOff'); }, 2600); }

// ---------- arquivos ----------
async function saveFile(name, data) {
  if (inArtifact) {
    const dl = await dlP; if (!dl) { lcd2(t('dlNo')); return false; }
    try { await dl.save({ filename: name, data }); lcd2(t('dlDone')); return true; } catch (e) { lcd2(t('dlFail')); return false; }
  }
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); return true;
}
function wav(chunks, sr) {
  let n = 0; for (const c of chunks) n += c[0].length;
  const buf = new ArrayBuffer(44 + n * 4), dv = new DataView(buf); let o = 0;
  const ws = s => { for (const ch of s) dv.setUint8(o++, ch.charCodeAt(0)); }, u32 = v => { dv.setUint32(o, v, true); o += 4; }, u16 = v => { dv.setUint16(o, v, true); o += 2; };
  ws('RIFF'); u32(36 + n * 4); ws('WAVE'); ws('fmt '); u32(16); u16(1); u16(2); u32(sr); u32(sr * 4); u16(4); u16(16); ws('data'); u32(n * 4);
  for (const [l, r] of chunks) for (let i = 0; i < l.length; i++) { dv.setInt16(o, Math.max(-1, Math.min(1, l[i])) * 32767, true); o += 2; dv.setInt16(o, Math.max(-1, Math.min(1, r[i])) * 32767, true); o += 2; }
  return new Uint8Array(buf);
}
const CRC = (() => { const tb = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; tb[i] = c >>> 0; } return tb; })();
function zip(name, data) {
  let c = 0xFFFFFFFF; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0;
  const nm = new TextEncoder().encode(name), L = 30 + nm.length, C = 46 + nm.length, out = new Uint8Array(L + data.length + C + 22), dv = new DataView(out.buffer);
  const hdr = (o, sig, central) => { dv.setUint32(o, sig, true); let p = o + 4; if (central) { dv.setUint16(p, 20, true); p += 2; } dv.setUint16(p, 20, true); dv.setUint16(p + 2, 0, true); dv.setUint16(p + 4, 0, true); dv.setUint16(p + 6, 0, true); dv.setUint16(p + 8, 0x21, true); dv.setUint32(p + 10, c, true); dv.setUint32(p + 14, data.length, true); dv.setUint32(p + 18, data.length, true); dv.setUint16(p + 22, nm.length, true); dv.setUint16(p + 24, 0, true); return p + 26; };
  let p = hdr(0, 0x04034b50, false); out.set(nm, p); out.set(data, L);
  const co = L + data.length; p = hdr(co, 0x02014b50, true); dv.setUint16(p, 0, true); dv.setUint16(p + 2, 0, true); dv.setUint16(p + 4, 0, true); dv.setUint32(p + 6, 0, true); dv.setUint32(p + 10, 0, true); out.set(nm, p + 14);
  const e = co + C; dv.setUint32(e, 0x06054b50, true); dv.setUint16(e + 8, 1, true); dv.setUint16(e + 10, 1, true); dv.setUint32(e + 12, C, true); dv.setUint32(e + 16, co, true);
  return out;
}
function stamp() { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; }
async function toggleRec() {
  if (!(await ensureAudio())) return;
  recOn = !recOn; if (recOn) recChunks = [];
  send({ t: 'rec', v: recOn });
  const b = $('#recbtn'); b.classList.toggle('on', recOn); b.textContent = t(recOn ? 'recStop' : 'recW');
}
function finishRec() {
  if (!recChunks.length) return;
  const bytes = wav(recChunks, ctx.sampleRate), url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })), sec2 = (bytes.length - 44) / 4 / ctx.sampleRate;
  const fn = `pierro-${stamp()}`;
  dialog(t('recT'), `<p>${lab('recTxt')} (${sec2.toFixed(1)} s)</p><audio controls src="${url}"></audio>
    <div class="dbtns"><button type="button" class="tb main" id="dlw">${lab(inArtifact ? 'dlZip' : 'dlWav')}</button><button type="button" class="tb" data-close>${lab('close')}</button></div>`);
  $('#dlw').onclick = () => inArtifact ? saveFile(fn + '.zip', zip(fn + '.wav', bytes)) : saveFile(fn + '.wav', new Blob([bytes], { type: 'audio/wav' }));
}

// ---------- diálogos ----------
function dialog(title, html) {
  const d = $('#dlg'); d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${html}</form>`;
  $$('[data-close]', d).forEach(b => b.onclick = () => d.close());
  d.querySelector('form').onsubmit = e => e.preventDefault();
  if (!d.open) d.showModal();
  return d;
}
function saveDlg() {
  const isUser = userP.findIndex(u => u.n === curName);
  dialog(t('saveT'), `<label>${lab('name')}<input id="pn" maxlength="40" value="${esc(curName || '')}"></label>
    <div class="dbtns"><button type="button" class="tb main" id="pok">${lab('save')}</button>${isUser >= 0 ? `<button type="button" class="tb" id="pdel">${lab('del')}</button>` : ''}<button type="button" class="tb" data-close>${lab('cancel')}</button></div>`);
  $('#pn').focus(); $('#pn').select();
  $('#pok').onclick = () => {
    const n = $('#pn').value.trim(); if (!n) return;
    const i = userP.findIndex(u => u.n === n), e = { n, p: diff(P) }; if (i >= 0) userP[i] = e; else userP.push(e);
    LS.set('user', userP); curName = n; modified = false; buildPresetList(); showName(); saveCur(); $('#dlg').close(); lcd2(t('saved'));
  };
  if ($('#pdel')) $('#pdel').onclick = () => { userP.splice(isUser, 1); LS.set('user', userP); buildPresetList(); $('#dlg').close(); };
}
async function exportDlg() {
  const txt = JSON.stringify({ app: 'Pierro', v: 1, name: curName || t('initName'), params: diff(P) }, null, 1);
  const fn = 'pierro-' + (curName || 'patch').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json';
  if (inArtifact ? await dlP : true) { if (await saveFile(fn, txt)) return; }
  dialog(t('expT'), `<p>${lab('expTxt')}</p><textarea id="ext" rows="8" readonly>${esc(txt)}</textarea><div class="dbtns"><button type="button" class="tb main" id="cpy">${lab('copy')}</button><button type="button" class="tb" data-close>${lab('close')}</button></div>`);
  $('#cpy').onclick = async () => { try { await navigator.clipboard.writeText(txt); lcd2('✓'); } catch (e) { $('#ext').select(); } };
}
function importDlg() {
  dialog(t('impT'), `<p>${lab('impTxt')}</p><input type="file" id="imf" accept=".json,application/json"><textarea id="imt" rows="5"></textarea>
    <div class="dbtns"><button type="button" class="tb main" id="imb">${lab('impBtn')}</button><button type="button" class="tb" data-close>${lab('cancel')}</button></div><p id="ime" class="err"></p>`);
  const take = txt => {
    try {
      const j = JSON.parse(txt), list = j.presets || [j];
      const ok = list.filter(x => x && x.params && typeof x.params === 'object');
      if (!ok.length) throw 0;
      const clean = o => { const r = {}; for (const k in o) if (PDM[k] && typeof o[k] === 'number' && isFinite(o[k])) r[k] = o[k]; return r; };
      ok.forEach(x => { const n = String(x.name || t('imported')).slice(0, 40); const i = userP.findIndex(u => u.n === n); const e = { n, p: clean(x.params) }; i >= 0 ? userP[i] = e : userP.push(e); });
      LS.set('user', userP); buildPresetList(); const last = ok[ok.length - 1]; loadPatch(clean(last.params), String(last.name || t('imported')).slice(0, 40)); $('#dlg').close();
    } catch (e) { $('#ime').textContent = t('impErr'); }
  };
  $('#imf').onchange = async e => { const f = e.target.files[0]; if (f) take(await f.text()); };
  $('#imb').onclick = () => take($('#imt').value);
}
async function shareLink() {
  const h = encodeP(); try { history.replaceState(null, '', '#' + h); } catch (e) { location.hash = h; }
  if (inArtifact) { lcd2(t('linkArt')); return; }
  try { await navigator.clipboard.writeText(location.href); lcd2(t('linkOk')); } catch (e) { lcd2(location.href.slice(0, 60) + '…'); }
}
function helpDlg() {
  dialog(t('helpT'), `<ul>${[1, 2, 3, 4, 5].map(i => `<li>${lab('help' + i)}</li>`).join('')}</ul>
    <p>${lab('knobMode')}</p><div class="sw" id="kmode">${[['v', 'vert'], ['c', 'circ']].map(([v, k]) => `<button type="button" data-v="${v}" class="${knobMode === v ? 'on' : ''}">${lab(k)}</button>`).join('')}</div>
    <div class="dbtns"><button type="button" class="tb main" data-close>${lab('close')}</button></div>`);
  $$('#kmode button').forEach(b => b.onclick = () => { knobMode = b.dataset.v; LS.set('knobMode', knobMode); $$('#kmode button').forEach(x => x.classList.toggle('on', x === b)); });
}

// ---------- MIDI ----------
function midiSend(n, v) { if (midiOutPort) try { midiOutPort.send(v > 0 ? [0x90, n, Math.max(1, Math.round(v * 127))] : [0x80, n, 0]); } catch (e) { } }
function onMidi(e) {
  const [s, a, b] = e.data, cmd = s & 0xf0;
  if (cmd === 0x90 && b > 0) noteOn(a, b / 127, 'midi');
  else if (cmd === 0x80 || (cmd === 0x90 && b === 0)) noteOff(a, 'midi');
  else if (cmd === 0xE0) { const v = ((b << 7 | a) - 8192) / 8192; send({ t: 'bend', v }); wheelPos('wp', v); }
  else if (cmd === 0xB0) {
    if (learn === 2 && learnId) { for (const k in midiMap) if (midiMap[k] === learnId) delete midiMap[k]; midiMap[a] = learnId; LS.set('midimap', midiMap); learnEnd(); lcd2(t('learnOk') + ': CC ' + a); return; }
    if (midiMap[a]) { const d = def(midiMap[a]); setP(midiMap[a], denorm(d, b / 127)); }
    else if (a === 1) { send({ t: 'mw', v: b / 127 }); wheelPos('wm', b / 127); }
  }
}
function learnEnd() { learn = 0; learnId = null; $$('.kn.learn').forEach(k => k.classList.remove('learn')); document.body.classList.remove('learning'); }
async function midiDlg() {
  const body = () => {
    if (!navigator.requestMIDIAccess) return `<p>${lab('midiNo')}</p>`;
    if (!midi) return `<p>${lab('learnTxt')}</p><div class="dbtns"><button type="button" class="tb main" id="mask">${lab('midiAsk')}</button></div>`;
    const ins = [...midi.inputs.values()].map(i => esc(i.name)).join(', ') || t('none');
    const outs = [...midi.outputs.values()];
    const maps = Object.entries(midiMap).map(([cc, id]) => `CC ${esc(cc)} → ${esc(id)}`).join(' · ') || t('none');
    return `<p><b>${lab('midiIn')}:</b> ${ins}</p><label>${lab('midiOut')}<select id="mout"><option value="">${lab('none')}</option>${outs.map(o => `<option value="${esc(o.id)}" ${midiOutPort && midiOutPort.id === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
      <p>${lab('learnTxt')}</p><p><b>${lab('maps')}:</b> ${maps}</p><div class="dbtns"><button type="button" class="tb main" id="mlearn">${lab('learn')}</button><button type="button" class="tb" id="mclr">${lab('clearMap')}</button></div>`;
  };
  const render = () => {
    dialog(t('midiT'), body() + `<div class="dbtns"><button type="button" class="tb" data-close>${lab('close')}</button></div>`);
    if ($('#mask')) $('#mask').onclick = async () => { try { midi = await navigator.requestMIDIAccess(); hookMidi(); } catch (e) { midi = null; $('#dlg').querySelector('p').textContent = t('midiNo'); return; } render(); };
    if ($('#mout')) $('#mout').onchange = e => { midiOutPort = e.target.value ? midi.outputs.get(e.target.value) : null; send({ t: 'mo', v: !!midiOutPort }); };
    if ($('#mlearn')) $('#mlearn').onclick = () => { learn = 1; document.body.classList.add('learning'); $('#dlg').close(); lcd2(t('learnOn')); };
    if ($('#mclr')) $('#mclr').onclick = () => { midiMap = {}; LS.set('midimap', midiMap); render(); };
  };
  render();
}
function hookMidi() { const h = () => { for (const i of midi.inputs.values()) i.onmidimessage = onMidi; }; h(); midi.onstatechange = h; }

// ---------- rodas e pad ----------
function wheelPos(id, v) { const i = $('#' + id + ' i'); if (i) i.style.top = (id === 'wp' ? 50 - v * 42 : 92 - v * 84) + '%'; }

// ---------- eventos ----------
function act(a, el) {
  switch (a) {
    case 'init': loadPatch({}, t('initName')); break;
    case 'rand': randomize(); break;
    case 'undo': undo(-1); break;
    case 'redo': undo(1); break;
    case 'save': saveDlg(); break;
    case 'exp': exportDlg(); break;
    case 'imp': importDlg(); break;
    case 'link': shareLink(); break;
    case 'midi': midiDlg(); break;
    case 'recw': toggleRec(); break;
    case 'panic': panic(); break;
    case 'help': helpDlg(); break;
    case 'lang': lang = el.dataset.v; LS.set('lang', lang); build(); break;
    case 'selenv': selEnv = +el.dataset.e; $$('.erow').forEach(r => r.classList.toggle('sel', +r.dataset.e === selEnv)); drawEnv(); break;
    case 'oct-': case 'oct+': kbBase = Math.min(72, Math.max(12, kbBase + (a === 'oct+' ? 12 : -12))); buildKeys(); break;
    case 'seq': ensureAudio().then(ok => { if (!ok) return; seqRun = !seqRun; send({ t: 'seq', v: seqRun }); setSeqBtn(); }); break;
    case 'bars': loopBars = +el.dataset.v; send({ t: 'loop', c: 'bars', v: loopBars }); $$('#bars button').forEach(b => b.classList.toggle('on', b === el)); break;
    default: if (a.startsWith('lp-')) ensureAudio().then(ok => ok && send({ t: 'loop', c: a.slice(3) }));
  }
}
function setSeqBtn() { const b = $('#seqbtn'); if (!b) return; b.classList.toggle('on', seqRun); b.textContent = t(seqRun ? 'stop' : 'play'); }
function setLoopBtns() {
  const on = { rec: loopSt === 1, play: loopSt >= 2, dub: loopSt === 3 };
  for (const k of ['rec', 'play', 'dub']) $('#lp-' + k)?.classList.toggle('on', on[k]);
  $('#lp-play')?.toggleAttribute('disabled', !loopHas && loopSt === 0);
  $('#lp-dub')?.toggleAttribute('disabled', loopSt < 2);
}

function bind() {
  const root = document;
  let drag = null;
  root.addEventListener('pointerdown', e => {
    if (!node && !e.target.closest('dialog')) ensureAudio();
    const kn = e.target.closest('.kn');
    if (kn) {
      e.preventDefault(); kn.focus();
      const id = kn.dataset.p;
      if (learn === 1) { learnId = id; learn = 2; kn.classList.add('learn'); lcd2(t('learnWait')); return; }
      const r = kn.getBoundingClientRect();
      drag = { id, el: kn, y: e.clientY, n: norm(def(id), get(id)), cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
      kn.setPointerCapture(e.pointerId); kn.classList.add('drag'); readout(id); return;
    }
    const key = e.target.closest('#kb');
    if (key) { e.preventDefault(); key.setPointerCapture(e.pointerId); const k = keyAt(e.clientX, e.clientY); if (k) { ptrs.set(e.pointerId, k.n); noteOn(k.n, k.v); } return; }
    const wh = e.target.closest('.whl,.xy');
    if (wh) { e.preventDefault(); wh.setPointerCapture(e.pointerId); padMove(wh, e); }
  });
  root.addEventListener('pointermove', e => {
    if (drag) {
      const d = def(drag.id);
      if (knobMode === 'c') { let a = Math.atan2(e.clientX - drag.cx, drag.cy - e.clientY) * 180 / Math.PI; a = Math.max(-135, Math.min(135, a)); drag.n = (a + 135) / 270; }
      else { drag.n += (drag.y - e.clientY) / (e.shiftKey ? 1600 : 180); drag.y = e.clientY; drag.n = Math.max(0, Math.min(1, drag.n)); }
      setP(drag.id, denorm(d, drag.n)); return;
    }
    if (ptrs.has(e.pointerId)) { const k = keyAt(e.clientX, e.clientY), cur = ptrs.get(e.pointerId); if (k && k.n !== cur) { noteOff(cur); ptrs.set(e.pointerId, k.n); noteOn(k.n, k.v); } return; }
    const wh = e.target.closest('.whl,.xy'); if (wh && wh.hasPointerCapture(e.pointerId)) padMove(wh, e);
  });
  const up = e => {
    if (drag) { drag.el.classList.remove('drag'); drag = null; commit(); }
    if (ptrs.has(e.pointerId)) { noteOff(ptrs.get(e.pointerId)); ptrs.delete(e.pointerId); }
    const wp = $('#wp'); if (wp && wp.hasPointerCapture?.(e.pointerId)) { send({ t: 'bend', v: 0 }); wheelPos('wp', 0); }
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('dblclick', e => { const kn = e.target.closest('.kn'); if (kn) { const id = kn.dataset.p; setP(id, def(id).def); commit(); } });
  let wT = 0;
  root.addEventListener('wheel', e => {
    const kn = e.target.closest('.kn'); if (!kn) return; e.preventDefault();
    const id = kn.dataset.p, d = def(id), step = d.ty === 'i' ? 1 / (d.max - d.min) : (e.shiftKey ? 0.002 : 0.02);
    setP(id, denorm(d, norm(d, get(id)) + (e.deltaY < 0 ? step : -step) * (d.ty === 'i' ? 1.0001 : 1))); clearTimeout(wT); wT = setTimeout(commit, 500);
  }, { passive: false });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act) { act(b.dataset.act, b); return; }
    const sw = b.closest('.sw[data-p]'); if (sw) { setP(sw.dataset.p, +b.dataset.v); commit(); return; }
    if (b.classList.contains('tg') && b.dataset.p) { setP(b.dataset.p, get(b.dataset.p) ? 0 : 1); commit(); }
  });
  root.addEventListener('change', e => { const s = e.target.closest('select[data-p]'); if (s) { setP(s.dataset.p, +s.value); commit(); } });
  root.addEventListener('focusin', e => { const kn = e.target.closest('.kn'); if (kn) readout(kn.dataset.p); });
  root.addEventListener('pointerover', e => { const kn = e.target.closest('.kn'); if (kn && !drag) readout(kn.dataset.p); });
  let kT = 0;
  root.addEventListener('keydown', e => {
    const kn = e.target.closest?.('.kn');
    if (kn && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) {
      e.preventDefault(); const id = kn.dataset.p, d = def(id), n = norm(d, get(id)), st = d.ty === 'i' ? 1 / (d.max - d.min) * 1.0001 : e.shiftKey ? 0.002 : 0.01;
      const nv2 = { ArrowUp: n + st, ArrowRight: n + st, ArrowDown: n - st, ArrowLeft: n - st, PageUp: n + 0.1, PageDown: n - 0.1, Home: 0, End: 1 }[e.key];
      setP(id, denorm(d, nv2)); clearTimeout(kT); kT = setTimeout(commit, 500); return;
    }
    if (typing(e)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); undo(e.shiftKey ? 1 : -1); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (learn) { learnEnd(); lcd2(''); } panic(); return; }
    if (e.code === 'Minus' || e.code === 'Equal') { qOct = Math.max(-3, Math.min(3, qOct + (e.code === 'Equal' ? 1 : -1))); LS.set('qoct', qOct); lcd2(`QWERTY: ${nn(48 + qOct * 12)}`); return; }
    if (e.repeat || !(e.code in QM)) return;
    e.preventDefault(); const n = 48 + qOct * 12 + QM[e.code]; qk.set(e.code, n); noteOn(n, UI.kv);
  });
  root.addEventListener('keyup', e => { if (qk.has(e.code)) { noteOff(qk.get(e.code)); qk.delete(e.code); } });
  window.addEventListener('blur', () => { for (const n of qk.values()) noteOff(n); qk.clear(); });
  $('#pre').addEventListener('change', e => { if (e.target.value) loadKey(e.target.value); });
  $('#pprev').onclick = () => stepPreset(-1); $('#pnext').onclick = () => stepPreset(1);
  $('#power').onclick = () => ensureAudio();
  const ro = new ResizeObserver(() => sizeCanvases()); ro.observe($('#panel'));
}
function padMove(el, e) {
  const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
  if (el.id === 'wp') { const v = y * 2 - 1; send({ t: 'bend', v }); wheelPos('wp', v); }
  else if (el.id === 'wm') { send({ t: 'mw', v: y }); wheelPos('wm', y); }
  else { send({ t: 'xy', x, y }); const i = el.querySelector('i'); i.style.left = x * 100 + '%'; i.style.top = (1 - y) * 100 + '%'; }
}

// ---------- início ----------
function start(hot) {
  const fromHash = decodeP(location.hash.slice(1));
  const cur = LS.get('cur', null);
  if (hot && hot.P) { P = { ...DEF, ...hot.P }; curName = hot.n || ''; }
  else if (fromHash) { P = { ...DEF, ...fromHash }; curName = t('shared'); }
  else if (cur && cur.p) { P = { ...DEF, ...cur.p }; curName = cur.n || ''; }
  else { P = { ...DEF, ...FACTORY[0].p }; curName = FACTORY[0].n; }
  P.vol = LS.get('vol', DEF.vol);
  build(); bind(); commit(); wheelPos('wp', 0); wheelPos('wm', 0);
  $('#lcd2').textContent = t('audioOff');
  window.claude?.hot?.snapshot?.(() => ({ P, n: curName }));
  try { if (!inArtifact && window.self === window.top && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js'); } catch (e) { }
  setInterval(() => LS.set('vol', P.vol), 3000);
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
}
