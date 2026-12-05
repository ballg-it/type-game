'use strict';
/* ================= FX helpers ================= */
function centerOf(el) {
  const a = arena.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height * 0.35 };
}
function fx(cls, text, el, dx = 0, dy = 0) {
  const d = document.createElement('div'), c = centerOf(el);
  d.className = 'fx ' + cls; d.textContent = text;
  d.style.left = (c.x + dx) + 'px'; d.style.top = (c.y + dy) + 'px';
  $('#fx').appendChild(d); setTimeout(() => d.remove(), 950);
}
function spark(el, extra = '') {
  const d = document.createElement('div'), c = centerOf(el);
  d.className = 'spark ' + extra; d.style.left = c.x + 'px'; d.style.top = (c.y + 20) + 'px';
  $('#fx').appendChild(d); setTimeout(() => d.remove(), 350);
}
function anim(el, cls, ms) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  clearTimeout(el['_t' + cls]); el['_t' + cls] = setTimeout(() => el.classList.remove(cls), ms);
}
function hitstop(ms) { S.freeze = Math.max(S.freeze, ms); }
let shakeT;
function shake(lvl = 1) {
  const n = Math.max(1, Math.min(3, lvl | 0));
  const cls = 'shake' + n;
  const ms = n >= 3 ? 420 : n === 2 ? 360 : 300;
  arena.classList.remove('shake', 'shake1', 'shake2', 'shake3');
  void arena.offsetWidth;
  arena.classList.add(cls);
  clearTimeout(shakeT);
  shakeT = setTimeout(() => arena.classList.remove(cls), ms);
}
function flash(kind) { anim($('#flash'), kind, 420); }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

/* ================= Combat ================= */
const P = document.getElementById('player'), E = document.getElementById('enemy');

/* ================= Pixel stage (สไปรต์จาก sprites.js) ================= */
const HIT_DELAY = 180;   // ms: ตรงกับเฟรมที่อาวุธฟาดถึง (ท่า strike ที่ 0.2 วิ)
const stage = document.getElementById('stage'), sctx = stage.getContext('2d');
const BG = drawBG(), GROUND = 152;
const FIG = { P: { id: 'airin', x: 96, st: 'idle', t: 0 }, E: { id: 'oni', x: 228, st: 'idle', t: 0 } };
const ONCE = { attack: .55, hurt: .5, block: .6 };   // ท่าที่เล่นครั้งเดียวแล้วกลับไปยืน
const ARC = {
  airin: ['#ffffff', '#e9d5ff', '#a855f7'], oni: ['#ffffff', '#fecaca', '#ef4444'], bandit: ['#ffffff', '#fde68a', '#f59e0b'],
  ghost: ['#ffffff', '#a5f3fc', '#06b6d4'], queen: ['#ffffff', '#f5d0fe', '#d946ef'],
  mirror: ['#ffffff', '#e0f2fe', '#38bdf8'], phantom: ['#ffffff', '#ccfbf1', '#14b8a6'],
  jester: ['#ffffff', '#ecfccb', '#84cc16'], twins: ['#ffffff', '#fef08a', '#f97316']
};
let gclock = 0, lastStageF = -1;
function play(f, st) { f.st = st; f.t = 0; lastStageF = -1; }

/* Painted Airin keyframes (art/poses/airin-<anim>-<n>.png, transparent; generated in Google
   AI Studio on green screen, keyed by tools/key_frames.py). All frames share one canvas size and
   baseline. When idle-1 has loaded, drawStage draws these instead of her pixel sprite, switching
   frames on a timeline like the sprite ANIMS. Missing files = pixel art as before. */
