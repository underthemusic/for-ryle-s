/* =========================================================
   Robiya — tug'ilgan kun tabriknomasi (faqat HTML/CSS/JS)
   ========================================================= */
(() => {
'use strict';

/* ---------------- SOZLAMALAR ---------------- */
const CONFIG = {
  birth: new Date('2008-12-25T00:00:00+05:00'), // Toshkent vaqti
  from: 'Asadbek',     // imzo: tabrik xati va sevgi izhori ostida chiqadi
  heartBpm: 80,        // o'rtacha yurak urishi / daqiqa
  breathsPerMin: 16,
  dreamsPerNight: 5,
  kmPerDay: 2573600    // Yer orbitasi ~940 mln km / yil
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const pad2 = n => String(n).padStart(2, '0');

/* =========================================================
   TILLAR (o'zbek kirill — lotinchadan avtomatik)
   ========================================================= */
function cyrPart(s) {
  const A = "['ʻʼ‘’`]";
  s = s.replace(new RegExp('O' + A, 'g'), 'Ў').replace(new RegExp('o' + A, 'g'), 'ў')
       .replace(new RegExp('G' + A, 'g'), 'Ғ').replace(new RegExp('g' + A, 'g'), 'ғ');
  const pairs = [['SH','Ш'],['Sh','Ш'],['sh','ш'],['CH','Ч'],['Ch','Ч'],['ch','ч'],
    ['YO','Ё'],['Yo','Ё'],['yo','ё'],['YU','Ю'],['Yu','Ю'],['yu','ю'],
    ['YA','Я'],['Ya','Я'],['ya','я'],['YE','Е'],['Ye','Е'],['ye','е']];
  for (const [a, b] of pairs) s = s.split(a).join(b);
  s = s.replace(/(^|[^\p{L}])E/gu, '$1Э').replace(/(^|[^\p{L}])e/gu, '$1э');
  s = s.replace(new RegExp(A, 'g'), 'ъ');
  const map = {a:'а',b:'б',c:'с',d:'д',e:'е',f:'ф',g:'г',h:'ҳ',i:'и',j:'ж',k:'к',l:'л',m:'м',n:'н',o:'о',
    p:'п',q:'қ',r:'р',s:'с',t:'т',u:'у',v:'в',w:'в',x:'х',y:'й',z:'з'};
  return s.replace(/[A-Za-z]/g, ch => {
    const lo = ch.toLowerCase(), c = map[lo] || ch;
    return ch === lo ? c : c.toUpperCase();
  });
}
const toCyr = str => str.split(/(\{\w+\})/).map(p => /^\{\w+\}$/.test(p) ? p : cyrPart(p)).join('');
function deepMap(o, f) {
  if (typeof o === 'string') return f(o);
  if (Array.isArray(o)) return o.map(x => deepMap(x, f));
  if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = deepMap(o[k], f); return r; }
  return o;
}
const DICT = Object.assign({}, window.I18N, { uzc: deepMap(window.I18N.uz, toCyr) });
const LANGS = ['uz', 'uzc', 'ru', 'en', 'fr'];
let lang = localStorage.getItem('robiya-lang');
if (!LANGS.includes(lang)) lang = 'uz';
const L = () => DICT[lang];
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));

function fmt(n) {
  const s = String(Math.floor(n));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'en' ? ',' : ' ');
}

/* =========================================================
   MUSIQA — Web Audio orqali sintez qilingan (fayl kerak emas)
   ========================================================= */
