// Pierro 1.0 — parâmetros e presets de fábrica
'use strict';
// [id, min, max, padrão, tipo, unidade]  tipo: l linear, g logarítmico, i inteiro/escolha
// A ordem é usada nos links compartilhados: só acrescente no fim.
const PD = [];
function pd(id, min, max, def, ty = 'l', u = '') { PD.push({ id, min, max, def, ty, u }); }
pd('poly', 0, 1, 0, 'i'); pd('uni', 1, 8, 1, 'i', 'x'); pd('ud', 0, 50, 12, 'l', 'ct'); pd('us', 0, 1, 0.6, 'l', '%');
pd('prio', 0, 2, 0, 'i'); pd('bend', 0, 12, 2, 'i', 'st'); pd('vint', 0, 1, 0.3, 'l', '%'); pd('spread', 0, 1, 0.3, 'l', '%');
pd('vca', 0, 1, 0, 'i'); pd('vol', 0, 1, 0.7, 'l', '%');
for (let i = 1; i <= 4; i++) {
  pd(`o${i}w`, 0, 3, 0, 'i'); pd(`o${i}o`, -2, 2, 0, 'i'); pd(`o${i}s`, -12, 12, 0, 'i', 'st'); pd(`o${i}f`, -50, 50, 0, 'l', 'ct');
  pd(`o${i}p`, 0.05, 0.95, 0.5, 'l', '%'); pd(`o${i}l`, 0, 1, i === 1 ? 0.8 : 0, 'l', '%');
  if (i > 1) { pd(`o${i}y`, 0, 1, 0, 'i'); pd(`o${i}m`, 0, 1, 0, 'l', '%'); }
}
pd('sub', 0, 1, 0, 'l', '%'); pd('subo', 0, 1, 0, 'i'); pd('noi', 0, 1, 0, 'l', '%'); pd('noc', 0, 1, 0, 'i'); pd('drv', 0, 1, 0, 'l', '%');
pd('flt', 0, 4, 0, 'i'); pd('ft', 0, 2, 0, 'i'); pd('cut', 20, 20000, 12000, 'g', 'hz'); pd('res', 0, 1, 0, 'l', '%');
pd('fenv', -1, 1, 0, 'l', '%'); pd('fkey', 0, 1, 0.5, 'l', '%'); pd('fsat', 0, 1, 0.2, 'l', '%'); pd('flfo', 0, 1, 0, 'l', '%');
const ED = [[0.005, 0.5, 0.3, 0.4], [0.005, 0.3, 1, 0.25], [0.3, 1, 0.5, 0.5], [0.01, 0.6, 0, 0.3]];
for (let e = 1; e <= 4; e++) {
  const d = ED[e - 1];
  pd(`e${e}a`, 0.001, 10, d[0], 'g', 's'); pd(`e${e}d`, 0.001, 10, d[1], 'g', 's'); pd(`e${e}s`, 0, 1, d[2], 'l', '%');
  pd(`e${e}r`, 0.001, 15, d[3], 'g', 's'); pd(`e${e}v`, 0, 1, 0.3, 'l', '%'); pd(`e${e}l`, 0, 1, 0, 'i');
}
const LR = [5, 0.4, 1];
for (let l = 1; l <= 3; l++) {
  pd(`l${l}w`, 0, 4, 0, 'i'); pd(`l${l}r`, 0.02, 30, LR[l - 1], 'g', 'hz'); pd(`l${l}y`, 0, 1, 0, 'i'); pd(`l${l}v`, 0, 12, 4, 'i', 'div');
  pd(`l${l}d`, 0, 5, 0, 'l', 's'); pd(`l${l}k`, 0, 1, 0, 'i');
}
pd('vib', 0, 1, 0, 'l', '%'); pd('mwv', 0, 1, 0.3, 'l', '%'); pd('pwm', 0, 1, 0, 'l', '%');
for (let m = 1; m <= 8; m++) { pd(`m${m}s`, 0, 14, 0, 'i'); pd(`m${m}d`, 0, 23, 0, 'i'); pd(`m${m}a`, -1, 1, 0, 'l', '%'); }
pd('ds', 0, 1, 0, 'i'); pd('dsa', 0, 1, 0.4, 'l', '%'); pd('dst', 0, 1, 0.6, 'l', '%'); pd('dsm', 0, 1, 1, 'l', '%');
pd('bc', 0, 1, 0, 'i'); pd('bcb', 1, 16, 8, 'i', 'bit'); pd('bcr', 1, 32, 1, 'g', 'x'); pd('bcm', 0, 1, 1, 'l', '%');
pd('ph', 0, 1, 0, 'i'); pd('phr', 0.02, 10, 0.5, 'g', 'hz'); pd('phd', 0, 1, 0.7, 'l', '%'); pd('phf', 0, 0.9, 0.3, 'l', '%'); pd('phm', 0, 1, 0.5, 'l', '%');
pd('fl', 0, 1, 0, 'i'); pd('flr', 0.02, 10, 0.25, 'g', 'hz'); pd('fld', 0, 1, 0.6, 'l', '%'); pd('flf', -0.95, 0.95, 0.5, 'l', '%'); pd('flm', 0, 1, 0.5, 'l', '%');
pd('ch', 0, 1, 0, 'i'); pd('chm', 0, 2, 0, 'i'); pd('chx', 0, 1, 0.5, 'l', '%');
pd('dl', 0, 1, 0, 'i'); pd('dlt', 0.01, 2, 0.375, 'g', 's'); pd('dly', 0, 1, 1, 'i'); pd('dld', 0, 12, 8, 'i', 'div');
pd('dlf', 0, 1, 0.35, 'l', '%'); pd('dlc', 0, 1, 0.5, 'l', '%'); pd('dlm', 0, 1, 0.25, 'l', '%'); pd('dlp', 0, 1, 0, 'i');
pd('rv', 0, 1, 0, 'i'); pd('rvt', 0, 2, 1, 'i'); pd('rvs', 0, 1, 0.5, 'l', '%'); pd('rvd', 0, 1, 0.5, 'l', '%'); pd('rvm', 0, 1, 0.25, 'l', '%');
pd('eq', 0, 1, 0, 'i'); pd('eql', -12, 12, 0, 'l', 'db'); pd('eqm', -12, 12, 0, 'l', 'db'); pd('eqf', 200, 5000, 1000, 'g', 'hz'); pd('eqh', -12, 12, 0, 'l', 'db');
pd('cp', 0, 1, 0, 'i'); pd('cpt', -40, 0, -18, 'l', 'db'); pd('cpr', 1, 20, 4, 'g', 'ratio'); pd('cpg', 0, 18, 4, 'l', 'db'); pd('lim', 0, 1, 1, 'i');
pd('bpm', 40, 240, 120, 'i', 'bpm'); pd('sw', 0, 0.5, 0, 'l', '%');
pd('arp', 0, 1, 0, 'i'); pd('arpm', 0, 3, 0, 'i'); pd('arpo', 1, 4, 1, 'i', 'oct'); pd('arpd', 0, 5, 3, 'i', 'sdiv'); pd('arpg', 0.05, 1, 0.5, 'l', '%');
pd('seql', 1, 16, 16, 'i', 'n'); pd('seqd', 0, 5, 3, 'i', 'sdiv'); pd('seqg', 0.05, 1, 0.5, 'l', '%'); pd('seqk', 0, 1, 1, 'i');
for (let s = 0; s < 16; s++) { pd(`s${s}o`, 0, 1, 1, 'i'); pd(`s${s}n`, -12, 24, 0, 'i', 'note'); pd(`s${s}a`, 0, 1, 0, 'i'); pd(`s${s}s`, 0, 1, 0, 'i'); }

