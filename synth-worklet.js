// Pierro 1.0 — motor de áudio (AudioWorklet)
// Osciladores PolyBLEP, filtros ZDF não lineares, envelopes exponenciais,
// LFOs, matriz de modulação, efeitos, arpejador, sequenciador e looper.
'use strict';
const TAU = 2 * Math.PI, PI = Math.PI, CR = 16;
const DIVB = [16, 8, 4, 2, 1, 1.5, 2 / 3, 0.5, 0.75, 1 / 3, 0.25, 1 / 6, 0.125];
const STEPB = [1, 0.5, 1 / 3, 0.25, 1 / 6, 0.125];
const SLOTPAN = [-1, 1, -0.5, 0.5, -0.75, 0.75, -0.25, 0.25];
const VOW = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]];
const SR = sampleRate;

function th(x) { if (x > 3) return 1; if (x < -3) return -1; const x2 = x * x; return x * (27 + x2) / (27 + 9 * x2); }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function naive(w, p, pw) { return w === 0 ? 2 * p - 1 : w === 1 ? (p < pw ? 1 : -1) : w === 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : Math.sin(TAU * p); }
function ecoef(t, ratio) { const r = t * SR; return r <= 1 ? 0 : Math.exp(-Math.log((1 + ratio) / ratio) / r); }
function lfoVal(w, p, sh) { return w === 0 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : w === 1 ? 2 * p - 1 : w === 2 ? 1 - 2 * p : w === 3 ? (p < 0.5 ? 1 : -1) : sh; }

class DL {
  constructor(n) { this.b = new Float32Array(n); this.k = n - 1; this.w = 0; }
  push(x) { this.b[this.w] = x; this.w = (this.w + 1) & this.k; }
  read(d) { const r = this.w - d, i = Math.floor(r), f = r - i, a = this.b[i & this.k]; return a + (this.b[(i + 1) & this.k] - a) * f; }
  ri(d) { return this.b[(this.w - d) & this.k]; }
  clear() { this.b.fill(0); }
}

class Voice {
  constructor(i) {
    this.i = i; this.on = false; this.gate = false; this.tag = -1; this.note = 60; this.vel = 1; this.age = 0; this.acc = 1;
    this.ph = new Float64Array(5); this.dl = new Float64Array(5); this.inc = new Float64Array(5); this.wd = -1;
    for (let j = 0; j < 5; j++) this.ph[j] = Math.random();
    this.es = new Int8Array(4); this.ev = new Float64Array(4); this.co = new Float64Array(24);
    this.lp = new Float64Array(3); this.lv = new Float64Array(3); this.sh = new Float64Array(3);
    this.t = 0; this.s1 = 0; this.s2 = 0; this.s3 = 0; this.s4 = 0; this.f = new Float64Array(6);
    this.pk = new Float64Array(7); this.gl = 60; this.glT = 60;
    this.det = new Float64Array(4); this.dr = new Float64Array(4); this.drT = new Float64Array(4);
    this.cOff = 0; this.eVar = 0; this.rnd = 0; this.uDet = 0; this.uPan = 0; this.gA = 0;
    this.pw = new Float64Array(4); this.lvl = new Float64Array(6); this.fm = new Float64Array(4);
    this.cs = 0; this.rs = 0; this.gL = 0.7; this.gR = 0.7; this.vm = 1;
    for (let j = 0; j < 4; j++) { this.det[j] = Math.random() * 2 - 1; this.drT[j] = Math.random() * 2 - 1; }
    this.cOff = Math.random() * 2 - 1; this.eVar = Math.random() * 2 - 1;
  }
}

class Rev {
  constructor() {
    this.L = []; for (let i = 0; i < 8; i++) this.L.push(new DL(1 << 15));
    this.d = new Int32Array(8); this.g = new Float64Array(8); this.lp = new Float64Array(8);
    this.ap = [new DL(4096), new DL(4096), new DL(4096), new DL(4096)]; this.apd = [142, 107, 379, 277];
    this.sp = new Float64Array(32); this.c = 0.5; this.type = 1; this.hp = 0; this.lo = 0; this.oL = 0; this.oR = 0;
  }
  set(type, size, damp) {
    const B = [[1500, 1621, 1733, 1867, 1997, 2113, 2251, 2399], [1123, 1291, 1447, 1601, 1777, 1949, 2111, 2273], [601, 691, 773, 853, 947, 1033, 1117, 1201]][type];
    const sc = SR / 48000 * (0.6 + size * 0.8), T60 = [0.8 + size * 3, 0.8 + size * 5, 0.3 + size * 2.4][type];
    for (let i = 0; i < 8; i++) { this.d[i] = Math.round(B[i] * sc); this.g[i] = Math.pow(10, -3 * this.d[i] / (T60 * SR)); }
    this.c = (1 - damp * 0.85) * [0.75, 1, 0.8][type]; this.type = type;
  }
  proc(x) {
    let s = x;
    if (this.type === 0) { // dispersão tipo mola
      const sp = this.sp, a = 0.62;
      for (let i = 0; i < 16; i++) { const y = a * (s - sp[2 * i + 1]) + sp[2 * i]; sp[2 * i] = s; sp[2 * i + 1] = y; s = y; }
    } else {
      for (let i = 0; i < 4; i++) { const ap = this.ap[i], wD = ap.ri(this.apd[i]), w = s + 0.7 * wD; s = -0.7 * w + wD; ap.push(w); }
    }
    const L = this.L, lp = this.lp, c = this.c; let sum = 0;
    for (let i = 0; i < 8; i++) { const o = L[i].ri(this.d[i]); lp[i] += (o - lp[i]) * c; sum += lp[i]; }
    sum *= 0.25;
    for (let i = 0; i < 8; i++) L[i].push((lp[i] - sum) * this.g[i] + ((i & 1) ? -s : s) * 0.35);
    let oL = (lp[0] + lp[2] + lp[4] + lp[6]) * 0.5, oR = (lp[1] + lp[3] + lp[5] + lp[7]) * 0.5;
    if (this.type === 0) { // banda de mola
      this.hp += (oL + oR - this.hp) * 0.03; const m = (oL + oR) * 0.5 - this.hp * 0.5;
      this.lo += (m - this.lo) * 0.35; oL = oL * 0.4 + this.lo; oR = oR * 0.4 + this.lo;
    }
    this.oL = oL; this.oR = oR;
  }
}