const Music = (() => {
  let ctx = null, master, bus, duckG, cur = null;
  let muted = localStorage.getItem('robiya-muted') === '1';
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function impulse(sec, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * sec), b = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }
  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(ctx.destination);
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(comp);
      duckG = ctx.createGain(); duckG.connect(master);
      bus = ctx.createGain();
      const dry = ctx.createGain(); dry.gain.value = 0.85;
      const wet = ctx.createGain(); wet.gain.value = 0.55;
      const rev = ctx.createConvolver(); rev.buffer = impulse(3.6, 2.6);
      bus.connect(dry); dry.connect(duckG);
      bus.connect(rev); rev.connect(wet); wet.connect(duckG);
      document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) ctx.suspend(); else ctx.resume();
      });
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  /* --- cholg'ular --- */
  function box(dest, t, m, dur, v) {           // musiqa qutisi (music box)
    const f = mtof(m), g = ctx.createGain();
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 4.02;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.3, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
    const end = t + Math.max(1.4, dur * 1.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o1.start(t); o2.start(t); o1.stop(end + 0.05); o2.stop(t + 0.3);
  }
  function piano(dest, t, m, dur, v) {          // yumshoq fortepiano
    const f = mtof(m), out = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(350, f * 1.6), t + 1.6);
    const end = t + dur + 2.4;
    [[1, 1, 'triangle'], [2, 0.42, 'sine'], [3, 0.16, 'sine'], [4, 0.08, 'sine']].forEach(([h, a, type]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f * h * (h > 1 ? 1 + 0.0007 * h : 1);
      g.gain.value = a; o.connect(g); g.connect(lp); o.start(t); o.stop(end + 0.05);
    });
    lp.connect(out); out.connect(dest);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(v, t + 0.01);
    out.gain.exponentialRampToValueAtTime(v * 0.32, t + 0.5);
    out.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  function pad(dest, t, ms, dur, v) {           // iliq fon akkordi
    const out = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 950; lp.connect(out); out.connect(dest);
    const end = t + dur + 2;
    ms.forEach(m => [-7, 7].forEach(det => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(end + 0.05);
    }));
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(v, t + 1.3);
    out.gain.setValueAtTime(v, t + dur);
    out.gain.linearRampToValueAtTime(0.0001, end);
  }

  /* --- treklar --- */
  const tri = (r, minor) => [r, r + (minor ? 3 : 4), r + 7];
  function buildAmbient() {               // sahifalar uchun — sehrli musiqa qutisi, 3/4
    const chords = [[53, 0], [50, 1], [46, 0], [48, 0]];  // F Dm Bb C
    const mel = [
      [[72, 1.5], [74, .5], [72, 1]], [[69, 2], [65, 1]], [[70, 1.5], [72, .5], [74, 1]], [[72, 3]],
      [[77, 1.5], [76, .5], [74, 1]], [[74, 1], [72, 1], [69, 1]], [[70, 1], [74, 1], [72, 1]], [[67, 1.5], [69, .5], [67, 1]]
    ];
    const ev = [];
    for (let bar = 0; bar < 8; bar++) {
      const [r, mi] = chords[bar % 4], t0 = bar * 3, third = mi ? 15 : 16;
      [0, 7, 12, third, 19, 12].forEach((iv, k) => ev.push({ t: t0 + k * 0.5, d: 0.5, m: r + iv, v: 0.06, i: 'box' }));
      ev.push({ t: t0, d: 3, ms: tri(r + 12, mi), v: 0.03, i: 'pad' });
      let mt = t0;
      mel[bar].forEach(([m, d]) => { ev.push({ t: mt, d, m: m + 12, v: 0.15, i: 'box' }); mt += d; });
    }
    ev.sort((a, b) => a.t - b.t);
    return { name: 'ambient', bpm: 72, len: 24, loop: true, events: ev };
  }
  function buildRomantic() {              // sevgi sahifalari — sekin, nozik romantik vals (Re major, 3/4)
    // [ildiz, arpedjio oraliqlari, akkord tovushlari]
    const MAJ7 = [0, 7, 11, 16, 19, 16], MIN7 = [0, 7, 10, 15, 19, 15], SUS = [0, 7, 12, 14, 19, 16], DOM7 = [0, 7, 10, 16, 19, 16];
    const D = [50, MAJ7, [0, 4, 7, 11]], Bm = [47, MIN7, [0, 3, 7, 10]], G = [43, MAJ7, [0, 4, 7, 11]], A = [45, SUS, [0, 4, 7]],
          Fm = [42, MIN7, [0, 3, 7, 10]], Em = [40, MIN7, [0, 3, 7, 10]], A7 = [45, DOM7, [0, 4, 7, 10]];
    const prog = [D, Bm, G, A, D, Fm, G, A, Bm, Fm, G, D, Em, A7, D, D];
    const mel = [
      [[78, 2], [76, .5], [74, .5]], [[74, 1.5], [73, .5], [74, 1]], [[71, 1], [74, 1], [79, 1]], [[78, 2], [76, 1]],
      [[81, 2], [79, .5], [78, .5]], [[76, 1.5], [78, .5], [81, 1]], [[83, 2], [81, .5], [79, .5]], [[78, 3]],
      [[78, 1], [81, 1], [86, 1]], [[85, 2], [81, 1]], [[83, 1.5], [81, .5], [79, 1]], [[78, 2], [74, 1]],
      [[79, 1], [78, 1], [76, 1]], [[76, 1.5], [73, .5], [76, 1]], [[74, 3]], [[69, 1], [74, 2]]
    ];
    const ev = [];
    prog.forEach(([r, arp, tones], bar) => {
      const t0 = bar * 3, climax = bar >= 8 && bar < 12;
      arp.forEach((iv, k) => ev.push({ t: t0 + k * .5, d: .5, m: r + iv, v: (k === 0 ? .12 : .085) * (climax ? 1.15 : 1), i: 'piano' }));
      ev.push({ t: t0, d: 3, m: r - 12, v: .12, i: 'piano' });                       // chuqur bas
      ev.push({ t: t0, d: 3, ms: tones.map(x => r + 12 + x), v: climax ? .04 : .028, i: 'pad' }); // iliq "torli" fon
      let mt = t0;
      mel[bar].forEach(([m, d]) => {
        ev.push({ t: mt, d, m, v: climax ? .3 : .25, i: 'piano' });
        if (bar >= 8) ev.push({ t: mt, d, m: m + 12, v: .04, i: 'box' });           // ikkinchi yarmida qo'ng'iroqcha jarangi
        mt += d;
      });
    });
    ev.sort((a, b) => a.t - b.t);
    return { name: 'romantic', bpm: 56, len: 48, loop: true, events: ev };
  }
  function buildHB() {                    // "Happy Birthday" — sham o'chganda
    const mel = [[67,0,.75],[67,.75,.25],[69,1,1],[67,2,1],[72,3,1],[71,4,2],
      [67,6,.75],[67,6.75,.25],[69,7,1],[67,8,1],[74,9,1],[72,10,2],
      [67,12,.75],[67,12.75,.25],[79,13,1],[76,14,1],[72,15,1],[71,16,1],[69,17,1],
      [77,18,.75],[77,18.75,.25],[76,19,1],[72,20,1],[74,21,1],[72,22,2.5]];
    const ev = [];
    mel.forEach(([m, t, d]) => { ev.push({ t, d, m: m + 12, v: 0.2, i: 'box' }); ev.push({ t, d, m, v: 0.1, i: 'piano' }); });
    [[1,48,3],[4,43,3],[7,43,3],[10,48,3],[13,48,2],[15,41,3],[18,48,2],[20,43,2],[22,48,3]].forEach(([t, r, d]) => {
      ev.push({ t, d, ms: tri(r + 12, 0), v: 0.035, i: 'pad' });
      ev.push({ t, d, m: r - 12, v: 0.1, i: 'piano' });
    });
    ev.sort((a, b) => a.t - b.t);
    return { name: 'hb', bpm: 100, len: 26, loop: false, events: ev };
  }
  const TRACKS = { ambient: buildAmbient(), romantic: buildRomantic(), hb: buildHB() };

  /* --- rejalashtiruvchi --- */
  function fire(e, t, st) {
    const d = e.d * st.spb;
    if (e.i === 'box') box(st.g, t, e.m, d, e.v);
    else if (e.i === 'piano') piano(st.g, t, e.m, d, e.v);
    else pad(st.g, t, e.ms, d, e.v);
  }
  function sched(st) {
    const ev = st.track.events, ahead = ctx.currentTime + 0.3;
    while (!st.ended) {
      const e = ev[st.idx], t = st.loopStart + e.t * st.spb;
      if (t > ahead) break;
      if (t >= ctx.currentTime - 0.03) fire(e, t, st);
      st.idx++;
      if (st.idx >= ev.length) {
        if (st.track.loop) { st.idx = 0; st.loopStart += st.track.len * st.spb; }
        else {
          st.ended = true; clearInterval(st.timer);
          const ms = (st.loopStart + st.track.len * st.spb - ctx.currentTime) * 1000;
          setTimeout(() => { if (cur === st) { cur = null; st.onEnd && st.onEnd(); } }, Math.max(0, ms));
        }
      }
    }
  }
  function play(name, onEnd) {
    if (!init()) return;
    const track = TRACKS[name];
    if (cur && cur.track === track && !cur.ended) return;
    stop(1.6);
    const g = ctx.createGain(), now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(1, now + 2.2);
    g.connect(bus);
    const st = { track, g, spb: 60 / track.bpm, loopStart: now + 0.25, idx: 0, onEnd, ended: false };
    st.timer = setInterval(() => sched(st), 50);
    sched(st);
    cur = st;
    $('#musicBtn').classList.toggle('playing', !muted);
  }
  function stop(fade = 1.2) {
    if (!cur || !ctx) return;
    const st = cur; cur = null; st.ended = true; clearInterval(st.timer);
    const now = ctx.currentTime, p = st.g.gain;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now); else p.cancelScheduledValues(now);
    p.setTargetAtTime(0, now, fade / 4);
    setTimeout(() => { try { st.g.disconnect(); } catch (e) {} }, (fade + 5) * 1000);
  }
  function setMuted(b) {
    muted = b; localStorage.setItem('robiya-muted', b ? '1' : '0');
    if (ctx) master.gain.setTargetAtTime(b ? 0 : 0.9, ctx.currentTime, 0.15);
    $('#musicBtn').textContent = b ? '🔇' : '🔊';
    $('#musicBtn').classList.toggle('playing', !b && !!cur);
  }
  function duck(on) { if (ctx) duckG.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.12); }
  function puff() {
    if (!ctx) return;
    const t = ctx.currentTime, len = 0.4, b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 0.6; g.gain.value = 0.22;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  function chime(base = 84) {
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 4, 7, 12].forEach((iv, i) => box(bus, t + i * 0.07, base + iv, 0.4, 0.06));
  }
  return {
    init, play, stop, duck, puff, chime, setMuted,
    get muted() { return muted; },
    get current() { return cur ? cur.track.name : null; },
    get started() { return !!ctx; }
  };
})();