const PDM = Object.fromEntries(PD.map(d => [d.id, d]));
const DEF = Object.fromEntries(PD.map(d => [d.id, d.def]));
const DIVS = ['4/1', '2/1', '1/1', '1/2', '1/4', '1/4·', '1/4T', '1/8', '1/8·', '1/8T', '1/16', '1/16T', '1/32'];
const SDIVS = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'];

// Presets de fábrica: só o que difere do patch inicial.
const SEQ = (notes, acc = [], sl = [], off = []) => {
  const o = {};
  notes.forEach((n, i) => { o[`s${i}n`] = n; o[`s${i}a`] = acc.includes(i) ? 1 : 0; o[`s${i}s`] = sl.includes(i) ? 1 : 0; o[`s${i}o`] = off.includes(i) ? 0 : 1; });
  return o;
};
const FACTORY = [
  { c: 'pad', n: 'Névoa 1984', p: { o1l: .7, o2l: .7, o2f: 9, o3w: 1, o3o: -1, o3l: .4, o3p: .35, pwm: .35, l2r: .3, cut: 1900, res: .2, fenv: .25, fkey: .4, e1a: 1.4, e1d: 2.5, e1s: .55, e1r: 2.5, e2a: .9, e2d: 1.5, e2s: .9, e2r: 2.6, ch: 1, chm: 1, chx: .6, rv: 1, rvt: 1, rvs: .7, rvm: .3, vint: .45, spread: .6 } },
  { c: 'pad', n: 'Vidro quente', p: { o1w: 1, o1p: .3, o2w: 2, o2o: 1, o2l: .5, o1l: .6, pwm: .5, l2r: .22, flt: 1, cut: 2600, res: .35, fenv: .15, e1a: 2, e1d: 3, e1s: .6, e1r: 3, e2a: 1.6, e2s: 1, e2r: 3.5, ch: 1, chm: 0, chx: .55, dl: 1, dld: 7, dlf: .45, dlm: .2, rv: 1, rvt: 1, rvs: .8, rvm: .35, vint: .35 } },
  { c: 'pad', n: 'Aurora unison', p: { poly: 1, uni: 6, ud: 18, us: .9, o2l: .6, o2s: 7, cut: 3200, res: .15, fenv: .2, e1a: 1, e1d: 2, e1s: .7, e2a: 1.2, e2d: 2, e2s: .9, e2r: 2.5, rv: 1, rvt: 2, rvs: .7, rvm: .3, vint: .3 } },
  { c: 'pad', n: 'Respiro lento', p: { o1l: .7, o2l: .7, o2f: -7, cut: 700, res: .45, flfo: .35, l1r: .12, l1w: 0, fenv: .3, e1a: 3, e1d: 4, e1s: .5, e1r: 4, e2a: 2.5, e2s: 1, e2r: 4, noi: .08, noc: 1, ch: 1, chm: 1, chx: .5, rv: 1, rvt: 1, rvs: .9, rvm: .4, vint: .5 } },
  { c: 'pad', n: 'Coro de vogais', p: { o1l: .7, o2l: .6, o2f: 6, flt: 4, cut: 300, res: .5, fenv: .35, e1a: 2.5, e1d: 3, e1s: .3, e1r: 3, e2a: 1, e2s: .95, e2r: 2.5, vib: .12, l1d: 1.5, ch: 1, chm: 1, chx: .5, rv: 1, rvt: 2, rvs: .8, rvm: .35, m1s: 3, m1d: 7, m1a: .25, l3r: .2 } },
  { c: 'pad', n: 'Poeira cósmica', p: { o1w: 1, o1p: .15, o2w: 0, o2l: .5, o2o: 1, o2f: 12, sub: .3, cut: 1400, res: .6, flfo: .2, l1w: 4, l1y: 1, l1v: 10, fenv: .2, e1a: .8, e1d: 2, e1s: .5, e2a: 1.5, e2s: 1, e2r: 4, dl: 1, dld: 8, dlf: .6, dlm: .3, dlp: 1, rv: 1, rvt: 1, rvs: 1, rvm: .45, bpm: 96 } },
  { c: 'str', n: 'Cordas de fita', p: { o1l: .7, o2l: .7, o2f: 11, o3l: .5, o3f: -9, flt: 1, cut: 2400, res: .1, fkey: .7, fenv: .15, e1a: .6, e1d: 1, e1s: .7, e2a: .5, e2d: 1, e2s: .9, e2r: 1.2, vib: .08, l1r: 5.5, l1d: .8, ch: 1, chm: 1, chx: .7, rv: 1, rvt: 2, rvs: .6, rvm: .25, vint: .4, spread: .7 } },
  { c: 'str', n: 'Seção de cordas', p: { o1l: .6, o2l: .6, o2f: 8, o3l: .6, o3f: -6, o3o: 1, o3s: 0, cut: 3600, res: .05, fkey: .8, fenv: .1, e1a: .35, e1d: .8, e1s: .8, e2a: .4, e2s: 1, e2r: .9, vib: .1, l1r: 5, l1d: .6, ph: 1, phr: .15, phd: .5, phm: .35, ch: 1, chm: 0, chx: .5, rv: 1, rvt: 2, rvs: .7, rvm: .3 } },
  { c: 'str', n: 'Cordas sintéticas', p: { o1w: 1, o1p: .4, o2w: 1, o2l: .7, o2f: 10, o2p: .6, o1l: .7, pwm: .3, l2r: .8, cut: 2800, res: .15, fenv: .2, e1a: .3, e1d: .8, e1s: .6, e2a: .3, e2s: 1, e2r: 1, ch: 1, chm: 2, chx: .45, rv: 1, rvt: 1, rvs: .6, rvm: .25 } },
  { c: 'brs', n: 'Metais 80', p: { o1l: .7, o2l: .7, o2f: 7, cut: 600, res: .15, fenv: .55, fkey: .5, e1a: .06, e1d: .5, e1s: .45, e1r: .3, e1v: .6, e2a: .03, e2d: .4, e2s: .85, e2r: .3, ch: 1, chm: 0, chx: .4, rv: 1, rvt: 2, rvs: .4, rvm: .18, vint: .35 } },
  { c: 'brs', n: 'Fanfarra', p: { o1l: .6, o2l: .6, o2o: 1, o2f: -5, o3l: .5, o3f: 6, cut: 800, res: .2, fenv: .6, e1a: .09, e1d: .7, e1s: .4, e2a: .05, e2s: .9, e2r: .35, vib: .06, l1d: .5, rv: 1, rvt: 2, rvs: .5, rvm: .2 } },
  { c: 'brs', n: 'Metal sincronizado', p: { o1l: 0, o2l: .8, o2y: 1, o2o: 1, o2s: 5, cut: 4000, res: .1, fenv: .2, e1a: .02, e1d: .6, e1s: .4, m1s: 6, m1d: 3, m1a: .35, e3a: .001, e3d: .5, e3s: 0, e2a: .02, e2s: .8, e2r: .25, ds: 1, dsa: .2, dsm: .5, rv: 1, rvt: 2, rvm: .15 } },
  { c: 'brs', n: 'Stab de metal', p: { o1l: .7, o2l: .7, o2f: 12, o3w: 1, o3l: .5, cut: 500, res: .3, fenv: .7, e1a: .005, e1d: .35, e1s: .15, e1r: .2, e2a: .005, e2d: .4, e2s: 0, e2r: .3, ch: 1, chm: 1, chx: .45, rv: 1, rvt: 1, rvs: .5, rvm: .25 } },
  { c: 'key', n: 'Piano elétrico FM', p: { o1w: 3, o1l: 0, o2w: 3, o2l: .8, o2m: .25, m1s: 6, m1d: 11, m1a: .5, e3a: .001, e3d: .9, e3s: 0, e3r: .4, e3v: .8, flt: 1, cut: 9000, e2a: .002, e2d: 2.2, e2s: 0, e2r: .5, e2v: .6, ch: 1, chm: 0, chx: .4, ph: 1, phr: .6, phd: .4, phm: .3, rv: 1, rvt: 2, rvm: .2 } },
  { c: 'key', n: 'Órgão de gate', p: { vca: 1, o1w: 3, o1l: .6, o2w: 3, o2o: 1, o2l: .45, o3w: 3, o3o: 2, o3l: .3, o4w: 2, o4o: -1, o4l: .4, flt: 1, cut: 8000, vib: .08, l1r: 6.5, ch: 1, chm: 2, chx: .5, ds: 1, dsa: .12, dsm: .4, rv: 1, rvt: 0, rvm: .2 } },
  { c: 'key', n: 'Clavinete', p: { o1w: 1, o1p: .12, o1l: .8, flt: 1, ft: 2, cut: 1800, res: .5, fenv: .35, e1a: .001, e1d: .25, e1s: .2, e1v: .7, e2a: .001, e2d: .6, e2s: .3, e2r: .08, e2v: .5, ph: 1, phr: 1.2, phd: .4, phm: .3 } },
  { c: 'key', n: 'Sinos de vidro', p: { o1w: 3, o1l: .6, o2w: 3, o2l: .5, o2o: 1, o2s: 7, o2m: .4, o3w: 2, o3o: 2, o3l: .3, flt: 1, cut: 11000, e2a: .001, e2d: 3, e2s: 0, e2r: 3, dl: 1, dld: 7, dlf: .5, dlm: .3, dlp: 1, rv: 1, rvt: 1, rvs: .8, rvm: .35 } },
  { c: 'bas', n: 'Baixo ladder', p: { poly: 1, o1l: .7, o2w: 1, o2l: .6, o2o: -1, sub: .4, cut: 220, res: .35, fenv: .45, fkey: .3, fsat: .5, e1a: .001, e1d: .35, e1s: .1, e1r: .15, e1v: .6, e2a: .002, e2d: .6, e2s: .7, e2r: .12, drv: .3, vint: .25 } },
  { c: 'bas', n: 'Acid 303', p: { poly: 1, o1l: .8, flt: 2, cut: 300, res: .78, fenv: .5, fkey: .2, e1a: .001, e1d: .25, e1s: 0, e1r: .1, e2a: .002, e2d: .4, e2s: .8, e2r: .05, fsat: .6, drv: .2, ds: 1, dsa: .25, dsm: .6, seql: 16, seqd: 3, seqg: .55, ...SEQ([0, 0, 12, 0, 3, 0, 15, 12, 0, 7, 0, 10, 12, 0, 3, 5], [2, 6, 12], [6, 13], [5, 10]) } },
  { c: 'bas', n: 'Sub profundo', p: { poly: 1, o1w: 2, o1l: .8, sub: .6, subo: 0, flt: 1, cut: 500, e2a: .005, e2d: .5, e2s: .9, e2r: .15, cp: 1, cpt: -20, cpr: 4, cpg: 5 } },
  { c: 'bas', n: 'Baixo sincronizado', p: { poly: 1, o1l: .5, o2l: .7, o2y: 1, o2s: 7, m1s: 4, m1d: 3, m1a: .4, cut: 900, res: .25, fenv: .4, e1a: .001, e1d: .3, e1s: .2, e2a: .001, e2d: .3, e2s: .7, e2r: .1, ds: 1, dsa: .3, dsm: .5 } },
  { c: 'bas', n: 'Baixo pulsado', p: { o1w: 1, o1p: .25, o1l: .7, o2w: 0, o2l: .5, o2o: -1, cut: 400, res: .4, fenv: .5, e1a: .001, e1d: .18, e1s: 0, e2a: .001, e2d: .25, e2s: 0, e2r: .1, flt: 3 } },
  { c: 'led', n: 'Solo ladder', p: { poly: 1, prio: 0, o1l: .7, o2l: .7, o2f: 8, o3w: 1, o3o: 1, o3l: .3, cut: 1200, res: .4, fenv: .45, fsat: .5, e1a: .01, e1d: .6, e1s: .5, e2a: .005, e2s: .9, e2r: .2, vib: .1, l1d: .6, mwv: .5, dl: 1, dld: 7, dlf: .35, dlm: .2, rv: 1, rvt: 1, rvm: .15, drv: .35 } },
  { c: 'led', n: 'Grito Sallen-Key', p: { poly: 1, o1w: 1, o1p: .35, o1l: .8, o2l: .5, o2s: 12, flt: 3, cut: 1500, res: .75, fenv: .4, e1a: .01, e1d: .4, e1s: .4, e2s: .9, ds: 1, dsa: .45, dsm: .6, dl: 1, dld: 8, dlm: .25, dlf: .4, mwv: .6 } },
  { c: 'led', n: 'Lead unison', p: { poly: 1, uni: 5, ud: 22, us: .8, o1l: .7, o2l: .5, o2o: 1, cut: 4000, res: .2, fenv: .25, e1a: .005, e1d: .4, e1s: .6, e2s: 1, e2r: .25, ch: 1, chm: 0, chx: .35, dl: 1, dld: 7, dlm: .25, rv: 1, rvm: .2 } },
  { c: 'led', n: 'Assobio auto-oscilante', p: { poly: 1, o1l: 0, noi: .05, cut: 440, res: 1, fkey: 1, fenv: .05, e2a: .05, e2s: 1, e2r: .4, vib: .1, l1d: .4, l1r: 5.5, rv: 1, rvt: 1, rvm: .3, dl: 1, dlm: .2 } },
  { c: 'led', n: 'Lead FM metálico', p: { poly: 1, o1w: 3, o1o: 1, o1l: 0, o2w: 0, o2l: .8, o2m: .45, cut: 5000, res: .1, fenv: .2, e1a: .005, e1d: .4, e1s: .5, m1s: 6, m1d: 11, m1a: .3, e3a: .001, e3d: .4, e3s: .2, bc: 1, bcb: 10, bcr: 2, bcm: .3, dl: 1, dld: 9, dlm: .2 } },
  { c: 'seq', n: 'Arpejo de cristal', p: { arp: 1, arpm: 2, arpo: 2, arpd: 3, arpg: .45, o1w: 1, o1p: .3, o1l: .7, o2l: .4, o2o: 1, cut: 2500, res: .35, fenv: .35, e1a: .001, e1d: .2, e1s: .1, e2a: .001, e2d: .3, e2s: .2, e2r: .3, dl: 1, dld: 9, dlf: .5, dlm: .35, dlp: 1, rv: 1, rvt: 1, rvm: .25, bpm: 110 } },
  { c: 'seq', n: 'Sequência de pulsos', p: { poly: 1, o1w: 1, o1p: .2, o1l: .8, cut: 700, res: .55, fenv: .45, e1a: .001, e1d: .2, e1s: 0, e2a: .001, e2d: .25, e2s: 0, e2r: .1, flfo: .25, l1w: 0, l1y: 1, l1v: 2, sw: .15, dl: 1, dld: 9, dlm: .25, dlf: .45, bpm: 118, ...SEQ([0, 12, 0, 7, 0, 10, 12, 0, 0, 12, 3, 7, 0, 15, 12, 5], [0, 8], [], [3, 11]) } },
  { c: 'seq', n: 'Arpejo gotejante', p: { arp: 1, arpm: 3, arpo: 3, arpd: 4, arpg: .3, o1w: 3, o1l: .6, o2w: 3, o2l: .5, o2m: .3, o2o: 1, flt: 1, cut: 6000, e2a: .001, e2d: .5, e2s: 0, e2r: .5, rv: 1, rvt: 0, rvm: .3, dl: 1, dld: 8, dlm: .3, dlp: 1, bpm: 100 } },
  { c: 'fx', n: 'Vento e ruído', p: { o1l: 0, noi: .8, noc: 1, flt: 1, ft: 2, cut: 800, res: .7, flfo: .6, l1r: .08, l1w: 4, fenv: 0, e2a: 1.5, e2s: 1, e2r: 3, ph: 1, phr: .1, phd: .8, phm: .5, rv: 1, rvt: 1, rvs: 1, rvm: .5 } },
  { c: 'fx', n: 'Laser e sirene', p: { poly: 1, o1l: .7, o2l: .4, o2y: 1, cut: 6000, m1s: 6, m1d: 1, m1a: .6, e3a: .001, e3d: .35, e3s: 0, m2s: 1, m2d: 3, m2a: .4, l1r: 7, e2a: .001, e2d: .5, e2s: 0, e2r: .4, fl: 1, flm: .6, dl: 1, dld: 9, dlf: .6, dlm: .35 } }
];
if (typeof module !== 'undefined') module.exports = { PD, PDM, DEF, FACTORY, DIVS, SDIVS };