const AIRIN_FRAMES = [
  'idle-1', 'idle-2', 'idle-3',
  'attack-0', 'attack-1', 'attack-1b', 'attack-1c', 'attack-2', 'attack-2b', 'attack-2c', 'attack-3', 'attack-3b', 'attack-4',
  'block-0', 'block-0b', 'block-1', 'block-1b', 'block-2', 'block-2b', 'block-2c', 'block-3b', 'block-3', 'block-4',
  'hurt-0', 'hurt-1', 'hurt-1b', 'hurt-2', 'hurt-2b', 'hurt-2c', 'hurt-3', 'hurt-3b', 'hurt-4', 'hurt-5',
  'charge-0', 'charge-1', 'charge-1b', 'charge-2', 'charge-2b', 'charge-3', 'charge-3b', 'charge-4', 'charge-5', 'charge-6',
  'ult-0', 'ult-0b', 'ult-1', 'ult-1b', 'ult-2', 'ult-2c', 'ult-2b', 'ult-3', 'ult-3b', 'ult-4',
  'win-0', 'win-0b', 'win-1', 'win-1b', 'win-2', 'win-2b', 'win-3b', 'win-4', 'win-3', 'win-5',
];
// keys: [time s, frame]; loop: repeat from that time with period `len` (else hold the last frame)
const AIRIN_ANIM = {
  // idle = one drawing breathing (idle-1..3 = upper body 0/1/2 px lower). The AI idle-4..10 frames
  // differ in sword angle/sheath/hair, so cycling them made her shimmer; they stay unused.
  idle:   { keys: [[0, 'idle-1'], [.35, 'idle-2'], [.6, 'idle-3'], [1.0, 'idle-2']], loop: 0, len: 1.3 },
  attack: { keys: [[0, 'attack-0'], [.04, 'attack-1'], [.09, 'attack-1b'], [.13, 'attack-1c'], [.17, 'attack-2'], [.22, 'attack-2b'], [.27, 'attack-2c'], [.33, 'attack-3'], [.39, 'attack-3b'], [.45, 'attack-4'], [.5, 'idle-1']] },   // hit lands at .18
  block:  { keys: [[0, 'block-0'], [.04, 'block-0b'], [.08, 'block-1'], [.13, 'block-1b'], [.18, 'block-2'], [.24, 'block-2b'], [.31, 'block-2c'], [.38, 'block-3b'], [.45, 'block-3'], [.51, 'block-4']] },
  hurt:   { keys: [[0, 'hurt-0'], [.05, 'hurt-1'], [.1, 'hurt-1b'], [.15, 'hurt-2'], [.21, 'hurt-2b'], [.27, 'hurt-2c'], [.33, 'hurt-3'], [.39, 'hurt-3b'], [.44, 'hurt-4'], [.49, 'hurt-5']] },
  charge: { keys: [[0, 'charge-0'], [.09, 'charge-1'], [.18, 'charge-1b'], [.27, 'charge-2'], [.36, 'charge-2b'], [.45, 'charge-3'], [.54, 'charge-3b'], [.63, 'charge-4'], [.72, 'charge-5'], [.81, 'charge-6']], loop: 0, len: .9 },
  ultHit: { keys: [[0, 'ult-0'], [.07, 'ult-0b'], [.14, 'ult-1'], [.21, 'ult-1b'], [.28, 'ult-2'], [.37, 'ult-2c'], [.46, 'ult-2b'], [.56, 'ult-3'], [.66, 'ult-3b'], [.76, 'ult-4']] },
  win:    { keys: [[0, 'win-0'], [.14, 'win-0b'], [.28, 'win-1'], [.42, 'win-1b'], [.58, 'win-2'], [.76, 'win-2b'], [.94, 'win-3b'], [1.12, 'win-4'], [1.3, 'win-3'], [1.46, 'win-5']] },
  ko:     { keys: [[0, 'hurt-2b']] },
};
const AIRIN_ART = {}; let airinArtOn = false, airinUltAt = -9;
// idle-1 fractions inside the frames (printed by tools/key_frames.py); h = Airin's height on the 640×360 stage
const AIRIN_FIT = { cx: .526, foot: .982, head: .120, h: 118 };
for (const n of AIRIN_FRAMES) {
  const im = new Image();
  im.onload = () => { if (n === 'idle-1') airinArtOn = true; lastStageF = -1; };
  im.src = 'art/poses/airin-' + n + '.png'; AIRIN_ART[n] = im;
}
/* Painted Phimphon keyframes (art/poses/phimphon-*.png) + floating solar orb companion */
const PHIMPHON_FRAMES = [
  'idle-1', 'idle-2', 'idle-3',
  'attack-1', 'attack-2', 'attack-3',
  'block-1', 'block-2',
  'hurt-1', 'hurt-2', 'hurt-3',
  'charge-1', 'charge-2',
  'ult-1', 'ult-2', 'ult-3',
  'win-1', 'win-2', 'win-3'
];
const PHIMPHON_ANIM = {
  idle:   { keys: [[0, 'idle-1'], [.35, 'idle-2'], [.6, 'idle-3'], [1.0, 'idle-2']], loop: 0, len: 1.3 },
  attack: { keys: [[0, 'attack-1'], [.12, 'attack-2'], [.34, 'attack-3'], [.5, 'idle-1']] },
  block:  { keys: [[0, 'block-1'], [.10, 'block-2']] },
  hurt:   { keys: [[0, 'hurt-1'], [.12, 'hurt-2'], [.34, 'hurt-3']] },
  charge: { keys: [[0, 'charge-1'], [.45, 'charge-2']], loop: 0, len: .9 },
  ultHit: { keys: [[0, 'ult-1'], [.22, 'ult-2'], [.56, 'ult-3']] },
  win:    { keys: [[0, 'win-1'], [.45, 'win-2'], [1.05, 'win-3']] },
  ko:     { keys: [[0, 'hurt-2']] }
};
const PHIMPHON_ART = {}; let phimphonArtOn = false;
const PHIMPHON_FIT = { cx: .363, foot: .974, head: .060, h: 118 };
for (const n of PHIMPHON_FRAMES) {
  const im = new Image();
  im.onload = () => { if (n === 'idle-1') phimphonArtOn = true; lastStageF = -1; };
  im.src = 'art/poses/phimphon-' + n + '.png'; PHIMPHON_ART[n] = im;
}
const PHIMPHON_ORB = new Image();
PHIMPHON_ORB.onload = () => { lastStageF = -1; };
PHIMPHON_ORB.src = 'art/phimphon-orb.png';
function heroArtSet(id) {
  return id === 'phimphon'
    ? { on: phimphonArtOn, art: PHIMPHON_ART, anim: PHIMPHON_ANIM, fit: PHIMPHON_FIT, glow: '#f59e0b', shadow: 'rgba(251,191,36,0.20)', solar: true }
    : { on: airinArtOn, art: AIRIN_ART, anim: AIRIN_ANIM, fit: AIRIN_FIT, glow: '#a855f7', shadow: 'rgba(168,85,247,0.16)', solar: false };
}
function airinFrame(A) {
  const hs = heroArtSet(A && A.id);
  let a = hs.anim[A.st] || hs.anim.idle, t = A.t;
  if (gclock - airinUltAt < .9) { a = hs.anim.ultHit; t = gclock - airinUltAt; }
  else if (A.st === 'ult') a = hs.anim.charge;   // typing the ultimate = gathering power
  if (a.len && t > a.loop) t = a.loop + (t - a.loop) % (a.len - a.loop);
  let f = a.keys[0][1];
  for (const [kt, kf] of a.keys) if (t >= kt && hs.art[kf] && hs.art[kf].naturalWidth) f = kf;   // skip frames that failed to load
  return f;
}
function drawGroundShadow(cx, footY, rx, lift = 0, tint = null) {
  const k = Math.max(0.45, 1 - Math.max(0, lift) / 55);
  const ry = Math.max(4, 9.5 * k), w = rx * 1.18 * k, sy = ry / w;
  sctx.save();
  sctx.translate(Math.round(cx), Math.round(footY - 1));
  sctx.scale(1, sy);
  // Soft feathered ambient shadow blended into the wet street
  const g = sctx.createRadialGradient(0, 0, w * 0.12, 0, 0, w);
  g.addColorStop(0, `rgba(4,1,14,${(0.80 * k).toFixed(2)})`);
  g.addColorStop(0.58, `rgba(6,2,20,${(0.46 * k).toFixed(2)})`);
  g.addColorStop(1, 'rgba(6,2,20,0)');
  sctx.fillStyle = g;
  sctx.beginPath(); sctx.arc(0, 0, w, 0, Math.PI * 2); sctx.fill();
  // Tight contact shadow directly under the soles when grounded
  if (lift < 4) {
    sctx.fillStyle = 'rgba(2,0,10,0.68)';
    sctx.beginPath(); sctx.ellipse(0, 0, rx * 0.92, (3.2 / sy), 0, 0, Math.PI * 2); sctx.fill();
  }
  if (tint) {
    const gt = sctx.createRadialGradient(0, 2 / sy, 0, 0, 2 / sy, w * 0.95);
    gt.addColorStop(0, tint);
    gt.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = gt;
    sctx.beginPath(); sctx.arc(0, 2 / sy, w * 0.95, 0, Math.PI * 2); sctx.fill();
  }
  sctx.restore();
}
function drawAirinArt(A, x2) {
  const hs = heroArtSet(A && A.id);
  let im = hs.art[airinFrame(A)];
  if (!im || !im.naturalWidth) im = hs.art['idle-1'];
  if (!im || !im.naturalWidth) return;
  // keep hero whole inside the part of the stage that is on screen (wide screens crop the top)
  const aw = arena.clientWidth || 640, ah = arena.clientHeight || 360, cover = aw / ah >= 1.5;
  const k = cover ? Math.max(aw / 640, ah / 360) : Math.min(aw / 640, ah / 360);
  const y0 = Math.max(0, 360 - ah / k), foot = GROUND * 2;
  const ch = Math.min(hs.fit.h, foot - y0 - 8);
  const h = ch / (hs.fit.foot - hs.fit.head), w = h * im.naturalWidth / im.naturalHeight;
  // smooth body motion between frames (stage px): lunge on attack, leap on the ultimate
  const ease = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  let dx = 0, dy = 0, sx = 1, sy = 1, rot = 0, flash = 0;
  if (A.st === 'attack') dx = 16 * (ease(A.t, .07, .2) - ease(A.t, .36, .52));
  if (A.st === 'hurt') {
    flash = Math.max(0, 1 - A.t / .16);
    const hr = Math.max(0, 1 - A.t / .24);
    rot = -hr * 0.11;
    sx = 1 - hr * 0.08;
    sy = 1 + hr * 0.06;
    dx -= hr * 6;
  }
  const u = gclock - airinUltAt;
  if (u < .9) { dx = 34 * (ease(u, .06, .26) - ease(u, .5, .85)); dy = -26 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - .08) / .22))); }
  drawGroundShadow(x2 + dx, foot + 1, Math.max(44, w * 0.27), -dy, hs.shadow);
  const lx = Math.round(x2 + dx - w * hs.fit.cx), ly = Math.round(foot + 2 + dy - h * hs.fit.foot);
  const src = flash > 0
    ? tintedFrame(im, flash > .55 ? `rgba(255,255,255,${(flash * .75).toFixed(2)})` : `rgba(255,75,110,${(flash * .7).toFixed(2)})`)
    : im;
  // keep nearest-neighbor crispness (sharpness/pop are baked into art/poses/*.png); glow only on ult
  sctx.imageSmoothingEnabled = false;
  sctx.save();
  if (A.st === 'ult' || u < .9) { sctx.shadowColor = hs.glow; sctx.shadowBlur = 8 + 3 * Math.sin(gclock * 10); }
  if (rot || sx !== 1 || sy !== 1) {
    sctx.translate(Math.round(x2 + dx), Math.round(foot + 2 + dy));
    if (rot) sctx.rotate(rot);
    if (sx !== 1 || sy !== 1) sctx.scale(sx, sy);
    sctx.drawImage(src, Math.round(-w * hs.fit.cx), Math.round(-h * hs.fit.foot), Math.round(w), Math.round(h));
  } else {
    sctx.drawImage(src, lx, ly, Math.round(w), Math.round(h));
  }
  sctx.restore();
  // ประกายวิ่งตามใบดาบไอริน หรือปิ่นสุริยันพิมพ์พรตอนยืน (idle) ทุก 2.8 วิ
  if (A.st === 'idle' && u >= .9) {
    const cyc = gclock % 2.8;
    if (cyc < .5) {
      const p = cyc / .5;
      const gx = hs.solar ? Math.round(lx + w * .48) : Math.round(lx + w * (.68 + p * .24));
      const gy = hs.solar ? Math.round(ly + h * .24) : Math.round(ly + h * (.51 - p * .31));
      const r = Math.round(2 + Math.sin(p * Math.PI) * 2.5);
      sctx.save();
      sctx.fillStyle = hs.solar ? '#fde047' : '#a5f3fc';
      sctx.fillRect(gx - r, gy, r * 2 + 1, 1); sctx.fillRect(gx, gy - r, 1, r * 2 + 1);
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(gx - 1, gy - 1, 2, 2);
      sctx.restore();
    }
  }
}
/* Painted enemies (art/enemies/<id>.png, cut from one AI lineup by tools/split_enemies.sh). One still
   per enemy, pre-scaled to its stage height `h`, animated by code: breathing / ghost bob, red glow +
   tremble while charging, lunge on attack, white flash on hit, fall back on KO, magenta aura when the
   boss is enraged. Missing file = pixel sprite as before. */