/* =========================================================
   FON: yulduzchalar va gulbarglar
   ========================================================= */
const BG = (() => {
  const cv = $('#bg'), cx = cv.getContext('2d');
  let w, h, dpr, stars = [], petals = [];
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1); w = innerWidth; h = innerHeight;
    cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function init() {
    resize(); addEventListener('resize', resize);
    const small = w < 600;
    stars = Array.from({ length: small ? 60 : 110 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + .3, t: Math.random() * 6.3, s: .01 + Math.random() * .03
    }));
    petals = Array.from({ length: small ? 12 : 22 }, () => newPetal(true));
    requestAnimationFrame(loop);
  }
  function newPetal(any) {
    return {
      x: Math.random() * w, y: any ? Math.random() * h : -20, s: 6 + Math.random() * 9,
      vy: .25 + Math.random() * .55, vx: -.2 + Math.random() * .4, rot: Math.random() * 6.3, vr: (Math.random() - .5) * .02,
      sw: Math.random() * 6.3, hue: 330 + Math.random() * 25, a: .25 + Math.random() * .4
    };
  }
  function loop() {
    if (!document.hidden) {
      cx.clearRect(0, 0, w, h);
      for (const s of stars) {
        s.t += s.s;
        const a = .25 + .75 * Math.abs(Math.sin(s.t));
        cx.fillStyle = `rgba(255,235,245,${a * .8})`;
        cx.beginPath(); cx.arc(s.x * w, s.y * h, s.r, 0, 6.283); cx.fill();
      }
      for (const p of petals) {
        p.sw += .012; p.y += p.vy; p.x += p.vx + Math.sin(p.sw) * .4; p.rot += p.vr;
        if (p.y > h + 30) Object.assign(p, newPetal(false));
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
        cx.fillStyle = `hsla(${p.hue},90%,78%,${p.a})`;
        cx.beginPath(); cx.ellipse(0, 0, p.s, p.s * .55, 0, 0, 6.283); cx.fill();
        cx.fillStyle = `hsla(${p.hue},90%,90%,${p.a * .6})`;
        cx.beginPath(); cx.ellipse(-p.s * .25, -p.s * .1, p.s * .4, p.s * .18, 0, 0, 6.283); cx.fill();
        cx.restore();
      }
    }
    requestAnimationFrame(loop);
  }
  return { init };
})();

/* =========================================================
   FX: konfetti, yurakchalar, bosilganda uchqunlar
   ========================================================= */
function heartPath(c, s) { // markazi (0,0) atrofida yurak shakli
  c.beginPath();
  c.moveTo(0, s * .3);
  c.bezierCurveTo(0, 0, -s * .5, -s * .05, -s * .5, s * .28);
  c.bezierCurveTo(-s * .5, s * .58, -s * .1, s * .72, 0, s * .95);
  c.bezierCurveTo(s * .1, s * .72, s * .5, s * .58, s * .5, s * .28);
  c.bezierCurveTo(s * .5, -s * .05, 0, 0, 0, s * .3);
  c.closePath();
}
const FX = (() => {
  const cv = $('#fx'), cx = cv.getContext('2d');
  let w, h, parts = [], running = false;
  const COLORS = ['#ff8fab', '#ffc8d6', '#f7d9a8', '#ffffff', '#ff5d8f', '#d9a066', '#c9a7ff'];
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); w = innerWidth; h = innerHeight;
    cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize(); addEventListener('resize', resize);
  function confetti(x = w / 2, y = h * .42, n = 170) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 10;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6, g: .2, drag: .985, rot: Math.random() * 6, vr: (Math.random() - .5) * .3,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 10, c: COLORS[i % COLORS.length], life: 0, max: 150 + Math.random() * 90,
        type: Math.random() < .3 ? 'heart' : 'rect' });
    }
    run();
  }
  function hearts(n = 30) {
    for (let i = 0; i < n; i++) {
      parts.push({ x: Math.random() * w, y: h + 20 + Math.random() * 100, vx: (Math.random() - .5) * .8, vy: -(1.2 + Math.random() * 2.2), g: -.005, drag: .995,
        rot: (Math.random() - .5) * .5, vr: (Math.random() - .5) * .02, w: 10 + Math.random() * 16, c: COLORS[i % 5], life: 0, max: 380, type: 'heart' });
    }
    run();
  }
  function sparkle(x, y) {
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, g: .03, drag: .96, rot: 0, vr: 0, w: 6 + Math.random() * 7,
        c: COLORS[i % 5], life: 0, max: 50 + Math.random() * 30, type: Math.random() < .5 ? 'heart' : 'dot' });
    }
    run();
  }
  function run() { if (!running) { running = true; requestAnimationFrame(step); } }
  function step() {
    cx.clearRect(0, 0, w, h);
    parts = parts.filter(p => p.life < p.max && p.y < h + 140 && p.y > -140);
    for (const p of parts) {
      p.life++; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      cx.save(); cx.globalAlpha = Math.min(1, (p.max - p.life) / 40); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      if (p.type === 'heart') { cx.translate(0, -p.w / 2); heartPath(cx, p.w); cx.fill(); }
      else if (p.type === 'dot') { cx.beginPath(); cx.arc(0, 0, p.w / 3, 0, 6.283); cx.fill(); }
      else cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * (.35 + .65 * Math.abs(Math.sin(p.life * .1))));
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(step);
    else { running = false; cx.clearRect(0, 0, w, h); }
  }
  return { confetti, hearts, sparkle };
})();


/* =========================================================
   YAKUNIY SAHIFA FONI: suzib ko'tariladigan yurakchalar
   ========================================================= */