function biq(t, f, gdb, Q) {
  const A = Math.pow(10, gdb / 40), w = TAU * f / SR, cw = Math.cos(w), sw = Math.sin(w);
  let b0, b1, b2, a0, a1, a2;
  if (t === 1) { const al = sw / (2 * Q); b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; }
  else {
    const al = sw / 2 * Math.SQRT2, sa = 2 * Math.sqrt(A) * al;
    if (t === 0) { b0 = A * ((A + 1) - (A - 1) * cw + sa); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - sa); a0 = (A + 1) + (A - 1) * cw + sa; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - sa; }
    else { b0 = A * ((A + 1) + (A - 1) * cw + sa); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - sa); a0 = (A + 1) - (A - 1) * cw + sa; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - sa; }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

class FX {
  constructor() {
    this.dzL = 0; this.dzR = 0; this.cc = 0; this.chL = 0; this.chR = 0;
    this.ap = new Float64Array(24); this.php = 0; this.pfL = 0; this.pfR = 0;
    this.flL = new DL(4096); this.flR = new DL(4096); this.flp = 0; this.ffL = 0; this.ffR = 0;
    this.chD = new DL(4096); this.chp = 0; this.cw = new Float64Array(4);
    this.dL = new DL(1 << 18); this.dR = new DL(1 << 18); this.dfL = 0; this.dfR = 0; this.dwp = 0; this.dTs = 0;
    this.rv = new Rev(); this.eqc = [[1, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1, 0, 0, 0, 0]]; this.eqs = new Float64Array(24);
    this.cenv = 0; this.cg = 1; this.lg = 1; this.s = {};
  }
  update(P) {
    const s = this.s; Object.assign(s, P);
    this.rv.set(P.rvt | 0, P.rvs, P.rvd);
    this.eqc = [biq(0, 120, P.eql, 0.7), biq(1, P.eqf, P.eqm, 0.9), biq(2, 6000, P.eqh, 0.7)];
    s.toneC = 1 - Math.exp(-TAU * 600 * Math.pow(2, P.dst * 4.5) / SR);
    s.dlC = 1 - Math.exp(-TAU * 900 * Math.pow(2, P.dlc * 4) / SR);
    s.chLp = 1 - Math.exp(-TAU * 7500 / SR);
  }
  run(bL, bR, N, gd) {
    const s = this.s, sr = SR;
    const dsOn = s.ds, bcOn = s.bc, phOn = s.ph, flOn = s.fl, chOn = s.ch, dlOn = s.dl, rvOn = s.rv, eqOn = s.eq, cpOn = s.cp;
    const dsA = clamp(s.dsa + gd[16], 0, 1), pre = 1 + dsA * 40, bias = 0.1 * dsA, bth = th(bias), dsG = 1 / (1 + dsA * 1.5), dsM = s.dsm;
    const bq = Math.pow(2, (s.bcb | 0) - 1), bcR = s.bcr, bcM = clamp(s.bcm + gd[23], 0, 1);
    const phM = clamp(s.phm + gd[21], 0, 1), flM = clamp(s.flm + gd[22], 0, 1), chM = clamp(s.chx + gd[17], 0, 1);
    const dlM = clamp(s.dlm + gd[18], 0, 1), dlF = clamp(s.dlf + gd[19], 0, 1.05), rvM = clamp(s.rvm + gd[20], 0, 1);
    const dT = (s.dly ? DIVB[s.dld | 0] * 60 / s.bpm : s.dlt) * sr;
    const chR = [0.513, 0.863, 9.75][s.chm | 0], chDep = [1.85, 1.85, 0.3][s.chm | 0] * sr / 1000, chC = 3.5 * sr / 1000;
    const vol = s.vol * s.vol * 2;
    for (let i = 0; i < N; i++) {
      let l = bL[i], r = bR[i];
      if (dsOn) {
        let yl = (th(l * pre + bias) - bth) * dsG, yr = (th(r * pre + bias) - bth) * dsG;
        this.dzL += (yl - this.dzL) * s.toneC; this.dzR += (yr - this.dzR) * s.toneC;
        l += (this.dzL - l) * dsM; r += (this.dzR - r) * dsM;
      }
      if (bcOn) {
        this.cc += 1; if (this.cc >= bcR) { this.cc -= bcR; this.chL = Math.round(l * bq) / bq; this.chR = Math.round(r * bq) / bq; }
        l += (this.chL - l) * bcM; r += (this.chR - r) * bcM;
      }
      if (phOn) {
        if ((i & 3) === 0) {
          this.php += s.phr * 4 / sr; if (this.php >= 1) this.php -= 1;
          const d = s.phd;
          const tL = Math.tan(PI * 160 * Math.pow(25, 0.5 + 0.5 * d * Math.sin(TAU * this.php)) / sr);
          const tR = Math.tan(PI * 160 * Math.pow(25, 0.5 + 0.5 * d * Math.sin(TAU * this.php + 1.57)) / sr);
          this.aL = (tL - 1) / (tL + 1); this.aR = (tR - 1) / (tR + 1);
        }
        const ap = this.ap; let xl = l + this.pfL * s.phf, xr = r + this.pfR * s.phf;
        for (let k = 0; k < 6; k++) {
          const j = k * 4; let y = this.aL * (xl - ap[j + 1]) + ap[j]; ap[j] = xl; ap[j + 1] = y; xl = y;
          y = this.aR * (xr - ap[j + 3]) + ap[j + 2]; ap[j + 2] = xr; ap[j + 3] = y; xr = y;
        }
        this.pfL = th(xl); this.pfR = th(xr);
        l = l * (1 - phM) + xl * phM; r = r * (1 - phM) + xr * phM;
      }
      if (flOn) {
        this.flp += s.flr / sr; if (this.flp >= 1) this.flp -= 1;
        const base = 0.3 * sr / 1000, dep = s.fld * 5.5 * sr / 1000;
        const dl = base + dep * (0.5 + 0.5 * Math.sin(TAU * this.flp)), dr = base + dep * (0.5 + 0.5 * Math.sin(TAU * this.flp + 1.57));
        const wl = this.flL.read(dl), wr = this.flR.read(dr);
        this.flL.push(th(l + s.flf * wl)); this.flR.push(th(r + s.flf * wr));
        l = (l + flM * wl) / (1 + flM * 0.5); r = (r + flM * wr) / (1 + flM * 0.5);
      }
      if (chOn) {
        this.chp += chR / sr; if (this.chp >= 1) this.chp -= 1;
        const tri = this.chp < 0.5 ? 4 * this.chp - 1 : 3 - 4 * this.chp;
        this.chD.push(th((l + r) * 0.5));
        let wl = this.chD.read(chC + chDep * tri), wr = this.chD.read(chC - chDep * tri);
        const c = s.chLp, w = this.cw;
        w[0] += (wl - w[0]) * c; w[1] += (w[0] - w[1]) * c; w[2] += (wr - w[2]) * c; w[3] += (w[2] - w[3]) * c;
        l = l * (1 - chM * 0.3) + w[1] * chM; r = r * (1 - chM * 0.3) + w[3] * chM;
      }
      if (dlOn) {
        this.dTs += (dT - this.dTs) * 0.0004;
        this.dwp += 0.37 / sr; if (this.dwp >= 1) this.dwp -= 1;
        const d = Math.max(2, this.dTs + 0.0006 * sr * Math.sin(TAU * this.dwp));
        const wl = this.dL.read(d), wr = this.dR.read(d);
        this.dfL += (th(wl * dlF) - this.dfL) * s.dlC; this.dfR += (th(wr * dlF) - this.dfR) * s.dlC;
        if (s.dlp) { this.dL.push((l + r) * 0.5 + this.dfR); this.dR.push(this.dfL); }
        else { this.dL.push(l + this.dfL); this.dR.push(r + this.dfR); }
        l += wl * dlM; r += wr * dlM;
      }
      if (rvOn) {
        this.rv.proc((l + r) * 0.5);
        l = l * (1 - rvM * 0.4) + this.rv.oL * rvM; r = r * (1 - rvM * 0.4) + this.rv.oR * rvM;
      }
      if (eqOn) {
        const q = this.eqs;
        for (let b = 0; b < 3; b++) {
          const c = this.eqc[b], j = b * 8;
          let y = c[0] * l + c[1] * q[j] + c[2] * q[j + 1] - c[3] * q[j + 2] - c[4] * q[j + 3];
          q[j + 1] = q[j]; q[j] = l; q[j + 3] = q[j + 2]; q[j + 2] = y; l = y;
          y = c[0] * r + c[1] * q[j + 4] + c[2] * q[j + 5] - c[3] * q[j + 6] - c[4] * q[j + 7];
          q[j + 5] = q[j + 4]; q[j + 4] = r; q[j + 7] = q[j + 6]; q[j + 6] = y; r = y;
        }
      }
      if (cpOn) {
        const pk = Math.max(Math.abs(l), Math.abs(r));
        this.cenv += (pk - this.cenv) * (pk > this.cenv ? 0.004 : 0.00012);
        const db = 20 * Math.log10(this.cenv + 1e-9), over = db - s.cpt;
        const tg = Math.pow(10, ((over > 0 ? -over * (1 - 1 / s.cpr) : 0) + s.cpg) / 20);
        this.cg += (tg - this.cg) * 0.01; l *= this.cg; r *= this.cg;
      }
      l *= vol; r *= vol;
      if (s.lim) {
        const pk = Math.max(Math.abs(l), Math.abs(r));
        if (pk * this.lg > 0.97) this.lg = 0.97 / pk; else this.lg += (1 - this.lg) * 0.0003;
        l *= this.lg; r *= this.lg;
      }
      bL[i] = l > 1 ? 1 : l < -1 ? -1 : l; bR[i] = r > 1 ? 1 : r < -1 ? -1 : r;
    }
  }
}