const ENEMY_FIT = {
  bandit: { h: 128, cx: .53 }, ghost: { h: 132, cx: .56, float: 1 }, oni: { h: 140, cx: .53 }, queen: { h: 154, cx: .54 },
  mirror: { h: 152, cx: .50 }, phantom: { h: 144, cx: .48, float: 1 }, jester: { h: 146, cx: .52 }, twins: { h: 138, cx: .52 },
  overlord: { h: 160, cx: .52, float: 1 }
};
const ENEMY_ART = {};
for (const id in ENEMY_FIT) {
  const im = new Image(); im.onload = () => { lastStageF = -1; };
  im.src = 'art/enemies/' + id + '.png'; ENEMY_ART[id] = im;
}
const OVERLORD_PORT = 'art/portraits/overlord.png';
const enemyArt = O => { const im = ENEMY_ART[O.id]; return im && im.naturalWidth ? im : null; };
let tintCv = null, tintCtx = null;
function tintedFrame(im, fillStyle) {
  const w = im.naturalWidth, h = im.naturalHeight;
  if (!tintCv) { tintCv = document.createElement('canvas'); tintCtx = tintCv.getContext('2d'); }
  if (tintCv.width !== w || tintCv.height !== h) { tintCv.width = w; tintCv.height = h; }
  else tintCtx.clearRect(0, 0, w, h);
  tintCtx.globalCompositeOperation = 'source-over';
  tintCtx.drawImage(im, 0, 0);
  tintCtx.globalCompositeOperation = 'source-atop';
  tintCtx.fillStyle = fillStyle;
  tintCtx.fillRect(0, 0, w, h);
  tintCtx.globalCompositeOperation = 'source-over';
  return tintCv;
}
function drawEnemyArt(O, x2, enraged) {
  const im = enemyArt(O), F = ENEMY_FIT[O.id];
  const aw = arena.clientWidth || 640, ah = arena.clientHeight || 360, cover = aw / ah >= 1.5;
  const k = cover ? Math.max(aw / 640, ah / 360) : Math.min(aw / 640, ah / 360);
  const y0 = Math.max(0, 360 - ah / k), foot = GROUND * 2;
  const h = Math.min(F.h, foot - y0 - 6), w = h * im.naturalWidth / im.naturalHeight;
  const ease = (t, a, b) => { const q = Math.min(1, Math.max(0, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
  let dx = 0, dy = 0, sx = 1, sy = 1 + .012 * Math.sin(gclock * 2.6), rot = 0, alpha = 1, flash = 0, glow = enraged ? '#e879f9' : null, glowBlur = 10 + 4 * Math.sin(gclock * 8);
  if (F.float) dy = -5 + 3 * Math.sin(gclock * 2.1);
  if (O.st === 'charge') {
    const cp = (typeof S !== 'undefined' && S && S.enemy && S.enemy.chargeMax > 0) ? Math.min(1, S.enemy.charge / S.enemy.chargeMax) : 0.5;
    const rem = (typeof S !== 'undefined' && S && S.enemy) ? S.enemy.chargeMax - S.enemy.charge : 9;
    const inGold = typeof counterWin === 'function' && S && S.def && rem <= counterWin();
    dx = Math.round(Math.sin(gclock * (55 + cp * 35)) * (1 + cp * 2.6));
    glow = inGold ? '#fbbf24' : '#f43f5e';
    glowBlur = 10 + cp * 14 + (inGold ? 6 : 0);
  }
  if (O.st === 'attack') { dx = -22 * (ease(O.t, .07, .2) - ease(O.t, .36, .52)); sy = 1; }
  if (O.st === 'hurt') {
    flash = Math.max(0, 1 - O.t / .14);
    const hr = Math.max(0, 1 - O.t / .22);
    rot = hr * 0.14;
    sx = 1 - hr * 0.08;
    sy = 1 + hr * 0.06;
  }
  if (O.st === 'ko') { const q = Math.min(1, O.t / .5); rot = EASE.out(q) * 1.3; alpha = 1 - q * .4; flash = Math.max(0, 1 - O.t / .12); glow = null; }
  if (O.st !== 'ko') {
    const rx = Math.max(36, F.float ? w * 0.34 : w * 0.52);
    drawGroundShadow(x2 + dx, foot + 1, rx, F.float ? Math.max(6, -dy + 4) : 0, enraged ? 'rgba(244,63,94,0.22)' : 'rgba(232,121,249,0.14)');
  }
  let src = flash > 0 ? tintedFrame(im, `rgba(255,255,255,${(flash * .8).toFixed(2)})`) : im;
  sctx.save();
  sctx.translate(Math.round(x2 + dx), foot);
  if (rot) sctx.rotate(rot);   // hurt recoil / KO fall backwards around the feet
  if (sx !== 1 || sy !== 1) sctx.scale(sx, sy);
  sctx.globalAlpha = alpha;
  if (glow) { sctx.shadowColor = glow; sctx.shadowBlur = glowBlur; }
  sctx.imageSmoothingEnabled = O.id !== 'overlord' && Math.abs(h - F.h) > .5;
  sctx.drawImage(src, Math.round(-w * F.cx), Math.round(dy - h + 1), Math.round(w), Math.round(h));
  sctx.restore();
  sctx.imageSmoothingEnabled = false;
}
function drawEnemyHeroArt(O, x2) {
  const hs = heroArtSet(O.id);
  let a = hs.anim[O.st] || hs.anim.idle, t = O.t;
  if (O.st === 'ult') a = hs.anim.charge;
  if (a.len && t > a.loop) t = a.loop + (t - a.loop) % (a.len - a.loop);
  let fn = a.keys[0][1];
  for (const [kt, kf] of a.keys) if (t >= kt && hs.art[kf] && hs.art[kf].naturalWidth) fn = kf;
  let im = hs.art[fn];
  if (!im || !im.naturalWidth) im = hs.art['idle-1'];
  if (!im || !im.naturalWidth) return;
  const aw = arena.clientWidth || 640, ah = arena.clientHeight || 360, cover = aw / ah >= 1.5;
  const k = cover ? Math.max(aw / 640, ah / 360) : Math.min(aw / 640, ah / 360);
  const y0 = Math.max(0, 360 - ah / k), foot = GROUND * 2;
  const ch = Math.min(hs.fit.h, foot - y0 - 8);
  const h = ch / (hs.fit.foot - hs.fit.head), w = h * im.naturalWidth / im.naturalHeight;
  const ease = (tt, a0, b0) => { const q = Math.min(1, Math.max(0, (tt - a0) / (b0 - a0))); return q * q * (3 - 2 * q); };
  let dx = 0, rot = 0, alpha = 1, flash = 0, glow = null, glowBlur = 10;
  if (O.st === 'attack') dx = -16 * (ease(O.t, .07, .2) - ease(O.t, .36, .52));
  if (O.st === 'charge') { dx = Math.round(Math.sin(gclock * 65) * 2); glow = '#f43f5e'; glowBlur = 14; }
  if (O.st === 'ult') { glow = hs.glow; glowBlur = 12 + 3 * Math.sin(gclock * 10); }
  if (O.st === 'hurt') { flash = Math.max(0, 1 - O.t / .14); rot = Math.max(0, 1 - O.t / .22) * 0.12; }
  if (O.st === 'ko') { const q = Math.min(1, O.t / .5); rot = EASE.out(q) * 1.25; alpha = 1 - q * .4; }
  if (O.st !== 'ko') drawGroundShadow(x2 + dx, foot + 1, Math.max(44, w * 0.27), 0, hs.shadow);
  let src = flash > 0 ? tintedFrame(im, `rgba(255,255,255,${(flash * .75).toFixed(2)})`) : im;
  sctx.save();
  sctx.translate(Math.round(x2 + dx), foot + 2);
  if (rot) sctx.rotate(rot);
  sctx.scale(-1, 1);
  sctx.globalAlpha = alpha;
  if (glow) { sctx.shadowColor = glow; sctx.shadowBlur = glowBlur; }
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(src, Math.round(-w * hs.fit.cx), Math.round(-h * hs.fit.foot), Math.round(w), Math.round(h));
  sctx.restore();
}
/* Move effects from pixelfx (vendor/pixelfx.js, MIT, github.com/patch-gg/pixelfx). They paint a 214×120
   layer = the stage at 1/3 scale, where Airin (~39 px) matches pixelfx's stock 38 px hero, then the layer is
   blown up ×3 (nearest) over the stage. Triggered from fighter states, so game logic doesn't change.
   No vendor file = no effects. */
const FXK = 3, FXW = 214, FXH = 120;
const FX_PURPLE = ['#1e0b3a', '#3b1670', '#6d28d9', '#a855f7', '#d8b4fe', '#f3e8ff', '#ffffff'];
const FX_SPARK = ['#e9d5ff', '#c084fc', '#a855f7', '#7e22ce'];
const FX_SOLAR = ['#3b1204', '#7c2d12', '#d97706', '#f59e0b', '#fbbf24', '#fef08a', '#ffffff'];
const FX_SOLAR_SP = ['#fef9c3', '#fde047', '#f59e0b', '#ea580c'];
const FX_ELEM = {
  fire:  { pal: ['#3b0a0a', '#7f1d1d', '#dc2626', '#f97316', '#fbbf24', '#fef3c7', '#ffffff'], sp: ['#fef08a', '#fb923c', '#ef4444', '#991b1b'] },
  water: { pal: ['#082f49', '#075985', '#0284c7', '#38bdf8', '#7dd3fc', '#e0f2fe', '#ffffff'], sp: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#0284c7'] },
  wind:  { pal: ['#052e16', '#14532d', '#16a34a', '#4ade80', '#86efac', '#dcfce7', '#ffffff'], sp: ['#dcfce7', '#86efac', '#4ade80', '#15803d'] }
};
const FX_ENEMY = {
  // move: how the attack looks, matched to each enemy's art. slash = blade/hammer (default), cards = ghost throws
  // number talismans, orbs = queen's fan flick + tone-mark medallions, shards = mirror's crystal staff,
  // keys = jester throws juggled keycaps, twin = ice dagger then fire sword
  bandit:  { pal: ['#3b1606', '#78350f', '#b45309', '#f59e0b', '#fcd34d', '#fef3c7', '#ffffff'], sp: ['#fef3c7', '#fcd34d', '#f59e0b', '#b45309'], slam: 1 },
  ghost:   { pal: ['#083344', '#155e75', '#0891b2', '#06b6d4', '#67e8f9', '#cffafe', '#ffffff'], sp: ['#cffafe', '#67e8f9', '#22d3ee', '#0e7490'], move: 'cards' },
  oni:     { pal: ['#2a050b', '#7f1d1d', '#b91c1c', '#ef4444', '#fca5a5', '#fee2e2', '#ffffff'], sp: ['#fee2e2', '#fca5a5', '#ef4444', '#991b1b'] },
  queen:   { pal: ['#3b0764', '#701a75', '#a21caf', '#d946ef', '#f0abfc', '#fae8ff', '#ffffff'], sp: ['#fae8ff', '#f0abfc', '#e879f9', '#a21caf'], move: 'orbs' },
  mirror:  { pal: ['#0f172a', '#1e3a5f', '#0284c7', '#38bdf8', '#bae6fd', '#f0f9ff', '#ffffff'], sp: ['#f0f9ff', '#bae6fd', '#7dd3fc', '#0284c7'], move: 'shards' },
  phantom: { pal: ['#042f2e', '#115e59', '#0d9488', '#14b8a6', '#5eead4', '#ccfbf1', '#ffffff'], sp: ['#ccfbf1', '#5eead4', '#2dd4bf', '#0f766e'], big: 1 },
  jester:  { pal: ['#2e1065', '#5b21b6', '#7c3aed', '#f59e0b', '#fcd34d', '#fef3c7', '#ffffff'], sp: ['#fef3c7', '#fcd34d', '#f472b6', '#7c3aed'], move: 'keys' },
  twins:   { pal: ['#431407', '#9a3412', '#ea580c', '#fb923c', '#fde047', '#fef9c3', '#ffffff'], sp: ['#fef08a', '#fb923c', '#38bdf8', '#dc2626'], move: 'twin' },
  overlord:{ pal: ['#2a0518', '#6b0f36', '#be123c', '#f43f5e', '#fbbf24', '#fef08a', '#ffffff'], sp: ['#fef08a', '#fbbf24', '#f43f5e', '#a855f7'], move: 'orbs', big: 1 }
};
// Thrown projectiles (ghost cards, queen orbs, mirror shards, jester keycaps), drawn on the stage in 3 px cells to
// match the pixelfx layer. Launched at the throw frame, they land on Airin at the hit frame (~HIT_DELAY).
const fxShots = [];
const SHOT_LOOK = {
  cards:  { n: 3, c: ['#fdf2f8', '#f9a8d4', '#22d3ee'] },
  orbs:   { n: 3, c: ['#fbbf24', '#e879f9', '#fae8ff'] },
  shards: { n: 4, c: ['#ffffff', '#bae6fd', '#38bdf8'] },
  keys:   { n: 3, c: ['#fde047', '#f472b6', '#f5f5f4', '#a78bfa'], arc: 1 },
  solar:  { n: 1, c: ['#ffffff', '#fde047', '#f59e0b'], hero: 1 }
};
function throwShots(kind, xO2, xA2) {
  const L = SHOT_LOOK[kind], y0 = GROUND * 2 - (kind === 'keys' ? 104 : 88);
  for (let i = 0; i < L.n; i++) fxShots.push({ k: kind, i, t: -i * .035, d: .14 - i * .012,
    x0: xO2 - 26, y0: y0 + (i - 1) * 10, x1: xA2 + 14, y1: GROUND * 2 - 70 + (i - 1) * 8 });
}
function throwHeroSolar(xA2, xO2, big) {
  fxShots.push({ k: 'solar', i: 0, t: 0, d: big ? .18 : .14, big: !!big,
    x0: xA2 + 44, y0: GROUND * 2 - 78, x1: xO2 - 14, y1: GROUND * 2 - 72 });
}
function drawShots(dt, A, xA2, ep) {
  const cell = (x, y, c) => { sctx.fillStyle = c; sctx.fillRect(Math.round(x / FXK) * FXK, Math.round(y / FXK) * FXK, FXK, FXK); };
  for (let j = fxShots.length - 1; j >= 0; j--) {
    const s = fxShots[j]; s.t += dt;
    if (s.t < 0) continue;
    const L = SHOT_LOOK[s.k], q = Math.min(1, s.t / s.d);
    if (q >= 1) {   // landed: spark on target
      if (!L.hero && A.st !== 'block') fxAt('hitSpark', xA2 + 6, { flip: true, palette: ep.pal, height: 22 });
      fxShots.splice(j, 1); continue;
    }
    const lift = L.arc ? 46 * Math.sin(Math.PI * q) : 0;
    const x = s.x0 + (s.x1 - s.x0) * q, y = s.y0 + (s.y1 - s.y0) * q - lift, c = L.c;
    const spin = Math.floor(s.t * 40 + s.i) % 2;
    const dir = L.hero ? -1 : 1;
    for (let k = 1; k <= (L.hero ? 5 : 3); k++) cell(x + dir * k * 7, y - (L.arc ? 46 * Math.PI * Math.cos(Math.PI * q) * k * 7 / (s.x0 - s.x1) : 0), k <= 2 ? c[1] : c[2]);   // trail
    if (s.k === 'solar') {   // blazing golden ringed sun bolt (Phimphon)
      const rad = s.big ? 3 : 2;
      for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) {
        const d = a * a + b * b; if (d > rad * rad + 1) continue;
        cell(x + a * FXK, y + b * FXK, d <= 1 ? c[0] : d <= rad ? c[1] : c[2]);
      }
      // Diagonal Saturn ring
      for (let a = -(rad + 2); a <= rad + 2; a++) cell(x + a * FXK, y - Math.round(a * 0.45) * FXK, Math.abs(a) > rad ? c[1] : c[0]);
    } else if (s.k === 'cards') {   // spinning talisman: wide face / thin edge
      const w = spin ? 1 : 2;
      for (let a = -w; a <= w; a++) for (let b = -2; b <= 2; b++) cell(x + a * FXK, y + b * FXK, a === 0 && b === 0 ? c[1] : c[0]);
    } else if (s.k === 'orbs') {   // gold medallion, magenta tone mark inside
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const r = Math.abs(a) + Math.abs(b); if (r > 3) continue;
        cell(x + a * FXK, y + b * FXK, r >= 2 ? c[0] : b === -1 || (a === 0 && b === 0) ? c[1] : c[2]);
      }
    } else if (s.k === 'shards') {   // ice crystal pointing at Airin
      for (let a = -3; a <= 3; a++) { const h = a > 1 ? 0 : 1; for (let b = -h; b <= h; b++) cell(x + a * FXK, y + b * FXK, b === 0 && a < 1 ? c[0] : c[1]); }
      cell(x - 4 * FXK, y, c[0]);
    } else {   // keycap: 4x4 cap, one colour per key, tumbling (dark side flips)
      const col = c[s.i % c.length];
      for (let a = -2; a <= 1; a++) for (let b = -2; b <= 1; b++) cell(x + a * FXK, y + b * FXK, (spin ? b === 1 : a === 1) ? '#44403c' : col);
    }
  }
}
const fxLive = []; let fxFrame = null, fxCv = null, fxImg = null, fxClock = 0, fxCharge = null, fxECharge = null;
const fxSeen = { at: -1, st: '', ult: -9 }, fxSeenE = { at: -1, st: '' };
function isFxReduced() {
  return (typeof document !== 'undefined' && document.body && document.body.classList.contains('fx-reduced'))
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function fxAt(name, x2, o = {}) {
  const i = PFX.createFx(PFX.fx[name], { x: x2 / FXK, y: GROUND * 2 / FXK, seed: (Math.random() * 1e6) | 0, ...o });
  fxLive.push(i); return i;
}
function stageFxUpdate(A, O, xA2, xO2, art) {
  const dt = Math.min(.1, Math.max(0, gclock - fxClock)); fxClock = gclock;
  const ep = FX_ENEMY[O.id] || FX_ENEMY.oni;
  // Hero moves: fire each effect once when timeline passes its moment (Airin = blade, Phimphon = solar orb)
  if (art) {
    const isSolar = A.id === 'phimphon';
    const basePal = isSolar ? FX_SOLAR : FX_PURPLE, baseSp = isSolar ? FX_SOLAR_SP : FX_SPARK;
    const u = gclock - airinUltAt, newMove = A.st !== fxSeen.st || A.t < fxSeen.at, was = newMove ? -1 : fxSeen.at;
    const past = (k) => was < k && A.t >= k;
    const elFx = S && S.lastAtkSuper && FX_ELEM[S.lastAtkElem];
    const pal = elFx ? elFx.pal : basePal, sp = elFx ? elFx.sp : baseSp;
    if (airinUltAt !== fxSeen.ult) fxSeen.ult = airinUltAt;
    if (u < .9) {   // ultimate landing: big finish, anime impact frame, ground slam
      const pu = u - dt;
      if (pu < .2 && u >= .2) {
        if (isSolar) throwHeroSolar(xA2, xO2, true);
        else fxAt('swordSlash', xA2 + 40, { palette: FX_PURPLE, sparks: FX_SPARK, radius: 54 });
      }
      if (pu < .26 && u >= .26) {
        fxAt('critHit', xO2, { palette: basePal, height: 30 });
        if (!isFxReduced()) fxAt('impactFrame', xO2, { y: (GROUND * 2 - 60) / FXK, palette: isSolar ? ['#1f0c02', '#fef08a'] : ['#12051f', '#f3e8ff'] });
      }
      if (pu < .5 && u >= .5) fxAt('groundSlam', isSolar ? xO2 - 12 : xA2 + 20, { palette: basePal, stone: isSolar ? '#78350f' : '#3b2a5c', reach: 70 }).maxT = 1.3;
    } else if (A.st === 'attack') {
      if (past(.1)) {
        if (isSolar) throwHeroSolar(xA2, xO2, !!elFx);
        else fxAt('swordSlash', xA2 + 10, { palette: pal, sparks: sp, radius: elFx ? 46 : 42 });
      }
      if (past(.2) && O.st !== 'block') {
        if (elFx) fxAt('critHit', xO2 - 6, { palette: pal, height: 24 });
        else fxAt('hitSpark', xO2 - 8, { palette: pal, height: 24 });
      }
    } else if (A.st === 'block' && newMove) fxAt('shieldBlock', xA2 + 6, { palette: basePal });
    else if (A.st === 'hurt' && newMove) fxAt('hitSpark', xA2 + 6, { flip: true, palette: ep.pal, height: 24 });
    fxSeen.st = A.st; fxSeen.at = A.t;
    // typing the ultimate: energy gathers in hero's hand for as long as it lasts
    if (A.st === 'ult' && !fxCharge) fxCharge = fxAt('spellCharge', xA2 - 6, { palette: basePal });
    if (A.st !== 'ult' && fxCharge) { fxCharge.stop(); fxCharge = null; }
  }
  // Enemy moves: pixelfx tinted per enemy (replaces legacy slashArc)
  const newE = O.st !== fxSeenE.st || O.t < fxSeenE.at, wasE = newE ? -1 : fxSeenE.at;
  const pastE = (k) => wasE < k && O.t >= k;
  if (O.st === 'attack') {
    const mv = ep.move || 'slash';
    if (mv === 'twin') {   // twins: Varee's ice dagger first, then Akkhi's fire sword
      if (pastE(.06)) fxAt('swordSlash', xO2 - 4, { flip: true, palette: FX_ELEM.water.pal, sparks: FX_ELEM.water.sp, radius: 36 });
      if (pastE(.13)) fxAt('swordSlash', xO2 - 18, { flip: true, palette: FX_ELEM.fire.pal, sparks: FX_ELEM.fire.sp, radius: 46 });
    } else if (mv !== 'slash') {
      if (pastE(.05)) {
        throwShots(mv, xO2, xA2);
        if (mv === 'orbs') fxAt('swordSlash', xO2 - 14, { flip: true, palette: ep.pal, sparks: ep.sp, radius: 26 });   // fan flick
      }
    } else if (pastE(.1)) {
      fxAt('swordSlash', xO2 - 12, { flip: true, palette: ep.pal, sparks: ep.sp, radius: ep.big ? 54 : FOE && FOE.boss ? 48 : 42 });
      if (ep.slam) fxAt('groundSlam', xO2 - 36, { palette: ep.pal, stone: '#451a03', reach: 44 }).maxT = .85;
    }
    if (pastE(.18) && FOE && FOE.boss && S && S.enraged && A.st !== 'block') {
      fxAt('critHit', xA2 + 10, { flip: true, palette: ep.pal, height: 22 });
    }
  }
  if (O.st === 'charge' && !fxECharge) fxECharge = fxAt('spellCharge', xO2 + 4, { flip: true, palette: ep.pal });
  if (O.st !== 'charge' && fxECharge) { fxECharge.stop(); fxECharge = null; }
  fxSeenE.st = O.st; fxSeenE.at = O.t;
  for (let i = fxLive.length - 1; i >= 0; i--) {
    const f = fxLive[i]; f.update(dt); if (f.maxT && f.t > f.maxT) f.stop();
    if (f.done()) fxLive.splice(i, 1);
  }
  return dt;
}
function drawStageFxLayer(layer) {
  if (!fxLive.length) return;
  if (!fxFrame) {
    fxFrame = PFX.createFrame(FXW, FXH); fxCv = document.createElement('canvas'); fxCv.width = FXW; fxCv.height = FXH;
    fxImg = fxCv.getContext('2d').createImageData(FXW, FXH);
  }
  PFX.clearFrame(fxFrame);
  for (let i = 0; i < fxLive.length; i++) fxLive[i].draw(fxFrame, layer);
  PFX.composite(fxFrame, fxImg.data, null);
  fxCv.getContext('2d').putImageData(fxImg, 0, 0);
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(fxCv, 0, 0, FXW * FXK, FXH * FXK);
}
function drawChargeRing(x2) {
  if (typeof S === 'undefined' || !S || !S.enemy || !(S.enemy.chargeMax > 0) || !(S.enemy.charge > 0)) return;
  const cp = Math.min(1, S.enemy.charge / S.enemy.chargeMax);
  const rem = Math.max(0, S.enemy.chargeMax - S.enemy.charge);
  const inGold = typeof counterWin === 'function' && S.def && rem <= counterWin();
  const cx = Math.round(x2), cy = GROUND * 2 - 74;
  const rTarget = 22, rCur = Math.round(62 - (62 - rTarget) * cp);
  const pulse = inGold ? (0.75 + 0.25 * Math.sin(gclock * 24)) : 0.85;
  const ringCol = inGold ? '#fde047' : cp > 0.6 ? '#f43f5e' : '#fb923c';
  sctx.save();
  // Inner target reticle (dashed pixel circle)
  sctx.strokeStyle = inGold ? 'rgba(253,224,71,0.85)' : 'rgba(255,255,255,0.28)';
  sctx.lineWidth = 2;
  sctx.setLineDash([4, 4]);
  sctx.beginPath(); sctx.arc(cx, cy, rTarget, 0, Math.PI * 2); sctx.stroke();
  sctx.setLineDash([]);
  // Contracting timing ring
  sctx.globalAlpha = pulse;
  sctx.strokeStyle = ringCol;
  sctx.lineWidth = inGold ? 3 : 2;
  sctx.beginPath(); sctx.arc(cx, cy, rCur, 0, Math.PI * 2); sctx.stroke();
  // 4-point cardinal ticks (snaps gold in counter window)
  const tk = inGold ? 7 : 5;
  sctx.fillStyle = inGold ? '#ffffff' : ringCol;
  sctx.fillRect(cx - rCur - tk, cy - 1, tk, 2);
  sctx.fillRect(cx + rCur, cy - 1, tk, 2);
  sctx.fillRect(cx - 1, cy - rCur - tk, 2, tk);
  sctx.fillRect(cx - 1, cy + rCur, 2, tk);
  sctx.restore();
}
function drawHeroCompanion(heroId, x2, st, travel, flip) {
  const dir = flip ? -1 : 1;
  const reduced = isFxReduced();
  if (heroId === 'phimphon') {
    if (!PHIMPHON_ORB.naturalWidth) return;
    const isAct = st === 'ult' || st === 'attack';
    const scale = st === 'ult' ? (1.26 + (reduced ? 0 : 0.1 * Math.sin(gclock * 12))) : st === 'attack' ? 1.18 : 1;
    const ox = Math.round(x2 + dir * (-80 + Math.sin(gclock * 1.5) * 6 + travel * 2 + (st === 'attack' ? 14 : 0)));
    const oy = Math.round(172 + Math.sin(gclock * 2.8) * 6 - (st === 'ult' ? 12 : 0));
    const w = Math.round(36 * scale), h = Math.round(34 * scale);
    sctx.save();
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    if (isAct && !reduced) {
      const g = sctx.createRadialGradient(ox, oy, 4, ox, oy, Math.round(28 * scale));
      g.addColorStop(0, 'rgba(254,240,138,0.55)');
      g.addColorStop(0.55, 'rgba(251,191,36,0.22)');
      g.addColorStop(1, 'rgba(251,191,36,0)');
      sctx.fillStyle = g;
      sctx.beginPath(); sctx.arc(ox, oy, Math.round(28 * scale), 0, Math.PI * 2); sctx.fill();
    }
    sctx.shadowColor = '#fbbf24';
    sctx.shadowBlur = st === 'ult' ? 18 : st === 'attack' ? 14 : 7;
    sctx.drawImage(PHIMPHON_ORB, ox - (w >> 1), oy - (h >> 1), w, h);
    sctx.restore();
  } else {
    const rb = getRoboCv();
    const rx = Math.round(x2 / 2 + dir * (-44 + Math.sin(gclock * 1.3) * 3 + travel));
    const ry = 84 + Math.round(Math.sin(gclock * 2.4) * 2 - (st === 'ult' ? 4 : 0));
    sctx.save();
    sctx.setTransform(2, 0, 0, 2, 0, 0);
    if (flip) { sctx.translate(rx + rb.width, ry); sctx.scale(-1, 1); sctx.drawImage(rb, 0, 0); }
    else sctx.drawImage(rb, rx, ry);
    sctx.restore();
  }
}
const hurtE = () => { if (FIG.E.st !== 'ko') play(FIG.E, 'hurt'); };   // ไม่ทับท่าล้ม (ตีปิดไฟต์)
function stageTick(dt) {
  gclock += dt;
  for (const f of [FIG.P, FIG.E]) { f.t += dt; if (ONCE[f.st] && f.t >= ONCE[f.st]) { f.st = 'idle'; f.t = 0; } }
}
const pset = (x, y, c) => { sctx.fillStyle = c; sctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
function slashArc(cx, cy, R, a0, a1, th, k, cols, flip) {
  const head = Math.min(1, k * 1.8), tail = Math.max(0, k * 1.8 - .8), sp = a1 - a0;
  const n = Math.ceil(Math.abs(sp) * D2R * R * 1.6);
  for (let i = 0; i <= n; i++) {
    const t = i / n; if (t < tail || t > head) continue;
    const a = (a0 + sp * t) * D2R, w = th * Math.sin(Math.PI * (t - tail) / Math.max(.01, head - tail)) * (1 - k * .5);
    for (let j = 0; j < w; j++) {
      const rr = R - j;
      pset(cx + Math.cos(a) * rr * (flip ? -1 : 1), cy + Math.sin(a) * rr, j < w * .35 ? cols[0] : j < w * .7 ? cols[1] : cols[2]);
    }
  }
}
const knock = f => f.st === 'hurt' ? Math.round(10 * Math.max(0, 1 - f.t / .35) * (1 - Math.max(0, 1 - f.t / .08))) : 0;
const renderFig = f => f.st === 'ko' ? renderChar(f.id, 'hurt', .2, gclock) : renderChar(f.id, f.st, f.t, gclock);
function blitSprite(px, x2, flip, ko) {
  const cv = px.toCanvas(tmpCv()), left = Math.round(x2 - HX), top = GROUND * 2 - 141;
  sctx.save();
  if (ko) {   // ล้มลงไปด้านหลัง หมุนรอบเท้า
    const k = Math.min(1, ko / .5), fy = GROUND * 2;
    sctx.translate(x2, fy); sctx.rotate((flip ? 1 : -1) * EASE.out(k) * 1.4); sctx.translate(-x2, -fy);
    sctx.globalAlpha = 1 - k * .35;
  }
  if (flip) { sctx.translate(left + SW, top); sctx.scale(-1, 1); sctx.drawImage(cv, 0, 0); }
  else sctx.drawImage(cv, left, top);
  sctx.restore();
}
// วางกล่อง #player/#enemy (ล่องหน) ให้ตรงกับสไปรต์บนจอ เพื่อให้ตัวเลขดาเมจ/ประกายไฟลอยถูกที่
function placeFighter(el, x2) {
  // จอกว้าง: เต็มพื้นที่ (cover) · จอแคบ/มือถือ: เห็นครบทั้งฉาก (contain) ไม่ให้ศัตรูหลุดขอบ
  const aw = arena.clientWidth, ah = arena.clientHeight, cover = aw / ah >= 1.5;
  if (stage.style.objectFit !== (cover ? 'cover' : 'contain')) stage.style.objectFit = cover ? 'cover' : 'contain';
  const k = cover ? Math.max(aw / 640, ah / 360) : Math.min(aw / 640, ah / 360);
  const ox = (aw - 640 * k) / 2, oy = ah - 360 * k;
  el.style.left = (ox + (x2 - 50) * k) + 'px'; el.style.top = (oy + (GROUND * 2 - 124) * k) + 'px';
  el.style.width = (100 * k) + 'px'; el.style.height = (116 * k) + 'px';
}
/* Painted pixel-art fight stage backdrops (art/bg-street.jpg for regular fights, art/bg-boss.jpg
   for boss fights; 640×360). Falls back cleanly to procedural BG from sprites.js if missing. */
const STAGE_BG = {};
for (const [k, src] of [['street', 'art/bg-street.jpg'], ['boss', 'art/bg-boss.jpg']]) {
  const im = new Image();
  im.onload = () => { lastStageF = -1; };
  im.src = src;
  STAGE_BG[k] = im;
}
function stageBgImg() {
  const key = (typeof ST !== 'undefined' && ST && ST.bg) || ((FOE && FOE.boss) ? 'boss' : 'street');
  const im = STAGE_BG[key];
  return im && im.naturalWidth ? { im, boss: key === 'boss' } : null;
}
function drawStageBackdrop(bg, A) {
  const aw = arena.clientWidth || 640, ah = arena.clientHeight || 360, cover = aw / ah >= 1.5;
  const k = cover ? Math.max(aw / 640, ah / 360) : Math.min(aw / 640, ah / 360);
  const y0 = Math.max(0, 360 - ah / k);
  // Shift down slightly on wide desktop screens so hanging lanterns / torii arch stay visible while horizon aligns behind GROUND*2
  const shift = Math.min(20, Math.round(y0 * 0.12));
  const enraged = !!(S && S.enraged);
  const elem = (S && S.elem) || (FOE && FOE.elem) || 'wind';
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(bg.im, 0, shift, 640, 360);

  // Subtle readability scrim so bright sprites & floating damage text pop cleanly
  sctx.save();
  const vig = sctx.createLinearGradient(0, y0, 0, 360);
  vig.addColorStop(0, 'rgba(8,4,24,0.34)');
  vig.addColorStop(0.55, 'rgba(8,4,24,0.12)');
  vig.addColorStop(0.84, 'rgba(8,4,24,0.18)');
  vig.addColorStop(1, 'rgba(8,4,24,0.42)');
  sctx.fillStyle = vig;
  sctx.fillRect(0, 0, 640, 360);

  // Pulsing atmospheric lighting (lantern glow / boss shrine mist / wet pavement shimmer) + subtle beat sync
  const beat = (!isFxReduced() && typeof BGM !== 'undefined' && typeof BGM.beatPhase === 'function')
    ? Math.pow(1 - BGM.beatPhase(), 2.2) : 0;
  const pulse = 0.5 + 0.5 * Math.sin(gclock * 2.1) + beat * 0.35;
  sctx.globalCompositeOperation = 'lighter';
  if (bg.boss) {
    // Crimson-violet shrine mist pulsing behind the stairs + spirit flame shimmer
    const mist = sctx.createRadialGradient(320, 265 + shift, 12, 320, 275 + shift, 165);
    mist.addColorStop(0, `rgba(${enraged ? '244,63,94' : '217,70,239'},${(enraged ? 0.22 : 0.12) + pulse * 0.06})`);
    mist.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = mist;
    sctx.fillRect(140, 140, 360, 175);
    // Floor rune glow
    sctx.fillStyle = `rgba(250,204,21,${(0.05 + pulse * 0.05).toFixed(3)})`;
    sctx.fillRect(216, 306 + Math.min(8, shift), 208, 3);
  } else {
    // Warm lantern halos near left & right edges + neon reflection shimmer on wet stone floor
    for (const [lx, ly] of [[88, 154 + shift], [552, 154 + shift]]) {
      const lg = sctx.createRadialGradient(lx, ly, 4, lx, ly, 62);
      lg.addColorStop(0, `rgba(251,146,60,${(0.11 + pulse * 0.05).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = lg;
      sctx.fillRect(lx - 64, ly - 64, 128, 128);
    }
    for (let i = 0; i < 6; i++) {
      const rx = 250 + ((i * 53 + Math.floor(gclock * 7)) % 190);
      const ry = 308 + (i % 5) * 9;
      const rw = 14 + (i % 3) * 10;
      const a = 0.06 + 0.05 * Math.sin(gclock * 3.1 + i * 1.7);
      sctx.fillStyle = i % 2 ? `rgba(192,132,252,${a.toFixed(3)})` : `rgba(34,211,238,${a.toFixed(3)})`;
      sctx.fillRect(rx, ry, rw, 2);
    }
  }

  // Enraged boss crimson-magenta aura along edges
  if (enraged) {
    const ePulse = 0.14 + 0.08 * Math.sin(gclock * 5.2);
    const eg = sctx.createRadialGradient(320, 270, 140, 320, 270, 360);
    eg.addColorStop(0, 'rgba(0,0,0,0)');
    eg.addColorStop(1, `rgba(236,72,153,${ePulse.toFixed(3)})`);
    sctx.fillStyle = eg;
    sctx.fillRect(0, 0, 640, 360);
  }

  // Story / Final Boss atmospheric mood overlays (night rain, vortex, ominous, clash, dawn, eclipse)
  const mood = (typeof ST !== 'undefined' && ST && ST.mood) || (FOE && FOE.id === 'overlord' ? 'eclipse' : null);
  if (mood === 'night') {
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = 'rgba(6,8,30,0.34)'; sctx.fillRect(0, 0, 640, 360);
    sctx.fillStyle = 'rgba(125,211,252,0.28)';
    for (let i = 0; i < 32; i++) {
      const rx = ((i * 59 + Math.floor(gclock * 95)) % 680) - 20;
      const ry = ((i * 43 + Math.floor(gclock * 290)) % 360);
      sctx.fillRect(rx, ry, 1, 9); sctx.fillRect(rx - 1, ry + 5, 1, 6);
    }
    sctx.globalCompositeOperation = 'lighter';
  } else if (mood === 'ominous') {
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = `rgba(45,6,34,${(0.24 + pulse * 0.1).toFixed(3)})`; sctx.fillRect(0, 0, 640, 360);
    sctx.globalCompositeOperation = 'lighter';
  } else if (mood === 'vortex') {
    const vx = 430, vy = 225;
    for (let r = 0; r < 4; r++) {
      const rad = 28 + ((gclock * 55 + r * 36) % 140);
      sctx.strokeStyle = r % 2 ? `rgba(232,121,249,${(1 - rad / 170) * 0.5})` : `rgba(251,191,36,${(1 - rad / 170) * 0.4})`;
      sctx.lineWidth = 2; sctx.beginPath(); sctx.arc(vx, vy, rad, 0, Math.PI * 2); sctx.stroke();
    }
  } else if (mood === 'clash') {
    sctx.fillStyle = 'rgba(192,132,252,0.18)';
    for (let i = 0; i < 14; i++) {
      const ly = Math.round(y0 + 18 + (i * 23) % (340 - y0));
      const lx = ((Math.floor(gclock * 460) + i * 113) % 760) - 120;
      sctx.fillRect(lx, ly, 70 + (i % 3) * 35, 2);
    }
  } else if (mood === 'dawn') {
    const dg = sctx.createLinearGradient(0, y0, 0, 360);
    dg.addColorStop(0, 'rgba(251,146,60,0.28)');
    dg.addColorStop(0.5, 'rgba(253,224,71,0.22)');
    dg.addColorStop(1, 'rgba(244,114,182,0.14)');
    sctx.fillStyle = dg; sctx.fillRect(0, 0, 640, 360);
  } else if (mood === 'eclipse') {
    const ex = 320, ey = Math.max(y0 + 78, 170);
    const halo = sctx.createRadialGradient(ex, ey, 36, ex, ey, 118);
    halo.addColorStop(0, `rgba(244,63,94,${(0.32 + pulse * 0.14).toFixed(3)})`);
    halo.addColorStop(0.55, `rgba(251,191,36,${(0.18 + pulse * 0.08).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = halo; sctx.fillRect(ex - 120, ey - 120, 240, 240);
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = '#090314'; sctx.beginPath(); sctx.arc(ex, ey, 36, 0, Math.PI * 2); sctx.fill();
    sctx.strokeStyle = enraged ? '#fbbf24' : '#f43f5e'; sctx.lineWidth = 3;
    sctx.beginPath(); sctx.arc(ex, ey, 38, 0, Math.PI * 2); sctx.stroke();
    sctx.globalCompositeOperation = 'lighter';
  }

  // Hero ultimate charge focus tint
  if (A.st === 'ult') {
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = A.id === 'phimphon' ? 'rgba(42,18,4,0.32)' : 'rgba(15,5,40,0.32)';
    sctx.fillRect(0, 0, 640, 360);
    sctx.globalCompositeOperation = 'lighter';
  }

  // Floating ambient particles (element-aware / enraged-reactive / combo-fever / dawn-golden)
  const combo = (typeof S !== 'undefined' && S && S.running) ? S.combo : 0;
  const fever = combo >= 20 ? 2 : combo >= 10 ? 1 : 0;
  const pCols = mood === 'dawn' ? ['#fef08a', '#fbbf24', '#fb923c']
    : mood === 'eclipse' ? ['#fbbf24', '#f43f5e', '#c084fc']
    : fever >= 2 ? ['#fde047', '#38bdf8', '#f472b6', '#ffffff']
    : enraged ? ['#f43f5e', '#e879f9', '#fde047']
    : bg.boss ? ['#e879f9', '#f472b6', '#fbbf24']
    : elem === 'fire' ? ['#fb923c', '#f43f5e', '#fde047']
    : elem === 'water' ? ['#67e8f9', '#38bdf8', '#e0f2fe']
    : ['#c084fc', '#f472b6', '#67e8f9'];
  const count = (bg.boss || enraged || mood === 'dawn' ? 22 : 16) + fever * 8;
  for (let i = 0; i < count; i++) {
    const seed = i * 97.31;
    const life = (gclock * (0.12 + (i % 4) * 0.04) * (enraged ? 1.7 : 1) * (1 + fever * 0.35) + (seed % 1)) % 1;
    const px = ((i * 41 + Math.sin(gclock * 0.9 + seed) * 18 + gclock * (elem === 'wind' ? 12 : 4)) % 640 + 640) % 640;
    const py = 310 - life * (310 - y0 + 20) + Math.cos(gclock * 1.4 + seed) * 4;
    if (py < y0 - 4 || py > 356) continue;
    const alpha = Math.sin(life * Math.PI) * (enraged || fever ? 0.9 : 0.65);
    const sz = (i % 5 === 0 || fever >= 2 && i % 3 === 0) ? 3 : 2;
    sctx.globalAlpha = alpha;
    sctx.fillStyle = pCols[i % pCols.length];
    sctx.fillRect(Math.round(px), Math.round(py), sz, sz);
  }
  sctx.restore();
}
let roboCv = null;
function getRoboCv() {
  if (!roboCv) { const rb = new Px(16, 12); rb.blit(ROBO.rows, 0, 0, ROBO.pal); rb.outline(OUT); roboCv = rb.toCanvas(document.createElement('canvas')); }
  return roboCv;
}
function drawStage() {
  const hs = heroArtSet(FIG.P.id);
  const sf = hs.on ? 30 : FPS;   // painted frames move at 30 fps; pixel sprites still step at FPS
  const fr = Math.floor(gclock * sf);
  if (fr === lastStageF) return;
  lastStageF = fr; cvIdx = 0;
  const gt = Math.floor(gclock * FPS) / FPS, A = FIG.P, O = FIG.E;
  if (CHARS.twins) CHARS.twins.alive = S && S.twins ? S.twins.map(t => t.hp > 0 ? 1 : 0) : [1, 1];
  const hideP = !!(typeof ST !== 'undefined' && ST && ST.hideP);
  const hideE = !!(typeof ST !== 'undefined' && ST && ST.hideE);
  const art = hs.on && (A.id === 'airin' || A.id === 'phimphon');   // painted keyframes replace hero's pixel sprite
  const eHero = (O.id === 'airin' || O.id === 'phimphon') && heroArtSet(O.id).on;
  const eart = !eHero && !!enemyArt(O);   // painted enemy still replaces its pixel sprite
  const bg = stageBgImg();
  sctx.imageSmoothingEnabled = false;
  if (bg) drawStageBackdrop(bg, A);
  else { sctx.setTransform(2, 0, 0, 2, 0, 0); sctx.drawImage(BG, 0, 0); }
  const RA = (art || hideP) ? null : renderFig(A), RO = (eart || eHero || hideE) ? null : renderFig(O);
  if (RO && S && S.enraged && O.st !== 'charge' && O.st !== 'ko') { const g = Math.floor(gclock * FPS) % 2 ? '#e879f9' : '#a855f7'; RO.px.outline(g); RO.px.outline(g + '66'); }
  const introSlide = (typeof S !== 'undefined' && S && S.introT > 0 && phase === 'fight') ? Math.pow(Math.min(1, S.introT / 0.7), 2) * 64 : 0;
  const xA = ((art || !RA) ? A.x - knock(A) : A.x + RA.pose.travel * 50 - knock(A)) - introSlide;
  const xO = ((eart || eHero || !RO) ? O.x + knock(O) : O.x - RO.pose.travel * 50 + knock(O)) + introSlide;
  // เงาใต้เท้าสำหรับสไปรต์โค้ด (ตัวละครภาพวาดมี drawGroundShadow ตามตำแหน่งเท้าจริงแล้ว)
  if (bg) {
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    const footY = GROUND * 2;
    if (!art && !hideP) drawGroundShadow(xA * 2, footY + 1, 34, 0, hs.shadow);
    if (!eart && !eHero && !hideE) drawGroundShadow(xO * 2, footY + 1, 38, 0, S && S.enraged ? 'rgba(244,63,94,0.22)' : 'rgba(232,121,249,0.14)');
  }
  sctx.setTransform(2, 0, 0, 2, 0, 0);
  if (!bg) for (const [x, useArt, hid] of [[xA, art, hideP], [xO, eart || eHero, hideE]]) if (!useArt && !hid) { sctx.fillStyle = '#140b30'; sctx.fillRect(Math.round(x) - 12, GROUND - 1, 26, 1); sctx.fillRect(Math.round(x) - 8, GROUND, 18, 1); }
  // ฝุ่นตอนพุ่ง
  const dust = (x, f, dir) => {
    if (f.st !== 'attack' || f.t < .13 || f.t > .45) return;
    const k = (f.t - .13) / .32;
    for (let i = 0; i < 4; i++) pset(x - dir * (6 + i * 4 + k * 8), GROUND - 1 - Math.round(k * 3 + (i % 2)), k > .6 ? '#6d4bd6' : '#a78bfa');
  };
  if (!hideP) dust(xA, A, 1);
  if (!hideE) dust(xO, O, -1);
  // คู่หู: บอทแมวของไอริน หรือดวงอาทิตย์จิ๋วลอยข้างพิมพ์พร (รวมถึงฝั่งคู่แข่งในโหมด PvP)
  if (!hideP) {
    const roboTravel = RA ? RA.pose.travel * 10 : (A.st === 'attack' ? Math.sin(Math.min(1, A.t / .55) * Math.PI) * 6 : 0);
    drawHeroCompanion(A.id, A.x * 2, A.st, roboTravel, false);
  }
  if (!hideE && eHero && O.st !== 'ko') {
    const eTravel = O.st === 'attack' ? Math.sin(Math.min(1, O.t / .55) * Math.PI) * 6 : 0;
    drawHeroCompanion(O.id, O.x * 2, O.st, eTravel, true);
  }
  sctx.setTransform(2, 0, 0, 2, 0, 0);
  // ออร่าท่าไม้ตาย
  if (!art && !hideP && A.st === 'ult') for (let i = 0; i < 22; i++) {
    const ph = (gclock * .8 + i * .37) % 1;
    pset(A.x - 18 + ((i * 37) % 36), GROUND - 4 - ph * 70, i % 2 ? '#e879f9' : '#c084fc');
  }
  // ตัวละครที่ความละเอียดเต็ม (640×360) + Two-Pass PixelFX (back layer behind fighters, front layer in front)
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  const fxDt = window.PFX ? stageFxUpdate(A, O, xA * 2, xO * 2, art) : 0;
  if (window.PFX) drawStageFxLayer('back');
  if (!hideE) {
    if (eHero) drawEnemyHeroArt(O, xO * 2);
    else if (eart) drawEnemyArt(O, xO * 2, S && S.enraged && O.st !== 'charge');
    else if (RO) blitSprite(RO.px, xO * 2, true, O.st === 'ko' ? O.t : 0);
    if (O.st === 'charge') drawChargeRing(xO * 2);
    if (O.id === 'overlord' && O.st !== 'ko') {
      for (let i = 0; i < 6; i++) {
        const ang = gclock * 2.2 + i * Math.PI / 3;
        const ox = Math.round(xO * 2 + Math.cos(ang) * 56), oy = Math.round(GROUND * 2 - 90 + Math.sin(ang) * 24);
        sctx.fillStyle = i % 2 ? '#fbbf24' : '#f43f5e';
        sctx.fillRect(ox - 2, oy - 2, 4, 4);
      }
    }
  }
  if (!hideP) {
    if (art) drawAirinArt(A, xA * 2); else if (RA) blitSprite(RA.px, xA * 2, false, A.st === 'ko' ? A.t : 0);
  }
  if (typeof ST !== 'undefined' && ST && ST.fx === 'glyphs' && typeof risingGlyphs === 'function') risingGlyphs(xO * 2, ST.fxT);
  if (typeof ST !== 'undefined' && ST && ST.fx === 'vortex' && typeof vortexGlyphs === 'function') vortexGlyphs(xO * 2, ST.fxT);
  if (!eart && !hideE && O.id === 'queen' && O.st !== 'ko' && !(ST && ST.end)) drawGlyphs(sctx, xO * 2, GROUND * 2 - 89, gt, 62, 10);
  if (!art && !hideP && A.st === 'attack' && A.t >= .18 && A.t < .45) slashArc(xA * 2 + 26, GROUND * 2 - 86, 46, -75, 70, 9, (A.t - .18) / .27, ARC.airin);
  if (!window.PFX && !hideE && O.st === 'attack' && O.t >= .18 && O.t < .45) slashArc(xO * 2 - 24, GROUND * 2 - 92, 58, -110, 55, 11, (O.t - .18) / .27, ARC[O.id] || ARC.oni, true);
  if (!art && !hideP && A.st === 'ult' && A.t > .3) for (let i = 0; i < 3; i++) {
    const y = GROUND * 2 - 20 - ((gclock * 140 + i * 47) % 160);
    for (let k = 0; k < 10; k++) pset(xA * 2 - 30 + i * 30 + Math.sin(y * .1 + i) * 3, y + k, k < 3 ? '#ffffff' : '#e879f9');
  }
  if (window.PFX) {
    if (fxShots.length) drawShots(fxDt, A, xA * 2, FX_ENEMY[O.id] || FX_ENEMY.oni);
    drawStageFxLayer('front');
  }
  placeFighter(P, xA * 2); placeFighter(E, xO * 2);
}
window.addEventListener('resize', () => { lastStageF = -1; });

/* Miaomi (art/shop-miaomi.png, 139×178 native pixels) animated part by part on a native-size canvas, so every
   move is a whole pixel: the upper body breathes 0/1 px, the tail sways row by row, the ear tips twitch, the
   painted sparkles twinkle and new ones pop around her. 'wave' (hello / buy / roll / bye) = a cheer hop with a
   fast tail wag and perked ears; 'poor' = ears droop and she shakes her head. Parts are found once from the
   image: tail = dark pixels flood-filled from its tip, sparkles = small islands, ears = tips above row 13. */
const MIAO = { im: new Image(), ready: false };
MIAO.im.onload = () => {
  const im = MIAO.im, W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas');
  c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, W, H).data, part = new Uint8Array(W * H);   // 0 none, 1 lower, 2 upper, 3 tail, 4 ear L, 5 ear R, 6+ sparkle
  const op = i => d[i * 4 + 3] > 0, lum = i => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2];
  const fill = (seed, ok) => { const out = [], st = [seed], seen = new Set([seed]);
    while (st.length) { const i = st.pop(); out.push(i); const x = i % W, y = (i / W) | 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x - 1, y - 1], [x + 1, y + 1], [x - 1, y + 1], [x + 1, y - 1]]) {
        const n = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen.has(n) && ok(n, nx, ny)) { seen.add(n); st.push(n); } } }
    return out; };
  const seen = new Uint8Array(W * H); MIAO.spark = [];
  for (let i = 0; i < W * H; i++) if (op(i) && !seen[i]) {
    const comp = fill(i, n => op(n)); comp.forEach(n => seen[n] = 1);
    if (comp.length <= 30) { MIAO.spark.push({ px: comp, ph: Math.random() * 6.28, sp: 1.5 + Math.random() * 2 }); comp.forEach(n => part[n] = 5 + MIAO.spark.length); }
  }
  let tip = -1;   // tail tip: the darkest opaque pixel near the top right
  for (let y = 60; y < 80 && tip < 0; y++) for (let x = W - 1; x > 112; x--) { const i = y * W + x; if (op(i) && lum(i) < 200) { tip = i; break; } }
  if (tip >= 0) fill(tip, (n, x, y) => x >= 112 && y < 140 && op(n) && !part[n] && lum(n) < 480).forEach(n => part[n] = 3);
  for (let i = 0; i < W * H; i++) if (op(i) && !part[i]) { const x = i % W, y = (i / W) | 0;
    part[i] = y < 13 && x >= 34 && x <= 60 ? 4 : y < 15 && x >= 80 && x <= 108 ? 5 : y < 118 ? 2 : 1; }
  Object.assign(MIAO, { W, H, d, part, ready: true, out: new ImageData(W, H), fx: [] });
};
MIAO.im.src = 'art/shop-miaomi.png';
function drawMiaomi(cv, st, t, dt) {
  const { W, H, d, part, out } = MIAO, o = out.data, T = gclock;
  o.fill(0);
  const breath = Math.sin(T * 2.4) > .2 ? 1 : 0;
  const cheer = st === 'wave' ? Math.round(2 * Math.abs(Math.sin(t * 14)) * Math.max(0, 1 - t)) : 0;
  const up = breath - cheer;
  const twitch = st === 'idle' && (T % 4.2) < .16;               // a quick ear flick every few seconds
  const droop = st === 'poor' ? 2 : 0, perk = st === 'wave' && t < .6 ? -1 : 0;
  const wag = st === 'wave' ? 9 : st === 'poor' ? 1.2 : 2.2, amp = st === 'wave' ? 4 : 2.5;
  const put = (i, x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const j = (y * W + x) * 4; o[j] = d[i * 4]; o[j + 1] = d[i * 4 + 1]; o[j + 2] = d[i * 4 + 2]; o[j + 3] = d[i * 4 + 3]; };
  // tail first (it's behind her): each row slides by a sine that grows toward the tip
  for (let i = 0; i < W * H; i++) if (part[i] === 3) { const x = i % W, y = (i / W) | 0, k = Math.max(0, (146 - y) / 80);
    put(i, x + Math.round(amp * k * k * Math.sin(T * wag - k * 2.2)), y); }
  for (let i = 0; i < W * H; i++) { const p = part[i]; if (!p || p === 3 || p > 5) continue; const x = i % W, y = (i / W) | 0;
    if (p === 1) put(i, x, y);
    else if (p === 2) put(i, x, y + up);
    else { const side = p === 4 ? -1 : 1, lift = y < 7 ? 1 : 0;     // ear tips: flick outward, droop when sad
      put(i, x + (twitch && p === 5 ? side * lift : 0) + (droop ? -side * lift : 0), y + up + (droop ? droop * lift : perk * lift)); } }
  // painted sparkles twinkle
  for (const s of MIAO.spark) { const a = .5 + .5 * Math.sin(T * s.sp + s.ph); if (a < .35) continue;
    for (const i of s.px) { const x = i % W, y = (i / W) | 0, j = (y * W + x) * 4; o[j] = d[i * 4]; o[j + 1] = d[i * 4 + 1]; o[j + 2] = d[i * 4 + 2]; o[j + 3] = Math.round(d[i * 4 + 3] * Math.min(1, a * 1.3)); } }
  // new sparkles pop around her head (more when happy)
  if (Math.random() < (st === 'wave' ? .5 : .06)) MIAO.fx.push({ x: 8 + Math.random() * (W - 16), y: 4 + Math.random() * 70, t: 0 });
  MIAO.fx = MIAO.fx.filter(f => (f.t += dt) < .6);
  for (const f of MIAO.fx) { const r = f.t < .3 ? (f.t < .12 ? 0 : 1) : f.t < .45 ? 1 : 0, x = Math.round(f.x), y = Math.round(f.y);
    const dot = (px, py, c) => { if (px < 0 || py < 0 || px >= W || py >= H) return; const j = (py * W + px) * 4; if (o[j + 3]) return; o[j] = c[0]; o[j + 1] = c[1]; o[j + 2] = c[2]; o[j + 3] = 255; };
    dot(x, y, [255, 246, 190]); for (let k = 1; k <= r; k++) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + ax * k, y + ay * k, [251, 191, 36]); }
  cv.getContext('2d').putImageData(out, 0, 0);
}
function drawShopCat(dt) {
  SHOP.t += dt;
  if (SHOP.st !== 'idle' && SHOP.t > (SHOP.st === 'poor' ? .6 : 1)) { SHOP.st = 'idle'; SHOP.t = 0; }
  const cv = $('#shopCat'), t = SHOP.t;
  if (MIAO.ready) drawMiaomi(cv, SHOP.st, t, dt);
  let x = 0, y = 0;   // whole-figure hop / head shake, whole screen pixels only
  if (SHOP.st === 'wave') y = -Math.round(10 * Math.max(0, Math.sin(Math.min(1, t / .45) * Math.PI)));
  if (SHOP.st === 'poor') x = Math.round(5 * Math.sin(t * 40) * Math.max(0, 1 - t / .5));
  cv.style.transform = `translate(${x}px,${y}px)`;
}