function makeHeartsBG(cv) {
  const cx = cv.getContext('2d');
  let w, h, raf = null, hearts = [], glints = [], last = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); w = innerWidth; h = innerHeight;
    cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function spawn(anyY) {
    hearts.push({ x: Math.random() * w, y: anyY ? Math.random() * h : h + 30, s: 10 + Math.random() * 22,
      v: .35 + Math.random() * .8, sw: Math.random() * 6.3, swA: 8 + Math.random() * 18,
      rot: (Math.random() - .5) * .5, hue: 335 + Math.random() * 25, l: 70 + Math.random() * 15, a: .25 + Math.random() * .45 });
  }
  function loop(ts) {
    cx.clearRect(0, 0, w, h);
    if (ts - last > 380) { last = ts; spawn(false); }
    hearts = hearts.filter(p => p.y > -60);
    for (const p of hearts) {
      p.y -= p.v; p.sw += .015;
      cx.save(); cx.translate(p.x + Math.sin(p.sw) * p.swA, p.y); cx.rotate(p.rot + Math.sin(p.sw) * .15);
      cx.globalAlpha = p.a * Math.min(1, p.y / (h * .25));
      cx.fillStyle = `hsl(${p.hue},95%,${p.l}%)`;
      cx.translate(0, -p.s / 2); heartPath(cx, p.s); cx.fill(); cx.restore();
    }
    if (Math.random() < .25) glints.push({ x: Math.random() * w, y: Math.random() * h, t: 0 });
    glints = glints.filter(g => g.t < 1);
    for (const g of glints) {
      g.t += .02;
      const a = Math.sin(g.t * Math.PI), r = 1.5 + a * 1.5;
      cx.fillStyle = `rgba(255,240,245,${a * .8})`;
      cx.beginPath(); cx.arc(g.x, g.y, r, 0, 6.283); cx.fill();
    }
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (raf) return;
    resize(); hearts = []; for (let i = 0; i < 16; i++) spawn(true);
    raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); raf = null; if (w) cx.clearRect(0, 0, w, h); }
  addEventListener('resize', () => { if (raf) resize(); });
  return { start, stop };
}
const LoveBG = makeHeartsBG($('#heartCanvas'));
const AskBG = makeHeartsBG($('#askCanvas'));

/* =========================================================
   SAHIFALAR VA NAVIGATSIYA
   ========================================================= */
const pages = $$('.page');
const pageIndex = id => pages.findIndex(p => p.id === id);
const SECRET = pageIndex('p-secret');
let cur = 0;

const dotsEl = $('#dots');
pages.forEach((p, i) => {
  if (i === 0) return;
  const b = document.createElement('button');
  b.className = 'dot' + (i === SECRET ? ' lock' : '');
  b.setAttribute('aria-label', 'page ' + i);
  b.addEventListener('click', () => go(i));
  dotsEl.appendChild(b);
});

function go(i) {
  if (sirrLocked && i > SECRET) i = SECRET;   // 27-dekabrgacha qulfdan nariga o'tib bo'lmaydi
  if (i < 0 || i >= pages.length || i === cur) return;
  onLeave(cur);
  pages[cur].classList.remove('active', 'in');
  cur = i;
  const p = pages[i];
  p.classList.add('active');
  p.scrollTop = 0;
  void p.offsetWidth;
  p.classList.add('in');
  updatePager();
  onEnter(i);
}
function updatePager() {
  $('#pager').classList.toggle('hidden', cur === 0);
  $$('.dot', dotsEl).forEach((d, k) => d.classList.toggle('on', k + 1 === cur));
  $('#prevBtn').disabled = cur <= 1;
  $('#nextBtn').disabled = cur >= (sirrLocked ? SECRET : pages.length - 1);
  $$('.dot', dotsEl).forEach((d, k) => d.classList.toggle('shut', sirrLocked && k + 1 > SECRET));
}
function onEnter(i) {
  const id = pages[i].id;
  if (Music.started) {
    if ((id === 'p-secret' && loveOpened) || id === 'p-ask' || id === 'p-sirr') Music.play('romantic');
    else if (i > 0 && id !== 'p-secret' && id !== 'p-sirr' && Music.current !== 'ambient' && Music.current !== 'hb') Music.play('ambient');
  }
  if (id === 'p-numbers') statsEnter = performance.now();
  if (id === 'p-letter') enterLetter();
  if (id === 'p-secret') LoveBG.start();
  if (id === 'p-ask') AskBG.start();
}
function onLeave(i) {
  const id = pages[i].id;
  if (id === 'p-cake') { Mic.stop(); blowToken++; }
  if (id === 'p-letter') leaveLetter();
  if (id === 'p-secret') LoveBG.stop();
  if (id === 'p-ask') { AskBG.stop(); resetNo(); }
}