class Pierro extends AudioWorkletProcessor {
  constructor() {
    super();
    this.P = {}; this.V = []; for (let i = 0; i < 8; i++) this.V.push(new Voice(i));
    this.bL = new Float64Array(1024); this.bR = new Float64Array(1024);
    this.mw = 0; this.bend = 0; this.x = 0.5; this.y = 0.5; this.age = 0;
    this.ms = []; this.monoTag = -1; this.tn = new Map();
    this.arpH = []; this.arpI = 0; this.arpCur = -1; this.arpOff = -1; this.arpNext = 0; this.arpBase = 0; this.arpVel = 0.8;
    this.seqRun = false; this.seqI = 0; this.seqNext = 0; this.seqBase = 0; this.seqOff = -1; this.seqRoot = 48; this.seqCur = -1; this.seqSl = false;
    this.clk = 0; this.glp = new Float64Array(3); this.glv = new Float64Array(3); this.gsh = new Float64Array(3);
    this.gd = new Float64Array(24); this.vd = new Float64Array(24); this.S = new Float64Array(15); this.G = new Float64Array(15);
    this.lp = { st: 0, len: 1, pos: 0, ev: [], idx: 0, bars: 2, held: new Set() };
    this.fx = new FX(); this.c = null; this.dirty = true; this.ready = false;
    this.rec = false; this.rL = null; this.rR = null; this.ri = 0;
    this.mOut = false; this.mt = 0; this.pkL = 0; this.pkR = 0;
    this.port.onmessage = e => this.msg(e.data);
  }
  post(m, tr) { this.port.postMessage(m, tr || []); }
  msg(d) {
    switch (d.t) {
      case 'all': Object.assign(this.P, d.p); this.ready = true; this.dirty = true; this.fx.update(this.P); this.releaseAll(); break;
      case 'p': {
        const old = this.P[d.k]; this.P[d.k] = d.v; this.dirty = true; this.fx.update(this.P);
        if ((d.k === 'poly' || d.k === 'uni') && old !== d.v) this.releaseAll();
        if (d.k === 'arp' && old !== d.v) { this.arpStop(); this.arpH = []; this.releaseAll(); }
        break;
      }
      case 'on': this.input(d.n, d.v, true); break;
      case 'off': this.input(d.n, 0, true); break;
      case 'bend': this.bend = d.v; break;
      case 'mw': this.mw = d.v; break;
      case 'xy': this.x = d.x; this.y = d.y; break;
      case 'panic': this.panic(); break;
      case 'seq': this.seqRun = !!d.v; if (this.seqRun) { this.seqI = 0; this.seqBase = this.seqNext = this.clk; this.seqSl = false; } else { this.seqStopNote(); this.post({ t: 'step', i: -1 }); } break;
      case 'loop': this.loopCmd(d.c, d.v); break;
      case 'rec': this.rec = !!d.v; if (this.rec) { this.rL = new Float32Array(16384); this.rR = new Float32Array(16384); this.ri = 0; } else this.flushRec(); break;
      case 'mo': this.mOut = !!d.v; break;
    }
    if (this.dirty && this.ready) this.cache();
  }
  cache() {
    const P = this.P, c = {}; this.dirty = false;
    c.w = []; c.oo = []; c.pw = []; c.lv = []; c.fm = [0]; c.sy = [0];
    for (let i = 1; i <= 4; i++) {
      c.w.push(P['o' + i + 'w'] | 0); c.oo.push((P['o' + i + 'o'] | 0) * 12 + (P['o' + i + 's'] | 0) + P['o' + i + 'f'] / 100);
      c.pw.push(P['o' + i + 'p']); c.lv.push(P['o' + i + 'l']);
      if (i > 1) { c.fm.push(P['o' + i + 'm']); c.sy.push(P['o' + i + 'y'] | 0); }
    }
    c.sub = P.sub; c.subM = P.subo ? 0.25 : 0.5; c.noi = P.noi; c.noc = P.noc | 0;
    c.dg = 0.5 * (1 + 3 * P.drv); c.dgi = 2 / (1 + P.drv);
    c.flt = P.flt | 0; c.ft = P.ft | 0; c.cut = P.cut; c.res = P.res; c.fenv = P.fenv * 60; c.key = P.fkey; c.pre = 0.6 + 2 * P.fsat; c.post = 1 / (0.6 + P.fsat); c.lf = P.flfo * 48;
    c.vib = P.vib * P.vib * 12; c.mwv = P.mwv * P.mwv * 2; c.pwm = P.pwm;
    c.ea = []; c.ed = []; c.es = []; c.er = []; c.ev = []; c.el = [];
    for (let e = 1; e <= 4; e++) { c.ea.push(P['e' + e + 'a']); c.ed.push(P['e' + e + 'd']); c.es.push(P['e' + e + 's']); c.er.push(P['e' + e + 'r']); c.ev.push(P['e' + e + 'v']); c.el.push(P['e' + e + 'l'] | 0); }
    c.lw = []; c.ld = []; c.lk = []; c.ly = []; c.lr0 = []; c.ldv = []; c.lr = [0, 0, 0];
    for (let l = 1; l <= 3; l++) { c.lw.push(P['l' + l + 'w'] | 0); c.ld.push(P['l' + l + 'd']); c.lk.push(P['l' + l + 'k'] | 0); c.ly.push(P['l' + l + 'y'] | 0); c.lr0.push(P['l' + l + 'r']); c.ldv.push(P['l' + l + 'v'] | 0); }
    c.ms = []; c.md = []; c.ma = [];
    for (let m = 1; m <= 8; m++) { c.ms.push(P['m' + m + 's'] | 0); c.md.push(P['m' + m + 'd'] | 0); c.ma.push(P['m' + m + 'a']); }
    c.vca = P.vca | 0; c.spread = P.spread; c.us = P.us; c.ud = P.ud / 100; c.bend = P.bend; c.vint = P.vint; c.uni = Math.max(1, P.uni | 0); c.poly = P.poly | 0;
    c.need0 = c.sy[1] || c.sy[2] || c.sy[3] || c.fm[1] > 0 || c.fm[2] > 0 || c.fm[3] > 0;
    c.glK = 1 - Math.exp(-CR / (0.045 * SR)); c.gk = 1 - Math.exp(-1 / (0.003 * SR));
    c.vsat = 1 + P.vint * 1.5;
    this.c = c;
  }
  // ---------- notas ----------
  input(n, vel, live) {
    if (live) this.loopCap(n, vel);
    this.route(n, vel, live ? 0 : 1000);
  }
  route(n, vel, base) {
    const P = this.P;
    if (P.arp) {
      const i = this.arpH.indexOf(n);
      if (vel > 0) { if (i < 0) { if (!this.arpH.length) { this.arpI = 0; this.arpBase = this.arpNext = this.clk; } this.arpH.push(n); } this.arpVel = vel; }
      else if (i >= 0) { this.arpH.splice(i, 1); if (!this.arpH.length) this.arpStop(); }
      return;
    }
    if (this.seqRun && P.seqk) { if (vel > 0) this.seqRoot = n; return; }
    if (vel > 0) this.noteOn(n, vel, base + n, 1, false); else this.noteOff(base + n);
  }
  noteOn(n, vel, tag, acc, slide) {
    const c = this.c; if (!c) return;
    this.tn.set(tag, n);
    if (this.mOut && tag >= 1000) this.post({ t: 'n', n, v: vel });
    if (c.poly === 1) {
      this.ms = this.ms.filter(e => e.tag !== tag); this.ms.push({ tag, n, vel, acc });
      this.monoPlay(this.pickMono(), slide); return;
    }
    if (slide) {
      let f = false; for (const v of this.V) if (v.on && v.gate && v.tag === tag) { v.glT = n; v.note = n; v.vel = vel; v.acc = acc; f = true; }
      if (f) return;
    }
    for (const v of this.V) if (v.tag === tag && v.gate) this.release(v);
    const u = c.uni, vs = this.alloc(u);
    for (let i = 0; i < vs.length; i++) this.start(vs[i], n, vel, tag, i, u, acc);
  }
  noteOff(tag) {
    const c = this.c; if (!c) return;
    if (this.mOut && tag >= 1000 && this.tn.has(tag)) this.post({ t: 'n', n: this.tn.get(tag), v: 0 });
    if (c.poly === 1) {
      const was = this.ms.length && this.monoTag === tag;
      this.ms = this.ms.filter(e => e.tag !== tag);
      if (!this.ms.length) { for (const v of this.V) if (v.tag === -5) this.release(v); this.monoTag = -1; }
      else if (was) this.monoPlay(this.pickMono(), false);
      return;
    }
    for (const v of this.V) if (v.tag === tag && v.gate) this.release(v);
  }
  pickMono() {
    const p = this.P.prio | 0, m = this.ms; let e = m[m.length - 1];
    if (p) for (const x of m) if (p === 1 ? x.n < e.n : x.n > e.n) e = x;
    return e;
  }
  monoPlay(e, slide) {
    const c = this.c; let vs = this.V.filter(v => v.on && v.tag === -5);
    this.monoTag = e.tag;
    if (slide && vs.length && vs[0].gate) { for (const v of vs) { v.glT = e.n; v.note = e.n; v.vel = e.vel; v.acc = e.acc; } return; }
    if (vs.length !== c.uni) { for (const v of vs) this.release(v); vs = this.alloc(c.uni); }
    for (let i = 0; i < vs.length; i++) this.start(vs[i], e.n, e.vel, -5, i, c.uni, e.acc);
  }
  alloc(u) {
    const vs = this.V.slice().sort((a, b) => (a.on - b.on) || (a.gate - b.gate) || (a.age - b.age));
    return vs.slice(0, Math.min(u, 8));
  }
  start(v, n, vel, tag, i, u, acc) {
    const P = this.P;
    v.tag = tag; v.note = n; v.gl = n; v.glT = n; v.vel = vel; v.acc = acc || 1; v.gate = true; v.age = ++this.age; v.t = 0;
    v.uDet = u > 1 ? i / (u - 1) * 2 - 1 : 0; v.uPan = v.uDet; v.rnd = Math.random() * 2 - 1;
    if (!v.on) { v.ev.fill(0); v.gA = 0; v.s1 = v.s2 = v.s3 = v.s4 = 0; v.f.fill(0); }
    if (P.vint < 0.01) { v.ph.fill(0); v.dl.fill(0); }
    v.on = true;
    for (let e = 0; e < 4; e++) v.es[e] = 1;
    for (let l = 0; l < 3; l++) if (this.c.lk[l]) { v.lp[l] = 0; v.sh[l] = Math.random() * 2 - 1; }
  }
  release(v) { v.gate = false; for (let e = 0; e < 4; e++) if (v.es[e]) v.es[e] = 4; }
  releaseAll() {
    for (const v of this.V) if (v.gate) this.release(v);
    this.ms = []; this.monoTag = -1; this.arpCur = -1; this.arpOff = -1; this.seqCur = -1; this.seqOff = -1; this.seqSl = false;
  }
  panic() {
    for (const v of this.V) { v.on = false; v.gate = false; v.es.fill(0); v.ev.fill(0); v.gA = 0; }
    this.ms = []; this.monoTag = -1; this.arpH = []; this.arpCur = -1; this.arpOff = -1; this.seqCur = -1; this.seqOff = -1; this.lp.held.clear();
  }
  // ---------- arpejador / sequenciador ----------
  stepLen(div) { return STEPB[div | 0] * 60 / this.P.bpm * SR; }
  arpStop() { if (this.arpCur >= 0) this.noteOff(3000); this.arpCur = -1; this.arpOff = -1; }
  arpTick() {
    const P = this.P, h = this.arpH.slice().sort((a, b) => a - b), list = [];
    for (let o = 0; o < (P.arpo | 0); o++) for (const n of h) list.push(n + 12 * o);
    const L = list.length, m = P.arpm | 0, k = this.arpI; let idx;
    if (m === 0) idx = k % L; else if (m === 1) idx = L - 1 - (k % L);
    else if (m === 2) { const per = Math.max(1, 2 * L - 2); const q = k % per; idx = L < 2 ? 0 : q < L ? q : per - q; }
    else idx = Math.floor(Math.random() * L);
    if (this.arpCur >= 0) this.noteOff(3000);
    const n = clamp(list[idx], 0, 127), len = this.stepLen(P.arpd);
    this.noteOn(n, this.arpVel, 3000, 1, false); this.arpCur = n;
    this.arpOff = this.arpNext + len * P.arpg;
    this.arpI++; this.arpBase += len; this.arpNext = this.arpBase + ((this.arpI & 1) ? P.sw * len : 0);
  }
  seqStopNote() { if (this.seqCur >= 0) this.noteOff(2000); this.seqCur = -1; this.seqOff = -1; this.seqSl = false; }
  seqTick() {
    const P = this.P, len = Math.max(1, P.seql | 0), i = this.seqI % len, sl = this.stepLen(P.seqd);
    this.post({ t: 'step', i });
    if (P['s' + i + 'o']) {
      const n = clamp(this.seqRoot + (P['s' + i + 'n'] | 0), 0, 127), acc = P['s' + i + 'a'] | 0, vel = acc ? 1 : 0.72;
      if (this.seqSl && this.seqCur >= 0) this.noteOn(n, vel, 2000, acc ? 1.6 : 1, true);
      else { if (this.seqCur >= 0) this.noteOff(2000); this.noteOn(n, vel, 2000, acc ? 1.6 : 1, false); }
      this.seqCur = n; this.seqSl = !!(P['s' + i + 's'] | 0);
      this.seqOff = this.seqSl ? -1 : this.seqNext + sl * P.seqg;
    } else { if (this.seqCur >= 0) this.noteOff(2000); this.seqCur = -1; this.seqSl = false; this.seqOff = -1; }
    this.seqI++; this.seqBase += sl; this.seqNext = this.seqBase + ((this.seqI & 1) ? P.sw * sl : 0);
  }
  events() {
    const t = this.clk;
    if (this.seqRun) {
      if (this.seqOff >= 0 && t >= this.seqOff) { this.noteOff(2000); this.seqOff = -1; this.seqCur = -1; }
      if (t >= this.seqNext) this.seqTick();
    }
    if (this.P.arp && this.arpH.length) {
      if (this.arpOff >= 0 && t >= this.arpOff) { this.noteOff(3000); this.arpOff = -1; this.arpCur = -1; }
      if (t >= this.arpNext) this.arpTick();
    }
  }
  // ---------- looper ----------
  loopCmd(c, v) {
    const L = this.lp;
    if (c === 'bars') { L.bars = v; return; }
    if (c === 'rec') {
      if (L.st === 0) { L.st = 1; L.len = Math.round(L.bars * 4 * 60 / this.P.bpm * SR); L.pos = 0; L.ev = []; L.idx = 0; L.held.clear(); }
      else if (L.st === 2) L.st = 3; else if (L.st === 3) L.st = 2;
    } else if (c === 'play') { if (L.st === 0 && L.ev.length) { L.st = 2; L.pos = 0; L.idx = 0; } }
    else if (c === 'stop') { this.loopRelease(); L.st = 0; }
    else if (c === 'clear') { this.loopRelease(); L.st = 0; L.ev = []; }
    this.post({ t: 'loop', st: L.st, has: L.ev.length > 0 });
  }
  loopRelease() { for (const n of this.lp.held) this.route(n, 0, 1000); this.lp.held.clear(); }
  loopCap(n, v) {
    const L = this.lp; if (L.st !== 1 && L.st !== 3) return;
    const e = { p: L.pos, n, v, live: true };
    let k = L.ev.length; while (k > 0 && L.ev[k - 1].p > e.p) k--;
    L.ev.splice(k, 0, e); if (k < L.idx || L.st === 3) L.idx++;
  }
  loopAdv(n) {
    const L = this.lp; if (!L.st) return;
    L.pos += n;
    if (L.st >= 2) while (L.idx < L.ev.length && L.ev[L.idx].p < L.pos) { const e = L.ev[L.idx++]; if (e.v > 0) L.held.add(e.n); else L.held.delete(e.n); this.route(e.n, e.v, 1000); }
    if (L.pos >= L.len) {
      if (L.st === 1) { // fecha notas presas no fim da primeira passada
        const on = new Set(); for (const e of L.ev) e.v > 0 ? on.add(e.n) : on.delete(e.n);
        for (const k of on) L.ev.push({ p: L.len - 1, n: k, v: 0 });
        L.st = 2; this.post({ t: 'loop', st: 2, has: true });
      }
      this.loopRelease(); L.pos -= L.len; L.idx = 0;
    }
  }
  // ---------- controle ----------
  gctl() {
    const c = this.c, P = this.P, dt = CR / SR, gd = this.gd, G = this.G;
    for (let l = 0; l < 3; l++) {
      let r = c.ly[l] ? P.bpm / 60 / DIVB[c.ldv[l]] : c.lr0[l];
      r *= Math.pow(2, 3 * gd[13 + l]); c.lr[l] = r;
      this.glp[l] += r * dt; if (this.glp[l] >= 1) { this.glp[l] -= Math.floor(this.glp[l]); this.gsh[l] = Math.random() * 2 - 1; }
      this.glv[l] = lfoVal(c.lw[l], this.glp[l], this.gsh[l]);
    }
    G[1] = this.glv[0]; G[2] = this.glv[1]; G[3] = this.glv[2]; G[9] = this.mw; G[10] = this.bend; G[11] = this.x; G[12] = this.y;
    gd.fill(0);
    for (let m = 0; m < 8; m++) { const s = c.ms[m], d = c.md[m]; if (s && d >= 13) gd[d] += G[s] * c.ma[m]; }
  }
  vctl(v) {
    const c = this.c, dt = CR / SR, S = this.S, D = this.vd;
    v.t += dt;
    for (let l = 0; l < 3; l++) {
      let val;
      if (c.lk[l]) { v.lp[l] += c.lr[l] * dt; if (v.lp[l] >= 1) { v.lp[l] -= Math.floor(v.lp[l]); v.sh[l] = Math.random() * 2 - 1; } val = lfoVal(c.lw[l], v.lp[l], v.sh[l]); }
      else val = this.glv[l];
      const dl = c.ld[l]; if (dl > 0 && v.t < dl) val *= v.t / dl;
      v.lv[l] = val;
    }
    const vs = [];
    for (let e = 0; e < 4; e++) vs.push(1 - c.ev[e] + c.ev[e] * v.vel);
    S[1] = v.lv[0]; S[2] = v.lv[1]; S[3] = v.lv[2];
    for (let e = 0; e < 4; e++) S[4 + e] = v.ev[e] * vs[e];
    S[8] = v.vel; S[9] = this.mw; S[10] = this.bend; S[11] = this.x; S[12] = this.y; S[13] = (v.note - 60) / 60; S[14] = v.rnd;
    D.fill(0);
    for (let m = 0; m < 8; m++) { const s = c.ms[m], d = c.md[m]; if (s && d && d < 13) D[d] += S[s] * c.ma[m]; }
    if (v.gl !== v.glT) { v.gl += (v.glT - v.gl) * c.glK; if (Math.abs(v.glT - v.gl) < 0.002) v.gl = v.glT; }
    if (c.vint > 0) for (let j = 0; j < 4; j++) { v.dr[j] += (v.drT[j] - v.dr[j]) * 0.0008; if (Math.random() < 0.003) v.drT[j] = Math.random() * 2 - 1; }
    const vib = v.lv[0] * (c.vib + this.mw * c.mwv);
    const base = v.gl + this.bend * c.bend + vib + D[1] * 24 + v.uDet * c.ud;
    for (let j = 0; j < 4; j++) {
      const semi = base + c.oo[j] + D[2 + j] * 24 + c.vint * (v.det[j] * 0.06 + v.dr[j] * 0.08);
      v.inc[j] = Math.min(0.45, 440 * Math.pow(2, (semi - 69) / 12) / SR);
      v.pw[j] = clamp(c.pw[j] + v.lv[1] * c.pwm * 0.45 + D[6] * 0.45, 0.03, 0.97);
      v.lvl[j] = c.lv[j];
      v.fm[j] = j ? clamp(c.fm[j] + D[11], 0, 1) : 0;
    }
    v.inc[4] = v.inc[0] * c.subM; v.lvl[4] = c.sub; v.lvl[5] = clamp(c.noi + D[12], 0, 1);
    v.cs = c.key * (v.note - 60) + v.lv[0] * c.lf + D[7] * 60 + c.vint * v.cOff * 1.5;
    v.rs = clamp(c.res + D[8], 0, 1);
    v.vm = clamp(1 + D[9], 0, 2) * vs[1];
    v.fv = vs[0] * v.acc;
    const p = clamp(SLOTPAN[v.i] * c.spread + v.uPan * c.us + D[10], -1, 1);
    v.gL = Math.cos((p + 1) * PI / 4); v.gR = Math.sin((p + 1) * PI / 4);
    const co = v.co, ev = 1 + c.vint * v.eVar * 0.12;
    for (let e = 0; e < 4; e++) {
      const k = e * 6, s = c.es[e];
      co[k] = ecoef(c.ea[e] * ev, 0.3); co[k + 1] = 1.3 * (1 - co[k]);
      co[k + 2] = ecoef(c.ed[e] * ev, 0.0001); co[k + 3] = (s - 0.0001) * (1 - co[k + 2]);
      co[k + 4] = ecoef(c.er[e] * ev, 0.0001); co[k + 5] = -0.0001 * (1 - co[k + 4]);
    }
  }
  osc(v, j, inc, w, pw, sd) {
    const ph = v.ph; let p = ph[j], cp = 0, cc = 0; const p0 = p;
    if (sd >= 0) {
      let pe = p + inc * (1 - sd); if (pe >= 1) pe -= 1;
      const h = naive(w, 0, pw) - naive(w, pe, pw);
      cp += h * 0.5 * sd * sd; cc += h * 0.5 * (2 * sd - sd * sd - 1);
      p = inc * sd;
      if (w === 1 && p >= pw) { const d = (p - pw) / inc; cp -= d * d; cc -= 2 * d - d * d - 1; }
    } else {
      p += inc; let wr = false;
      if (p >= 1) {
        p -= 1; wr = true;
        if (w < 2) { const d = p / inc, h = w === 0 ? -1 : 1; cp += h * d * d; cc += h * (2 * d - d * d - 1); }
        if (j === 0) v.wd = p / inc;
      }
      if (w === 1) {
        let d = -1;
        if (!wr) { if (p0 < pw && p >= pw) d = (p - pw) / inc; }
        else if (p0 < pw) d = (p + 1 - pw) / inc; else if (p >= pw) d = (p - pw) / inc;
        if (d >= 0 && d <= 1) { cp -= d * d; cc -= 2 * d - d * d - 1; }
      }
    }
    ph[j] = p;
    const out = v.dl[j] + cp;
    v.dl[j] = naive(w, p, pw) + cc;
    return out;
  }
  vren(v, o, n) {
    const c = this.c, bL = this.bL, bR = this.bR, es = v.es, ev = v.ev, co = v.co;
    const w = c.w, sy = c.sy, lv = v.lvl, flt = c.flt, ft = c.ft, gL = v.gL, gR = v.gR;
    const amp0 = v.vm * 0.3, fe = c.fenv * v.fv, cs = v.cs, rs = v.rs, pre = c.pre, post = c.post, vsat = c.vsat;
    for (let i = 0; i < n; i++) {
      for (let e = 0; e < 4; e++) {
        const st = es[e]; if (!st) continue; const k = e * 6; let x = ev[e];
        if (st === 1) { x = co[k + 1] + x * co[k]; if (x >= 1) { x = 1; es[e] = 2; } }
        else if (st === 2) { x = co[k + 3] + x * co[k + 2]; const s = c.es[e]; if (x <= s) { x = s; es[e] = c.el[e] ? 1 : 3; } }
        else if (st === 3) { x = c.es[e]; if (c.el[e]) es[e] = 1; }
        else { x = co[k + 5] + x * co[k + 4]; if (x <= 0) { x = 0; es[e] = 0; } }
        ev[e] = x;
      }
      v.wd = -1; let o0 = 0, sum = 0;
      if (c.need0 || lv[0] > 0) { o0 = this.osc(v, 0, v.inc[0], w[0], v.pw[0], -1); sum = o0 * lv[0]; }
      for (let j = 1; j < 4; j++) {
        if (lv[j] <= 0) continue;
        let inc = v.inc[j]; if (v.fm[j] > 0) { inc *= 1 + v.fm[j] * 3 * o0; if (inc < 1e-7) inc = 1e-7; }
        sum += this.osc(v, j, inc, w[j], v.pw[j], sy[j] ? v.wd : -1) * lv[j];
      }
      if (lv[4] > 0) sum += this.osc(v, 4, v.inc[4], 1, 0.5, -1) * lv[4];
      if (lv[5] > 0) {
        const wn = Math.random() * 2 - 1;
        if (c.noc) { const b = v.pk; b[0] = 0.99886 * b[0] + wn * 0.0555179; b[1] = 0.99332 * b[1] + wn * 0.0750759; b[2] = 0.969 * b[2] + wn * 0.153852; b[3] = 0.8665 * b[3] + wn * 0.3104856; b[4] = 0.55 * b[4] + wn * 0.5329522; b[5] = -0.7616 * b[5] - wn * 0.016898; sum += (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + wn * 0.5362) * 0.11 * lv[5]; b[6] = wn * 0.115926; }
        else sum += wn * lv[5];
      }
      const x = th(sum * c.dg) * c.dgi * pre;
      let fc = c.cut * Math.pow(2, (cs + fe * ev[0]) / 12); fc = fc < 10 ? 10 : fc > SR * 0.45 ? SR * 0.45 : fc;
      let y;
      if (flt === 4) {
        const pos = clamp(Math.log2(fc / 20) / 9.97, 0, 1) * 4, i0 = Math.min(3, Math.floor(pos)), fr = pos - i0, R = 1 / (2 * (3 + rs * 20));
        y = 0; const F = v.f;
        for (let k = 0; k < 3; k++) {
          const ff = VOW[i0][k] * (1 - fr) + VOW[i0 + 1][k] * fr, g = Math.tan(PI * ff / SR), h = 1 / (1 + 2 * R * g + g * g);
          const hp = (x - (2 * R + g) * F[2 * k] - F[2 * k + 1]) * h, v1 = g * hp, bp = v1 + F[2 * k]; F[2 * k] = bp + v1;
          const v2 = g * bp, lp = v2 + F[2 * k + 1]; F[2 * k + 1] = lp + v2;
          y += bp * (k === 0 ? 2 : k === 1 ? 1.3 : 0.8) * R * 4;
        }
      } else {
        const g = Math.tan(PI * fc / SR);
        if (flt === 0) {
          const G = g / (1 + g), b = 1 / (1 + g), k = rs * 4.25, G2 = G * G;
          const S = (G2 * G * v.s1 + G2 * v.s2 + G * v.s3 + v.s4) * b;
          const u = th((x - k * S) / (1 + k * G2 * G2));
          let q = (u - v.s1) * G; const y1 = q + v.s1; v.s1 = y1 + q;
          q = (y1 - v.s2) * G; const y2 = q + v.s2; v.s2 = y2 + q;
          q = (y2 - v.s3) * G; const y3 = q + v.s3; v.s3 = y3 + q;
          q = (y3 - v.s4) * G; const y4 = q + v.s4; v.s4 = y4 + q;
          y = ft === 0 ? y4 : ft === 1 ? u - 4 * y1 + 6 * y2 - 4 * y3 + y4 : 4 * (y2 - 2 * y3 + y4);
        } else if (flt === 2) {
          const G = g / (1 + g), b = 1 / (1 + g), k = rs * 8.6, G2 = G * G;
          const S = (G2 * v.s1 + G * v.s2 + v.s3) * b;
          const u = th((x - k * S) / (1 + k * G2 * G) * 1.3) / 1.3;
          let q = (u - v.s1) * G; const y1 = q + v.s1; v.s1 = th(y1 + q);
          q = (y1 - v.s2) * G; const y2 = q + v.s2; v.s2 = y2 + q;
          q = (y2 - v.s3) * G; const y3 = q + v.s3; v.s3 = y3 + q;
          y = ft === 0 ? y3 : ft === 1 ? u - 3 * y1 + 3 * y2 - y3 : 2 * (y1 - y2);
        } else {
          const sk = flt === 3, R = 1 - rs * (sk ? 1.06 : 1.02), h = 1 / (1 + 2 * R * g + g * g);
          let hp = ((sk ? x * 1.5 : x) - (2 * R + g) * v.s1 - v.s2) * h;
          if (sk) hp = hp > 0 ? hp / (1 + hp * 0.6) : hp / (1 - hp * 0.25);
          const v1 = g * hp, bp = v1 + v.s1; v.s1 = th((bp + v1) * 0.5) * 2;
          const v2 = g * bp, lp = v2 + v.s2; v.s2 = lp + v2;
          y = ft === 0 ? lp : ft === 1 ? hp : bp;
        }
      }
      y *= post;
      let a;
      if (c.vca) { v.gA += ((v.gate ? 1 : 0) - v.gA) * c.gk; a = v.gA; } else a = ev[1];
      y = th(y * a * amp0 * vsat) / vsat;
      bL[o + i] += y * gL; bR[o + i] += y * gR;
    }
    if (!v.gate && (c.vca ? v.gA < 1e-4 : es[1] === 0)) { v.on = false; v.tag = -1; }
  }
  flushRec() {
    if (this.rL && this.ri) this.post({ t: 'rec', l: this.rL.slice(0, this.ri), r: this.rR.slice(0, this.ri), end: !this.rec });
    else if (!this.rec) this.post({ t: 'rec', end: true });
    this.ri = 0;
  }
  process(inp, outs) {
    const out = outs[0], L = out[0], R = out[1] || out[0], N = L.length;
    if (!this.ready) return true;
    if (this.dirty) this.cache();
    const bL = this.bL, bR = this.bR;
    for (let i = 0; i < N; i++) { bL[i] = 0; bR[i] = 0; }
    for (let o = 0; o < N; o += CR) {
      const n = Math.min(CR, N - o);
      this.events(); this.gctl();
      for (const v of this.V) if (v.on) { this.vctl(v); this.vren(v, o, n); }
      this.clk += n; this.loopAdv(n);
    }
    this.fx.run(bL, bR, N, this.gd);
    let pl = this.pkL, pr = this.pkR;
    for (let i = 0; i < N; i++) {
      const l = bL[i], r = bR[i]; L[i] = l; if (R !== L) R[i] = r;
      const al = l < 0 ? -l : l, ar = r < 0 ? -r : r; if (al > pl) pl = al; if (ar > pr) pr = ar;
      if (this.rec) { this.rL[this.ri] = l; this.rR[this.ri] = r; if (++this.ri >= this.rL.length) { this.flushRec(); this.rL = new Float32Array(16384); this.rR = new Float32Array(16384); } }
    }
    this.pkL = pl; this.pkR = pr; this.mt += N;
    if (this.mt >= 2048) {
      let nv = 0; for (const v of this.V) if (v.on) nv++;
      const lp = this.lp;
      this.post({ t: 'm', l: pl, r: pr, nv, lp: lp.st ? lp.pos / lp.len : 0 });
      this.mt = 0; this.pkL = 0; this.pkR = 0;
    }
    return true;
  }
}
registerProcessor('pierro', Pierro);