$('#prevBtn').addEventListener('click', () => go(cur - 1));
$('#nextBtn').addEventListener('click', () => go(cur + 1));
document.addEventListener('click', e => { if (e.target.closest('[data-next]')) go(cur + 1); });
addEventListener('keydown', e => {
  if (cur === 0) return;
  if (e.key === 'ArrowRight') go(cur + 1);
  if (e.key === 'ArrowLeft') go(cur - 1);
});
(() => { // surish (swipe)
  let sx = 0, sy = 0, st = 0;
  const book = $('#book');
  book.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  book.addEventListener('touchend', e => {
    if (cur === 0) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st < 700 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) go(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();

// bosilgan joyda uchqunlar
document.addEventListener('pointerdown', e => {
  if (e.target.closest('button, .card, .candle, .lang, .paper')) return;
  FX.sparkle(e.clientX, e.clientY);
});

/* ---------------- MUQOVA ---------------- */
let opened = false;
function openLetter() {
  if (opened) return;
  opened = true;
  Music.init();
  Music.play('ambient');
  Music.chime(79);
  $('#envelope').classList.add('open');
  setTimeout(() => FX.hearts(18), 900);
  setTimeout(() => { if (isLocked()) showLock(); else go(1); }, 2600);
}
$('#openBtn').addEventListener('click', openLetter);
$('#envelope').addEventListener('click', openLetter);
$('#musicBtn').addEventListener('click', () => {
  if (!Music.started) { Music.setMuted(false); return; }
  Music.setMuted(!Music.muted);
});

/* ---------------- 1. TABRIK + SANOQ ---------------- */
function renderName() {
  const el = $('#nameEl');
  el.innerHTML = '';
  Array.from(L().name).forEach((ch, i) => {
    const s = document.createElement('span');
    s.textContent = ch; s.style.setProperty('--i', i);
    el.appendChild(s);
  });
}
const bdayTs = y => Date.UTC(y, 11, 24, 19, 0, 0); // 25-dekabr 00:00 (UTC+5)
function ageInfo(now) {
  const y = new Date(now + 5 * 3600e3).getUTCFullYear(), b = bdayTs(y);
  if (now < b) {
    if (b - now > 180 * 864e5) return { state: 'after', age: y - 1 - 2008 };
    return { state: 'before', turning: y - 2008, diff: b - now, prev: bdayTs(y - 1), next: b };
  }
  if (now < b + 864e5) return { state: 'today', age: y - 2008 };
  return { state: 'after', age: y - 2008 };
}
function setNum(id, v) {
  const el = $(id);
  if (el.textContent === v) return;
  el.textContent = v;
  el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
}
function renderCountdown(now) {
  const a = ageInfo(now), box = $('#countdown'), t = $('#cdTitle');
  $('#ageNum').textContent = a.state === 'before' ? a.turning : a.age;
  if (a.state === 'before') {
    box.classList.remove('done');
    t.classList.remove('big');
    t.textContent = L().cdTitle;
    const s = Math.floor(a.diff / 1000);
    setNum('#cdD', String(Math.floor(s / 86400)));
    setNum('#cdH', pad2(Math.floor(s % 86400 / 3600)));
    setNum('#cdM', pad2(Math.floor(s % 3600 / 60)));
    setNum('#cdS', pad2(s % 60));
    const prog = (now - a.prev) / (a.next - a.prev);
    $('#cdBar').style.width = (prog * 100).toFixed(2) + '%';
  } else {
    box.classList.add('done');
    t.classList.add('big');
    t.textContent = a.state === 'today' ? L().cdToday : fill(L().cdAfter, { n: a.age });
  }
}
function renderUnits() { $$('[data-u]').forEach(el => { el.textContent = L().units[el.dataset.u]; }); }

/* ---------------- 1.5 TABRIK XATI (avtomatik yoziladi) ---------------- */
let letterState = 'idle', letterToken = 0; // idle | typing | done
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function letterClass(i, n) { return i === 0 ? 'greet' : (i === n - 1 ? 'last' : ''); }
function renderLetterSign() {
  $('#letterSignPre').textContent = L().letterSign;
  $('#letterSignName').textContent = CONFIG.from;
}
function showLetterFull() {
  letterToken++;
  letterState = 'done';
  const paras = L().letter;
  $('#letterBody').innerHTML = paras.map((t, i) => `<p class="${letterClass(i, paras.length)}">${esc(t)}</p>`).join('');
  renderLetterSign();
  $('#letterSignBox').classList.add('show');
  $('#letterHint').textContent = '';
  $('#letterNext').classList.add('show');
}
async function typeLetter() {
  const my = ++letterToken;
  letterState = 'typing';
  const body = $('#letterBody'), page = $('#p-letter');
  body.innerHTML = '';
  $('#letterSignBox').classList.remove('show');
  $('#letterNext').classList.remove('show');
  $('#letterHint').textContent = L().letterWriting;
  renderLetterSign();
  await wait(1100);
  const paras = L().letter;
  for (let i = 0; i < paras.length; i++) {
    if (my !== letterToken) return;
    const p = document.createElement('p');
    p.className = letterClass(i, paras.length);
    body.appendChild(p);
    const chars = Array.from(paras[i]);
    for (let k = 1; k <= chars.length; k++) {
      if (my !== letterToken) return;
      p.innerHTML = esc(chars.slice(0, k).join('')) + '<span class="cur"></span>';
      if (k % 6 === 0) {
        const r = p.getBoundingClientRect();
        if (r.bottom > innerHeight - 120) page.scrollTop += r.bottom - innerHeight + 140;
      }
      const ch = chars[k - 1];
      await wait(i === 0 ? 70 : (/[.!?…]/.test(ch) ? 260 : (/[,—]/.test(ch) ? 140 : 32)));
    }
    p.textContent = paras[i];
    await wait(i === 0 ? 500 : 380);
  }
  if (my !== letterToken) return;
  showLetterFull();
  Music.chime(84);
  FX.sparkle(innerWidth / 2, innerHeight * .7);
}
function enterLetter() {
  if (letterState === 'done') showLetterFull();
  else typeLetter();
}
function leaveLetter() {
  if (letterState === 'typing') { letterToken++; letterState = 'idle'; }
}
$('#paper').addEventListener('click', () => { if (letterState === 'typing') showLetterFull(); });

/* ---------------- 2. RAQAMLAR ---------------- */
const DAY = 864e5;
function countSeason(month, day, fromYear) {
  const now = new Date(); let n = 0;
  for (let y = fromYear; y <= now.getFullYear(); y++) if (new Date(y, month, day) <= now) n++;
  return n;
}
const STATS = [
  { k: 'beats',    ic: '❤️', f: ms => ms / 6e4 * CONFIG.heartBpm, cls: 'beat' },
  { k: 'springs',  ic: '🌸', f: () => countSeason(2, 1, 2009) },
  { k: 'breaths',  ic: '🌬️', f: ms => ms / 6e4 * CONFIG.breathsPerMin },
  { k: 'sunrises', ic: '🌅', f: ms => ms / DAY },
  { k: 'moons',    ic: '🌕', f: ms => ms / DAY / 29.530588 },
  { k: 'km',       ic: '🌍', f: ms => ms / DAY * CONFIG.kmPerDay },
  { k: 'dreams',   ic: '💭', f: ms => Math.floor(ms / DAY) * CONFIG.dreamsPerNight },
  { k: 'winters',  ic: '❄️', f: () => countSeason(11, 1, 2008) },
  { k: 'summers',  ic: '☀️', f: () => countSeason(5, 1, 2009) },
  { k: 'hours',    ic: '⏰', f: ms => ms / 36e5 },
  { k: 'minutes',  ic: '⏳', f: ms => ms / 6e4 },
  { k: 'seconds',  ic: '✨', f: ms => ms / 1e3 }
];
let statsEnter = 0;
function buildStats() {
  $('#stats').innerHTML = STATS.map((s, i) =>
    `<div class="stat" style="--i:${i}"><span class="ic ${s.cls || ''}">${s.ic}</span><span class="val" data-v="${s.k}">0</span><span class="lbl" data-l="${s.k}"></span></div>`
  ).join('');
}
function renderStatLabels() { $$('[data-l]').forEach(el => { el.textContent = L().stats[el.dataset.l]; }); }
const easeOut = x => 1 - Math.pow(1 - x, 3);
function tick() {
  const now = Date.now(), ms = now - CONFIG.birth.getTime();
  if (lockShown) tickLock(now);
  if (sirrLocked) tickSirr(now);
  const id = pages[cur].id;
  if (id === 'p-greet') renderCountdown(now);
  if (id === 'p-numbers') {
    const k = easeOut(Math.min(1, (performance.now() - statsEnter) / 2400));
    $('#daysBig').textContent = fmt(Math.floor(ms / DAY) * k);
    STATS.forEach(s => { $(`[data-v="${s.k}"]`).textContent = fmt(s.f(ms) * k); });
  }
}
setInterval(tick, 125);

/* ---------------- 3. TIMELINE ---------------- */
function renderTimeline() {
  const items = L().timeline;
  $('#timeline').innerHTML = items.map(([yr, txt], i) =>
    `<div class="tl ${i === items.length - 1 ? 'last' : ''}" style="--i:${i}"><span class="yr">${yr}</span><p>${txt}</p></div>`).join('');
}

/* ---------------- 4. TILAKLAR ---------------- */
const WISH_ICONS = ['🍀', '🌙', '😊', '🌿', '⭐', '💗'];
function buildCards() {
  $('#cards').innerHTML = WISH_ICONS.map((ic, i) =>
    `<div class="card ${i === 5 ? 'love' : ''}" style="--i:${i}"><div class="inner">
      <div class="face front"><span class="ic">${ic}</span><h3 class="script" data-wt="${i}"></h3><small>✦ ✦ ✦</small></div>
      <div class="face back"><p data-wb="${i}"></p></div></div></div>`).join('');
  $$('.card').forEach(c => c.addEventListener('click', e => {
    c.classList.toggle('flip');
    if (c.classList.contains('flip')) {
      Music.chime(c.classList.contains('love') ? 88 : 84);
      FX.sparkle(e.clientX, e.clientY);
    }
  }));
}
function renderCards() {
  L().wishes.forEach(([t, b], i) => { $(`[data-wt="${i}"]`).textContent = t; $(`[data-wb="${i}"]`).textContent = b; });
}

/* ---------------- 5. TORT ---------------- */
const N_CANDLES = 18;
const CANDLE_COLORS = ['#ff8fab', '#f7c58f', '#c9a7ff', '#8fd3ff'];
let lit = 0, cakeState = 'tap', blowToken = 0; // tap | calib | listening | denied | blowing | done
function buildCandles() {
  const box = $('#candles');
  box.innerHTML = '';
  for (let i = 0; i < N_CANDLES; i++) {
    const a = (i / N_CANDLES) * Math.PI * 2 + .17;
    const x = 50 + 46 * Math.cos(a), y = 50 + 42 * Math.sin(a);
    const c = document.createElement('div');
    c.className = 'candle';
    c.style.left = x + '%'; c.style.top = y + '%'; c.style.zIndex = Math.round(y);
    c.style.setProperty('--h', (26 + (i % 3) * 5) + 'px');
    c.style.setProperty('--c', CANDLE_COLORS[i % 4]);
    c.innerHTML = '<i class="flame"></i><i class="smoke"></i>';
    c.addEventListener('click', () => blowOut(c));
    box.appendChild(c);
  }
  lit = N_CANDLES;
  $('#cake').classList.remove('done');
}
function blowOut(c) {
  if (!c || c.classList.contains('out') || lit <= 0) return;
  c.classList.add('out');
  lit--;
  Music.puff();
  if (lit === 0) celebrate();
  else renderCakeStatus();
}
function extinguishOne() {
  const left = $$('.candle:not(.out)');
  if (left.length) blowOut(left[Math.floor(Math.random() * left.length)]);
}
async function blowAll() {
  if (lit === 0) return;
  Mic.stop();
  const my = ++blowToken;
  $('#blowAllBtn').classList.add('hidden');
  $('#micBtn').classList.add('hidden');
  $('#cake').style.setProperty('--wind', .9);
  // shamlar chapdan o'ngga, xuddi shamol kabi o'chadi
  const order = $$('.candle:not(.out)').sort((a, b) => parseFloat(a.style.left) - parseFloat(b.style.left));
  for (const c of order) {
    if (my !== blowToken) return;
    blowOut(c);
    await wait(70);
  }
  $('#cake').style.setProperty('--wind', 0);
}
function renderCakeStatus() {
  const el = $('#cakeStatus'), D = L();
  let txt;
  if (cakeState === 'done') txt = D.cakeDone;
  else if (cakeState === 'calib') txt = D.micCalib;
  else if (cakeState === 'listening') txt = D.micListening;
  else if (cakeState === 'denied') txt = D.micDenied;
  else txt = D.tapHint;
  if (cakeState !== 'done' && lit < N_CANDLES) txt += ' · ' + fill(D.candlesLeft, { n: lit });
  el.textContent = txt;
}
function celebrate() {
  cakeState = 'done';
  Mic.stop();
  renderCakeStatus();
  $('#cake').classList.add('done');
  $('#cake').style.setProperty('--wind', 0);
  $('#micBtn').classList.add('hidden');
  $('#blowAllBtn').classList.add('hidden');
  $('#relightBtn').classList.remove('hidden');
  $('#cakeNext').classList.remove('hidden');
  const r = $('#cake').getBoundingClientRect();
  FX.confetti(r.left + r.width / 2, r.top + 10, 200);
  setTimeout(() => FX.confetti(innerWidth * .2, innerHeight * .5, 80), 400);
  setTimeout(() => FX.confetti(innerWidth * .8, innerHeight * .5, 80), 700);
  if (Music.started) Music.play('hb', () => { if (pages[cur].id !== 'p-secret') Music.play('ambient'); });
}
$('#relightBtn').addEventListener('click', () => {
  blowToken++;
  buildCandles();
  cakeState = 'tap';
  $('#relightBtn').classList.add('hidden');
  $('#micBtn').classList.remove('hidden');
  $('#blowAllBtn').classList.remove('hidden');
  renderCakeStatus();
});
$('#micBtn').addEventListener('click', () => Mic.start());
$('#blowAllBtn').addEventListener('click', () => { Music.init(); blowAll(); });

/* Mikrofon orqali puflashni aniqlash */
const Mic = (() => {
  let stream = null, mctx = null, an = null, data = null, raf = null, active = false;
  let base = null, samples = [], calibUntil = 0, strong = 0, acc = 0, last = 0;
  function denied() {
    cakeState = 'denied'; renderCakeStatus();
    $('#micBtn').classList.add('hidden');
  }
  async function start() {
    if (active || lit === 0) return;
    Music.init();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return denied();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { return denied(); }
    if (pages[cur].id !== 'p-cake' || lit === 0) { stream.getTracks().forEach(t => t.stop()); stream = null; return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    mctx = new AC();
    const src = mctx.createMediaStreamSource(stream);
    an = mctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .3;
    src.connect(an);
    data = new Uint8Array(an.frequencyBinCount);
    active = true; base = null; samples = []; strong = 0; acc = 0;
    last = performance.now(); calibUntil = last + 800;
    Music.duck(true);
    cakeState = 'calib'; renderCakeStatus();
    $('#micBtn').classList.add('hidden');
    $('#micMeter').classList.remove('hidden');
    loop();
  }
  function band(f1, f2) {
    const hz = mctx.sampleRate / an.fftSize;
    const a = Math.max(1, Math.floor(f1 / hz)), b = Math.min(data.length - 1, Math.ceil(f2 / hz));
    let s = 0; for (let i = a; i <= b; i++) s += data[i];
    return s / (b - a + 1);
  }
  function loop() {
    if (!active) return;
    an.getByteFrequencyData(data);
    const low = band(60, 600), high = band(1500, 5000), now = performance.now(), dt = now - last;
    last = now;
    if (now < calibUntil) samples.push([low, high]);
    else {
      if (!base) {
        const n = samples.length || 1;
        base = [samples.reduce((s, x) => s + x[0], 0) / n, samples.reduce((s, x) => s + x[1], 0) / n];
        cakeState = 'listening'; renderCakeStatus();
      }
      const lv = Math.max(0, Math.min(1, (low - base[0]) / 100));
      $('#cake').style.setProperty('--wind', lv.toFixed(3));
      $('#micLevel').style.width = (lv * 100) + '%';
      const blowing = low > base[0] + 35 && low > 60 && high > base[1] + 8;
      strong = blowing ? strong + 1 : Math.max(0, strong - 2);
      if (strong >= 3) {
        acc += dt;
        while (acc >= 110 && lit > 0) { acc -= 110; extinguishOne(); }
      }
    }
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    const was = active;
    active = false;
    cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    if (mctx) { mctx.close(); mctx = null; }
    $('#cake').style.setProperty('--wind', 0);
    $('#micMeter').classList.add('hidden');
    if (was) {
      Music.duck(false);
      if (cakeState !== 'done') { cakeState = 'tap'; $('#micBtn').classList.remove('hidden'); renderCakeStatus(); }
    }
  }
  return { start, stop };
})();

/* ---------------- 6. MAQTOVLAR ---------------- */
function renderCompliments() {
  $('#compl').innerHTML = L().compliments.map((t, i) => `<p style="--i:${i}">${t}</p>`).join('');
}
$('#secretBtn').addEventListener('click', () => go(SECRET));

/* ---------------- 7. SEVGI IZHORI ---------------- */
let loveOpened = false, loveStep = 0;
function renderLove() {
  const el = $('#loveText');
  el.innerHTML = '';
  let i = 0;
  L().love.split(' ').forEach(word => {
    const w = document.createElement('span');
    w.className = 'w';
    Array.from(word).forEach(ch => {
      const s = document.createElement('span');
      s.textContent = ch;
      s.style.setProperty('--i', i++);
      w.appendChild(s);
    });
    i++;
    el.appendChild(w);
  });
  $('#loveSign').textContent = '— ' + CONFIG.from;
}
function renderLoveLines() {
  $('#loveLines').innerHTML = L().loveLines.map((t, i) => `<p class="${i < loveStep ? 'show' : ''}">${esc(t)}</p>`).join('');
}
const softScroll = el => { if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
async function openLove() {
  if (loveOpened) return;
  loveOpened = true;
  Music.init();
  Music.play('romantic');
  const r = $('#bigHeart').getBoundingClientRect();
  FX.confetti(r.left + r.width / 2, r.top + r.height / 2, 120);
  renderLove();
  renderLoveLines();
  $('#loveCard').classList.add('opened');
  await wait(1800);
  const n = L().loveLines.length;
  for (let i = 0; i < n; i++) {
    loveStep = i + 1;
    const p = $$('#loveLines p')[i];
    if (p) { p.classList.add('show'); softScroll(p); }
    await wait(2200 + Math.min(2200, L().loveLines[i].length * 18));
  }
  $('#loveDivider').classList.add('show');
  await wait(700);
  $('#loveText').classList.add('show');
  softScroll($('#loveText'));
  Music.chime(88);
  await wait(1900);
  $('#loveHearts').classList.add('show');
  FX.hearts(20);
  await wait(800);
  $('#loveSign').classList.add('show');
  await wait(1600);
  $('#toAskBtn').classList.add('show');
  softScroll($('#toAskBtn'));
}
$('#bigHeart').addEventListener('click', openLove);
$('#replayBtn').addEventListener('click', () => location.reload());

/* ---------------- 8. SAVOL: "Ha" yoki (qochib ketadigan) "Yo'q" ---------------- */
const NO_MAX = 5;
let noCount = 0, saidYes = false, lastFlee = 0;
const noBtn = $('#noBtn'), yesBtn = $('#yesBtn');
function renderAsk() {
  $('#askQ').innerHTML = L().askQ.split(' ').map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ');
  $('#askSign').textContent = '— ' + CONFIG.from;
  noBtn.textContent = noText();
  $('#askTease').textContent = '';
}
function noText() { // 0 — "Yo'q", keyin hazil yozuvlar aylanib turadi
  const t = L().noTexts;
  return noCount === 0 ? t[0] : t[1 + (noCount - 1) % (t.length - 1)];
}
const hit = (a, b, pad = 16) => !(a.right + pad < b.left || a.left - pad > b.right || a.bottom + pad < b.top || a.top - pad > b.bottom);
function flee(e) {
  if (e && e.cancelable) e.preventDefault();
  if (saidYes || noBtn.classList.contains('gone') || pages[cur].id !== 'p-ask') return;
  const now = performance.now();
  if (now - lastFlee < 320) return;
  lastFlee = now;
  noCount++;
  yesBtn.style.setProperty('--s', Math.min(1.45, 1 + noCount * .07).toFixed(2));
  noBtn.textContent = noText();
  if (!noBtn.classList.contains('flee')) {
    const r0 = noBtn.getBoundingClientRect();
    document.body.appendChild(noBtn);
    noBtn.classList.add('flee');
    noBtn.style.left = r0.left + 'px';
    noBtn.style.top = r0.top + 'px';
    void noBtn.offsetWidth;
  }
  const bw = noBtn.offsetWidth, bh = noBtn.offsetHeight, yr = yesBtn.getBoundingClientRect();
  const px = e && e.clientX != null ? e.clientX : -999, py = e && e.clientY != null ? e.clientY : -999;
  // "Ha" atrofida, karta ichidagi ko'rinib turgan joyda qochib yuradi
  const cr = $('#askCard').getBoundingClientRect();
  const minX = Math.max(10, cr.left + 12), maxX = Math.min(innerWidth - 10, cr.right - 12) - bw;
  const minY = Math.max(70, yr.top - 170), maxY = Math.min(innerHeight - 90, yr.bottom + 170) - bh;
  let x, y, t = 0;
  do {
    x = minX + Math.random() * Math.max(10, maxX - minX);
    y = minY + Math.random() * Math.max(10, maxY - minY);
    t++;
  } while (t < 40 && (Math.hypot(x + bw / 2 - px, y + bh / 2 - py) < 170 ||
    hit({ left: x, top: y, right: x + bw, bottom: y + bh }, yr)));
  noBtn.style.left = x + 'px';
  noBtn.style.top = y + 'px';
  Music.chime(76 + noCount * 2);
}
function resetNo() {
  if (noBtn.classList.contains('flee')) {
    noBtn.classList.remove('flee');
    noBtn.style.left = noBtn.style.top = '';
    $('#askBtns').appendChild(noBtn);
  }
}
// sahifa aylantirilsa, "Yo'q" yana "Ha" yoniga qaytib keladi
$('#p-ask').addEventListener('scroll', () => { if (!saidYes) resetNo(); }, { passive: true });
noBtn.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') flee(e); });
noBtn.addEventListener('pointerdown', flee);
noBtn.addEventListener('touchstart', flee, { passive: false });
noBtn.addEventListener('click', flee);
noBtn.addEventListener('focus', () => flee());
document.addEventListener('pointermove', e => {
  if (pages[cur].id !== 'p-ask' || saidYes || noBtn.classList.contains('gone')) return;
  const r = noBtn.getBoundingClientRect();
  if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < Math.max(70, r.width * .7)) flee(e);
});
yesBtn.addEventListener('click', async () => {
  if (saidYes) return;
  saidYes = true;
  resetNo();
  noBtn.classList.add('gone');
  $('#askCard').classList.add('said-yes');
  Music.chime(84); setTimeout(() => Music.chime(91), 250);
  const r = yesBtn.getBoundingClientRect();
  FX.confetti(innerWidth / 2, r.top || innerHeight / 2, 220);
  setTimeout(() => FX.confetti(innerWidth * .15, innerHeight * .4, 90), 350);
  setTimeout(() => FX.confetti(innerWidth * .85, innerHeight * .4, 90), 650);
  FX.hearts(40);
  softScroll($('#askYes'));
  for (let k = 0; k < 3; k++) { await wait(2600); FX.hearts(22); }
  $('#afterYesBtn').classList.add('show');
});


/* ---------------- QULF: 25-dekabr 00:00 gacha ---------------- */
// O'zingiz oldindan ko'rish uchun manzil oxiriga ?preview qo'shing: index.html?preview
const PREVIEW = new URLSearchParams(location.search).has('preview');
let lockShown = false;
function isLocked() { return !PREVIEW && ageInfo(Date.now()).state === 'before'; }
function showLock() {
  lockShown = true;
  const ls = $('#lockScreen');
  ls.classList.remove('hidden');
  void ls.offsetWidth;
  ls.classList.add('on');
  tickLock(Date.now());
}
function tickLock(now) {
  const a = ageInfo(now);
  if (a.state !== 'before') { unlock(); return; }
  const s = Math.floor(a.diff / 1000);
  setNum('#lsD', String(Math.floor(s / 86400)));
  setNum('#lsH', pad2(Math.floor(s % 86400 / 3600)));
  setNum('#lsM', pad2(Math.floor(s % 3600 / 60)));
  setNum('#lsS', pad2(s % 60));
}
async function unlock() {
  if (!lockShown) return;
  lockShown = false;
  $('#padlock').classList.add('open');
  $('#lsTitle').textContent = L().unlocked;
  Music.chime(84); setTimeout(() => Music.chime(91), 300);
  FX.confetti(innerWidth / 2, innerHeight * .3, 180);
  FX.hearts(24);
  await wait(2200);
  $('#lockScreen').classList.remove('on');
  go(1);
  await wait(1100);
  $('#lockScreen').classList.add('hidden');
}

/* ---------------- 9. IKKIMIZNING SIRIMIZ ---------------- */
// "Sizga yana bir gapim bor"dan keyingi hamma sahifa qulflangan: 27-dekabr 22:00 (Toshkent vaqti)
const SIRR_OPEN_AT = new Date('2026-12-27T22:00:00+05:00').getTime();
let sirrLocked = !PREVIEW && Date.now() < SIRR_OPEN_AT;
$('#p-secret').classList.toggle('locked', sirrLocked);
function tickSirr(now) {
  const left = SIRR_OPEN_AT - now;
  if (left <= 0) { unlockSirr(); return; }
  const s = Math.floor(left / 1000);
  setNum('#slD', String(Math.floor(s / 86400)));
  setNum('#slH', pad2(Math.floor(s % 86400 / 3600)));
  setNum('#slM', pad2(Math.floor(s % 3600 / 60)));
  setNum('#slS', pad2(s % 60));
}
async function unlockSirr() {
  sirrLocked = false;
  updatePager();
  const page = $('#p-secret');
  if (pages[cur] === page) { // sahifada turgan bo'lsa — ochilish animatsiyasi
    ['#slD', '#slH', '#slM', '#slS'].forEach(id => setNum(id, id === '#slD' ? '0' : '00'));
    $('#sirrPadlock').classList.add('open');
    $('#slTitle').textContent = L().unlocked;
    Music.chime(84); setTimeout(() => Music.chime(91), 300);
    FX.confetti(innerWidth / 2, innerHeight * .3, 140);
    FX.hearts(24);
    await wait(2400);
    page.scrollTop = 0;
  }
  page.classList.remove('locked');
}
function renderSirr() {
  $('#sirrBody').innerHTML = L().sirrParas.map((t, i) => `<p style="--i:${i}">${esc(t)}</p>`).join('');
}
$('#promiseBtn').addEventListener('click', () => {
  $('#sirrCard').classList.add('sealed');
  Music.puff();
  setTimeout(() => { Music.chime(88); FX.hearts(26); }, 450);
});
/* =========================================================
   TILNI QO'LLASH
   ========================================================= */
function applyLang() {
  const D = L();
  document.documentElement.lang = lang === 'uzc' ? 'uz-Cyrl' : lang;
  document.body.classList.toggle('cyr', lang === 'ru' || lang === 'uzc');
  $$('[data-i18n]').forEach(el => { el.textContent = D[el.dataset.i18n]; });
  $$('#lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  renderName();
  renderUnits();
  renderStatLabels();
  renderTimeline();
  renderCards();
  renderCompliments();
  renderCakeStatus();
  renderCountdown(Date.now());
  renderLetterSign();
  if (letterState === 'done') showLetterFull();
  else if (letterState === 'typing') typeLetter();
  renderLoveLines();
  renderAsk();
  renderSirr();
  if (loveOpened) {
    renderLove();
    $$('#loveText .w>span').forEach(s => { s.style.animationDelay = '0s'; });
  }
}
$$('#lang button').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.lang === lang) return;
  lang = b.dataset.lang;
  localStorage.setItem('robiya-lang', lang);
  applyLang();
  if (Music.started) Music.chime(91);
}));

/* ---------------- ISHGA TUSHIRISH ---------------- */
buildStats();
buildCards();
buildCandles();
applyLang();
Music.setMuted(Music.muted);
updatePager();
BG.init();
})();
