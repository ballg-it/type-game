'use strict';
/* ================= PvP: ดวลออนไลน์ (PeerJS, เครื่องต่อเครื่อง) ================= */
// แต่ละฝั่งเป็นเจ้าของเลือดตัวเอง: ตีเบา/กลาง = ดาเมจทันที · คำแรง = "ท่าหนัก" ส่งไปให้อีกฝั่งพิมพ์กัน (กันท้าย = สวนกลับ)
const PVP = { hp: 500, charge: 2.4, heavy: 1.4, comboCap: 10, ultGain: 0.6, prefix: 'typegame-duel-v1-', timeout: 8000, lib: ['https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'] };
const PVP_OPEN = { th: 'ดวล', en: 'duel' };
const PV_CODE = [['🐘','ช้าง','elephant'],['🐴','ม้า','horse'],['🐟','ปลา','fish'],['🐦','กา','raven'],['🐻','หมี','bear'],['🦉','นกฮูก','owl'],
  ['🦁','สิงโต','lion'],['🦒','ยีราฟ','giraffe'],['🐒','ลิง','monkey'],['🐍','งู','snake'],['🐄','วัว','cow'],['🦘','จิงโจ้','kangaroo'],
  ['🦈','ฉลาม','shark'],['🐢','เต่า','turtle'],['🐱','แมว','cat'],['🦆','เป็ด','duck']];
const PV_W = { host: { th: 'สร้าง', en: 'host' }, join: { th: 'เข้า', en: 'join' }, back: { th: 'ออก', en: 'back' }, again: { th: 'อีก', en: 'again' } };
const PV = { step: 'home', role: null, peer: null, conn: null, code: [], buf: '', opts: [], stat: '', opp: {}, me: {}, last: null, series: { me: 0, opp: 0, draws: 0 } };
const pvLang = () => cfg.mode === 'en' ? 'en' : cfg.mode === 'bi' && Math.random() < .5 ? 'en' : 'th';
const pvWord = w => { const l = pvLang(); return makeWord(w[l], l, 'pv'); };
const pvCodeTxt = c => c.map(i => PV_CODE[i][0] + ' ' + PV_CODE[i][1]).join(' · ');
const pvBusy = () => !!(R && R.pvp && S && S.pvOut);   // ท่าหนักลูกก่อนยังไม่จบ → ห้ามปล่อยซ้ำ
const pvSend = m => { try { PV.conn && PV.conn.open !== false && PV.conn.send(m); } catch (e) {} };

function pvLoad() {
  if (window.Peer) return Promise.resolve();
  const one = src => new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = src; s.onload = () => window.Peer ? ok() : no(); s.onerror = no; document.head.appendChild(s);
  });
  return PVP.lib.reduce((p, src) => p.catch(() => one(src)), Promise.reject());   // unpkg ไม่ได้ → ลอง jsDelivr
}
function showPvp(step = 'home') {
  phase = 'pvp';
  updatePauseBtn();
  ['#startScr', '#resultScr', '#metaScr', '#pickScr', '#chScr', '#shopScr'].forEach(q => $(q).hidden = true);
  $('#pvpScr').hidden = false;
  if (typeof enterScr === 'function') enterScr($('#pvpScr'));
  blurKB(); focusKB();
  pvStep(step);
}
function pvStep(step, stat = '') {
  PV.step = step; PV.stat = stat; PV.buf = ''; setKb('');
  const back = { icon: '🏠', name: 'กลับ Lobby', desc: 'ตัดการเชื่อมต่อ', w: pvWord(PV_W.back), fn: pvLeave };
  if (step === 'home') PV.opts = [
    { icon: '🏠', name: 'สร้างห้อง', desc: 'ได้รหัส 3 คำไปบอกเพื่อน', w: pvWord(PV_W.host), fn: pvHost },
    { icon: '🚪', name: 'เข้าห้อง', desc: 'พิมพ์รหัส 3 คำของเพื่อน', w: pvWord(PV_W.join), fn: () => { PV.code = []; pvStep('join'); } }, back];
  else if (step === 'join') PV.opts = PV_CODE.flatMap((c, i) => [c[1], c[2]].map((t, k) => ({ code: i, chip: true, w: makeWord(t, k ? 'en' : 'th', 'pv'), fn: () => pvCodeAdd(i) }))).concat(back);
  else if (step === 'over') PV.opts = [{ icon: '🔁', name: 'ดวลอีกตา', desc: 'รอคู่แข่งกดด้วย', w: pvWord(PV_W.again), fn: pvAgain, off: !PV.conn }, back];
  else PV.opts = [back];   // loading / wait / connecting
  pvRender(true);
}
function pvRender(rebuild) {
  const st = PV.step;
  $('#pvTitle').textContent = st === 'over' ? PV.last.title : '⚔ ดวลออนไลน์';
  $('#pvSub').textContent = st === 'over' ? PV.last.sub : 'สู้กับเพื่อนแบบเรียลไทม์ · ต่างคนต่างเลือกภาษาที่พิมพ์ได้ · ไม่มีอัปเกรด เลือด ' + PVP.hp + ' เท่ากัน';
  let body = '';
  if (st === 'home') body = `<ul class="rules"><li><b>ตีเบา/กลาง:</b> โดนทันที (ไม่ทำคอมโบอีกฝั่งหลุด)</li>` +
    `<li><b>คำแรง 🔥 = ท่าหนัก ×${PVP.heavy}:</b> ส่งไปให้คู่แข่งพิมพ์กันภายใน ${PVP.charge} วิ — เริ่มพิมพ์ในช่วงทองท้ายแถบแล้วจบทัน = สวนกลับ · โดนเต็มๆ คอมโบหลุด</li>` +
    `<li>${IS_TOUCH ? '<b>ท่าไม้ตาย</b> แตะแถบท่าไม้ตายเมื่อเกจเต็ม (กันไม่ได้)' : '<b>ท่าไม้ตาย</b> <kbd>Tab</kbd> กันไม่ได้'} · พิมพ์ผิดคอมโบหลุดเหมือนเดิม · ไม่มีปุ่มหยุดเกม</li></ul>`;
  if (st === 'wait') body = `<div class="sub" style="text-align:center;margin:0">รหัสห้อง — บอกเพื่อนให้พิมพ์ (ไทยหรืออังกฤษก็ได้)</div><div class="pvcode">` +
    PV.code.map(i => `<div>${PV_CODE[i][0]} ${PV_CODE[i][1]}<small>${PV_CODE[i][2]}</small></div>`).join('') + `</div>` +
    `<div class="pvlink">${IS_TOUCH && navigator.share ? '<button type="button" id="pvShare">📤 แชร์ลิงก์เชิญ</button>' : ''}<button type="button" id="pvCopy">📋 คัดลอกลิงก์เชิญ</button></div>`;
  if (st === 'join' || (st === 'connecting' && PV.role === 'join')) {
    const canDel = st === 'join' && PV.code.length > 0;
    body = `<div class="pvcode">` + [0, 1, 2].map(k => PV.code[k] != null ? `<div class="${canDel && k === PV.code.length - 1 ? 'can-del' : ''}" data-slot="${k}">${PV_CODE[PV.code[k]][0]} ${PV_CODE[PV.code[k]][1]}<small>${PV_CODE[PV.code[k]][2]}</small></div>` : `<div class="empty">คำที่ ${k + 1}</div>`).join('') + `</div>`;
    if (st === 'join') body += `<div class="metas" id="pvChips">` + PV_CODE.map((c, i) => `<button type="button" class="upc" data-c="${i}"><div class="nm">${c[0]} ${c[1]}</div><div class="w" data-k="0"></div><div class="w" data-k="1"></div></button>`).join('') + `</div>` +
      `<div class="sub" style="text-align:center;margin:8px 0 0">${IS_TOUCH ? `<button type="button" id="pvDel" class="pv-del"${PV.code.length ? '' : ' disabled'}>⌫ ลบคำล่าสุด</button>` : '<kbd>Backspace</kbd> ลบคำล่าสุด'}</div>`;
  }
  if (st === 'over') body = PV.last.html;
  if (rebuild) {
    $('#pvBody').innerHTML = body;
    const cards = PV.opts.filter(o => !o.chip);
    $('#pvCards').innerHTML = cards.map((o, i) => `<button type="button" class="upc${o.off ? ' sold' : ''}" data-i="${i}"><div class="ic">${o.icon}</div><div class="nm">${esc(o.name)}</div><div class="ds">${esc(o.desc)}</div><div class="w"></div></button>`).join('');
    $('#pvCards').querySelectorAll('.upc').forEach(b => b.onclick = () => pvDo(cards[+b.dataset.i]));
    $('#pvBody').querySelectorAll('[data-c]').forEach(b => b.onclick = () => pvCodeAdd(+b.dataset.c));
    $('#pvBody').querySelectorAll('.pvcode .can-del').forEach(d => d.onclick = () => pvBack());
    const del = $('#pvDel'); if (del) del.onclick = () => pvBack();
    const inviteUrl = () => location.href.split('#')[0] + '#duel=' + PV.code.join('-');
    const sh = $('#pvShare'); if (sh) sh.onclick = () => {
      navigator.share({ title: 'Type Game PvP', text: 'มาดวลพิมพ์เร็วกัน! รหัสห้อง: ' + pvCodeTxt(PV.code), url: inviteUrl() }).catch(() => {});
    };
    const cp = $('#pvCopy'); if (cp) cp.onclick = () => {
      const url = inviteUrl();
      const copyFallback = () => {
        const ta = document.createElement('textarea'); ta.value = url; ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch {}
        ta.remove();
        toast(ok ? 'คัดลอกลิงก์แล้ว — ส่งให้เพื่อนได้เลย' : 'คัดลอกไม่สำเร็จ: ' + url);
      };
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('คัดลอกลิงก์แล้ว — ส่งให้เพื่อนได้เลย'), copyFallback);
      focusKB();
    };
  }
  $('#pvStat').textContent = PV.stat;
  const cards = PV.opts.filter(o => !o.chip);
  $('#pvCards').querySelectorAll('.upc').forEach((el, i) => {
    const o = cards[i], m = match(PV.buf, o.w);
    el.querySelector('.w').innerHTML = wordHTML(o.w, o.off ? '' : PV.buf);
    el.classList.toggle('off', PV.buf !== '' && !m.ok); el.classList.toggle('lock', PV.buf !== '' && m.ok && !o.off);
  });
  $('#pvBody').querySelectorAll('[data-c]').forEach(el => {
    const ws = PV.opts.filter(o => o.code === +el.dataset.c);
    let any = false;
    el.querySelectorAll('.w').forEach((d, k) => { d.innerHTML = wordHTML(ws[k].w, PV.buf); any = any || match(PV.buf, ws[k].w).ok; });
    el.classList.toggle('off', PV.buf !== '' && !any); el.classList.toggle('lock', PV.buf !== '' && any);
  });
}
function pvInput() {
  let v = kb.value.replace(/[`~_\s]/g, '');
  let ok = PV.opts.filter(o => !o.off && match(v, o.w).ok);
  if (!ok.length && composing && PV.buf === '' && [...v].length > 1) {
    const last = [...v].at(-1);
    const okLast = PV.opts.filter(o => !o.off && match(last, o.w).ok);
    if (okLast.length) { v = last; ok = okLast; setKb(v); }
  }
  if (v === '' || ok.length) {
    if ([...v].length > [...PV.buf].length) SFX.tick([...v].length);
    PV.buf = v; setKb(v);
    const done = ok.find(o => match(v, o.w).full);
    if (done) pvDo(done); else pvRender();
    return;
  }
  const prevOk = PV.opts.filter(o => !o.off && match(PV.buf, o.w).ok).map(o => o.w);
  setKb(PV.buf);
  if (typeof checkLayoutMismatch === 'function' && checkLayoutMismatch(v, PV.buf, prevOk)) return;
  SFX.err(); anim(PV.step === 'join' ? $('#pvChips') : $('#pvCards'), 'err', 230);
}
function pvDo(o) { if (phase !== 'pvp' || o.off) return; PV.buf = ''; setKb(''); SFX.uiOk(); o.fn(); focusKB(); }
// Backspace (ช่องว่าง) = ลบคำรหัสล่าสุด → กลับหน้าแรกดวล → กลับ Lobby · Esc = ถอยทีละหน้า (ข้ามการลบคำ)
function pvBack(esc) {
  if (PV.step === 'join' && PV.code.length && !esc) { PV.code.pop(); pvRender(true); return; }
  if (PV.step === 'join') { pvStep('home'); return; }
  pvLeave();
}
function pvCodeAdd(i) {
  if (PV.step !== 'join') return;
  PV.code.push(i); PV.buf = ''; setKb('');
  if (PV.code.length < 3) return pvRender(true);
  pvJoin(PV.code.slice());
}

/* ---------- การเชื่อมต่อ ---------- */
function pvReset() {
  clearTimeout(PV.joinTimer); PV.joinTimer = null;
  try { PV.conn && PV.conn.close(); } catch (e) {}
  try { PV.peer && PV.peer.destroy(); } catch (e) {}
  PV.conn = PV.peer = null; PV.opp = {}; PV.me = {}; PV.series = { me: 0, opp: 0, draws: 0 };
}
function pvFail(msg) { pvReset(); if (phase === 'pvp') pvStep('home', '⚠ ' + msg); }
function pvErrMsg(e) {
  const t = e && e.type;
  return t === 'peer-unavailable' ? 'ไม่พบห้องนี้ — เช็กรหัสอีกที หรือให้เพื่อนสร้างห้องใหม่'
    : t === 'network' || t === 'server-error' || t === 'socket-error' ? 'ต่อเซิร์ฟเวอร์จับคู่ไม่ได้ — เช็กอินเทอร์เน็ต'
    : t === 'browser-incompatible' ? 'เบราว์เซอร์นี้ไม่รองรับการดวลออนไลน์' : 'เชื่อมต่อไม่สำเร็จ (' + (t || e) + ')';
}
function pvHost(tries = 0) {
  pvReset(); PV.role = 'host';
  pvStep('loading', 'กำลังสร้างห้อง…');
  pvLoad().then(() => {
    if (PV.step !== 'loading') return;
    PV.code = [0, 1, 2].map(() => Math.floor(Math.random() * PV_CODE.length));
    const peer = PV.peer = new Peer(PVP.prefix + PV.code.join('-'));
    peer.on('open', () => PV.peer === peer && pvStep('wait', 'รอเพื่อนเข้าห้อง…'));
    peer.on('connection', c => {
      if (PV.conn) { c.on('open', () => c.close()); return; }
      pvBind(c);
    });
    peer.on('error', e => {
      if (PV.peer !== peer) return;
      if (e.type === 'unavailable-id' && tries < 4) { pvReset(); return pvHost(tries + 1); }
      pvFail(pvErrMsg(e));
    });
  }, () => pvFail('โหลดระบบออนไลน์ไม่ได้ — ต้องต่ออินเทอร์เน็ต'));
}
function pvJoin(code) {
  pvReset(); PV.role = 'join'; PV.code = code;
  pvStep('connecting', 'กำลังเข้าห้อง ' + pvCodeTxt(code) + ' …');
  PV.joinTimer = setTimeout(() => {
    if (phase === 'pvp' && PV.step === 'connecting') pvFail('เชื่อมต่อช้าเกินไป — เช็กเน็ตหรือลองสร้างห้องใหม่ (เน็ตมือถือบางเครือข่ายอาจบล็อก P2P)');
  }, 15000);
  pvLoad().then(() => {
    if (PV.step !== 'connecting') return;
    const peer = PV.peer = new Peer();
    peer.on('open', () => { if (PV.peer === peer) pvBind(peer.connect(PVP.prefix + code.join('-'), { reliable: true })); });
    peer.on('error', e => { if (PV.peer === peer) pvFail(pvErrMsg(e)); });
  }, () => pvFail('โหลดระบบออนไลน์ไม่ได้ — ต้องต่ออินเทอร์เน็ต'));
}
function pvBind(c) {
  PV.conn = c;
  c.on('open', () => {
    clearTimeout(PV.joinTimer); PV.joinTimer = null;
    PV.lastRx = Date.now();
    pvSend({ t: 'hi', mode: cfg.mode, hero: cfg.hero || 'airin', v: 1 });
    if (PV.role === 'host') pvGo(); else pvStep('connecting', 'เข้าห้องแล้ว! รอเริ่ม…');
  });
  c.on('data', pvMsg);
  c.on('close', () => { if (PV.conn === c) pvDrop(); });
  c.on('error', () => { if (PV.conn === c) pvDrop(); });
}
function pvDrop() {
  PV.conn = null;
  if (S && R.pvp && S.running) { PV.forfeit = true; toast('คู่แข่งหลุดการเชื่อมต่อ — ชนะโดยปริยาย'); endFight(true); return; }
  if (phase === 'pvp') {
    if (PV.step === 'over') { PV.opts.forEach(o => { if (o.fn === pvAgain) o.off = true; }); PV.stat = 'คู่แข่งออกจากห้องแล้ว'; pvRender(true); }
    else pvFail('การเชื่อมต่อหลุด');
  }
}
// Heartbeat: a crashed tab, closed laptop or dropped network never sends 'close', so the other side would wait
// forever. Timers (not requestAnimationFrame) keep running in background tabs, so switching tabs is not a forfeit.
setInterval(() => {
  if (!PV.conn) return;
  pvSend({ t: 'hb' });
  if (PV.lastRx && Date.now() - PV.lastRx > PVP.timeout) { const c = PV.conn; pvDrop(); try { c.close(); } catch (e) {} }
}, 1000);
// มือถือ: สลับไปแอปแชตเพื่อส่งลิงก์เชิญแล้วกลับมา → ต่อสัญญาณ PeerJS ให้อัตโนมัติ + ปิดแท็บแจ้งคู่แข่งทันที
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && phase === 'pvp' && PV.step === 'wait' && PV.peer && PV.peer.disconnected && !PV.peer.destroyed) {
    try { PV.peer.reconnect(); toast('กำลังเชื่อมห้องกลับอัตโนมัติ…'); } catch {}
  }
});
window.addEventListener('pagehide', () => { if (PV.conn) { pvSend({ t: 'bye' }); pvReset(); } });
function pvLeave() {
  pvSend({ t: 'bye' }); pvReset(); PV.step = 'home';
  $('#pvpScr').hidden = true;
  R = newRun(); FOE = ENEMIES[0]; FIG.E.id = FOE.sprite;
  S = freshState(); [0, 1, 2].forEach(newSlotWord); renderWords();
  toMenu();
}
const MODE_TXT = { th: '🇹🇭 ไทย', en: '🇬🇧 อังกฤษ', bi: '🔀 สองภาษา' };

/* ---------- ข้อความจากคู่แข่ง ---------- */
function pvMsg(m) {
  if (!m || typeof m !== 'object') return;
  PV.lastRx = Date.now();
  if (m.t === 'hb') return;
  const live = S && R.pvp && S.pvLive;
  switch (m.t) {
    case 'hi':
      PV.opp.mode = MODE_TXT[m.mode] ? m.mode : 'th';
      PV.opp.hero = (typeof HEROES !== 'undefined' && HEROES[m.hero]) ? m.hero : 'airin';
      if (R.pvp) {
        FOE.name = 'คู่แข่ง · ' + MODE_TXT[PV.opp.mode];
        FOE.sprite = PV.opp.hero; FIG.E.id = PV.opp.hero; lastStageF = -1;
        $('#eName').textContent = FOE.name; setPortrait();
      }
      break;
    case 'go': if (PV.role === 'join') pvCountdown(); break;
    case 'again': PV.opp.again = true; if (PV.step === 'over') { if (!PV.me.again) SFX.notify(); PV.stat = PV.me.again ? 'เริ่มแล้ว!' : 'คู่แข่งอยากดวลอีกตา — พิมพ์ ' + PV.opts[0].w.text; pvRender(); } if (PV.role === 'host' && PV.me.again) pvGo(); break;
    case 'bye': pvDrop(); break;
    case 'ko': PV.oppKO = true; if (S && R.pvp && S.running) endFight(true); break;
  }
  if (!live) return;
  const n = v => Math.max(0, Math.min(999, Math.round(+v || 0)));
  switch (m.t) {
    case 'st':
      S.pvOpp = { ult: n(m.ult), combo: n(m.combo) };
      if (performance.now() > S.pvHold || n(m.hp) < S.ehp) S.ehp = Math.min(S.emax, n(m.hp));
      break;
    case 'hit': pvTakeHit(n(m.dmg), m.k); break;
    case 'hv': S.pvQ.push(n(m.dmg)); break;
    case 'blk':
      S.pvOut = false; renderWords();
      play(FIG.P, 'attack');
      setTimeout(() => { if (!S.running) return; play(FIG.E, 'block'); anim(E, 'shield', 460); spark(E, 'blue'); SFX.block(); fx('msg', m.c ? 'โดนสวนกลับ!' : 'ถูกกันไว้!', E, 0, -30); }, HIT_DELAY);
      break;
    case 'land': {
      const dmg = n(m.dmg);
      S.pvOut = false; renderWords();
      SFX.whoosh();
      play(FIG.P, 'attack');
      S.ehpVis = S.ehp; S.ehpVisAt = gclock + HIT_DELAY / 1000;
      setTimeout(() => { if (!S.running) return; S.ehpVisAt = 0; S.ehpVis = S.ehp; hurtE(); spark(E); SFX.hit(1); SFX.crit(); fx('big', '🔥 -' + dmg, E); shake(2); hitstop(110); }, HIT_DELAY);
      S.ehp = Math.max(0, S.ehp - dmg); S.pvHold = performance.now() + 500; S.pvDealt += dmg; addUlt(dmg * 0.8);
      pvSend({ t: 'disrupt', kind: Math.random() < 0.5 ? 'trap' : 'stealth' });
      break;
    }
    case 'disrupt': pvApplyDisrupt(m.kind); break;
    case 'clash': pvStartClash(m.th || m.en ? { th: m.th, en: m.en, id: m.id } : { word: m.word, lang: m.lang, id: m.id }); break;
    case 'clashWin': pvLoseClash(m.id); break;
    case 'ult': play(FIG.E, 'ult'); SFX.warn(); fx('bad', 'คู่แข่งร่ายท่าไม้ตาย!', E, 0, -40); break;
    case 'ultx': play(FIG.E, 'idle'); fx('msg', 'ท่าไม้ตายคู่แข่งพลาด', E, 0, -40); break;
  }
}
function pvTakeHit(dmg, k) {
  play(FIG.E, 'attack');
  setTimeout(() => {
    if (!S.running) return;
    play(FIG.P, 'hurt'); SFX.hurt(); fx('hurtp', '-' + dmg, P);
    if (k === 'ult' || k === 'counter' || k === 'clash') {
      flash('red'); shake(k === 'ult' ? 3 : 2); hitstop(k === 'ult' ? 200 : 120); spark(P, k === 'ult' ? 'huge' : '');
      if (k !== 'clash') fx('bad', k === 'ult' ? 'โดนท่าไม้ตาย!' : 'โดนสวนกลับ!', P, 0, -40);
      if (S.combo >= 5) SFX.comboBreak();
      if (S.combo >= 3) fx('bad', 'คอมโบหลุด', P, 0, -60);
      S.combo = 0; renderWords();
    } else hitstop(40);
    S.php = Math.max(0, S.php - dmg); S.pvTaken += dmg;
    if (S.php <= 0) endFight(false);
  }, HIT_DELAY);
}
// เรียกจาก dealDamage(): ตีเบา/กลาง/สวนกลับ/ท่าไม้ตาย = ดาเมจทันที
function pvDeal(dmg, kind) {
  S.ehp = Math.max(0, S.ehp - dmg); S.pvHold = performance.now() + 500; S.pvDealt += dmg;
  pvSend({ t: 'hit', dmg, k: kind });
}
// คำแรง = ท่าหนักให้คู่แข่งพิมพ์กัน
function pvHeavy(w, dmg) {
  addCombo(); S.stats.words++; S.stats.heavy = (S.stats.heavy || 0) + 1;
  play(FIG.P, 'charge'); SFX.warn();
  fx('gold', '⚡ ท่าหนัก ' + dmg + '!', P, 0, -50);
  pvSend({ t: 'hv', dmg }); S.pvOut = true;
  newSlotWord(2); anim($('#s2'), 'pop', 260);
}
function pvOnCombo(combo) {
  if (!R || !R.pvp || !S || !S.running || !PV.conn) return;
  if (combo > 0 && combo % 10 === 0) {
    pvSend({ t: 'disrupt', kind: Math.random() < 0.5 ? 'trap' : 'stealth' });
    fx('gold', '⚡ ส่งคำป่วนคู่แข่ง!', P, 0, -68);
  }
}
function pvApplyDisrupt(kind) {
  if (!S || !S.running) return;
  if (kind === 'trap' && S.slots.some(w => w && w.trap)) return;
  const cand = [0, 1].filter(i => {
    const w = S.slots[i];
    return w && !w.trap && !w.stealth && (!S.buf || !match(S.buf, w).ok);
  });
  if (!cand.length) return;
  const i = pick(cand), w = S.slots[i];
  if (kind === 'trap') {
    w.trap = true; w.born = gclock; w.elem = null;
    fx('bad', '☠️ โดนวางกับดัก!', P, 0, -45);
  } else {
    w.stealth = true; w.born = gclock;
    fx('bad', '👁️ คำพรางตา!', P, 0, -45);
  }
  SFX.warn();
  renderWords();
}
function pvStartClash(data, legacyLang) {
  if (!S || !S.running || !data) return;
  let l, text, cid;
  if (typeof data === 'string') {
    l = legacyLang === 'en' ? 'en' : 'th';
    text = data;
    cid = 0;
  } else if (data.th || data.en) {
    l = pvLang();
    text = data[l] || data.th || data.en;
    if (!data[l]) l = data.th ? 'th' : 'en';
    cid = data.id || 0;
  } else {
    l = data.lang === 'en' ? 'en' : 'th';
    text = data.word;
    cid = data.id || 0;
  }
  if (!text) return;
  S.pvClash = makeWord(text, l, 'clash');
  S.pvClash.cid = cid;
  S.pvClashUntil = gclock + 15;
  const el = $('#pvClash');
  if (el) {
    el.innerHTML = `<span class="lbl">⚡ CLASH! พิมพ์แข่งก่อนใคร (+45 ดาเมจ · ขโมย +20% ULT)</span><div class="w">${wordHTML(S.pvClash)}</div>`;
    el.hidden = false;
    el.classList.add('show');
  }
  SFX.warn();
  renderWords();
}
function pvClearClash() {
  if (S) { S.pvClash = null; S.pvClashUntil = 0; }
  const el = $('#pvClash');
  if (el) { el.hidden = true; el.classList.remove('show'); }
}
function pvWinClash() {
  if (!S || !S.running || !S.pvClash) return;
  const cid = S.pvClash.cid || 0;
  pvClearClash();
  pvSend({ t: 'clashWin', id: cid });
  pvDeal(45, 'clash');
  addUlt(20);
  SFX.crit();
  fx('gold', '⚡ CLASH WIN! -45', E, 0, -35);
  fx('msg', '+20% ULT', P, 24, -45);
}
function pvLoseClash(cid) {
  if (!S || !S.running || !S.pvClash) return;
  if (cid && S.pvClash.cid && cid !== S.pvClash.cid) return;
  pvClearClash();
  S.ult = Math.max(0, S.ult - 20);
  SFX.err();
  fx('bad', '⚡ แพ้ CLASH! -20% ULT', P, 0, -45);
  revalidate();
}
function pvTick(ts) {
  if (!S || !S.running) return;
  if (S.pvClash && S.pvClashUntil && gclock >= S.pvClashUntil) {
    pvClearClash();
    revalidate();
  }
  if (PV.role === 'host' && !S.pvClash && S.pvNextClash && gclock >= S.pvNextClash) {
    S.pvNextClash = gclock + 25;
    S.pvClashSeq = (S.pvClashSeq || 0) + 1;
    const thPool = (WORDS.th && WORDS.th.m && WORDS.th.m.length) ? WORDS.th.m : WORDS.en.m;
    const enPool = (WORDS.en && WORDS.en.m && WORDS.en.m.length) ? WORDS.en.m : WORDS.th.m;
    const payload = { th: pick(thPool), en: pick(enPool), id: S.pvClashSeq };
    pvStartClash(payload);
    pvSend({ t: 'clash', ...payload });
  }
  if (ts - (PV.lastSt || 0) < 150) return;
  PV.lastSt = ts;
  pvSend({ t: 'st', hp: Math.ceil(S.php), ult: Math.floor(S.ult), combo: S.combo });
}

/* ---------- เริ่ม / จบไฟต์ ---------- */
function pvGo() { PV.me.again = PV.opp.again = false; pvSend({ t: 'go' }); pvCountdown(); }
function pvCountdown() {
  if (!PV.conn) return;
  $('#pvpScr').hidden = true;
  startPvpFight();
  S.running = false; phase = 'busy';
  [3, 2, 1].forEach((k, i) => setTimeout(() => { if (R.pvp && S.pvLive) { banner(String(k), IS_TOUCH ? 'แตะจอหรือปุ่ม ⌨ เพื่อเปิดแป้นพิมพ์รอ…' : 'เตรียมนิ้วให้พร้อม…'); tone(520, 0.12, 'square', 0.1); } }, i * 900));
  setTimeout(() => {
    if (!R.pvp || !S.pvLive) return;
    if (!PV.conn) { PV.forfeit = true; S.running = true; return endFight(true); }
    banner('ดวล!', 'คำแรง 🔥 = ท่าหนัก · ศัตรูปล่อยท่าหนัก ให้พิมพ์คำกัน');
    tone(880, 0.25, 'square', 0.12);
    S.running = true; phase = 'fight'; loadUltFrames(); S.activeTime = 0; S.stats.start = performance.now(); setKb(''); focusKB(true);
  }, 2700);
}
function startPvpFight() {
  R = newRun();
  Object.assign(R, { pvp: true, revive: 0, shields: 0, php: PVP.hp, pmax: PVP.hp, at: { layer: 0 }, trail: [], mutators: [], scrolls: [] });
  Object.assign(R.mod, {
    atk: 1, fast: 1, heavy: PVP.heavy, speedCrit: 1.25, elemMult: 1.5,
    forgive: false, shieldEvery: 0, counterWin: 0, counterMult: 1,
    ultGain: PVP.ultGain, stamCost: 1, leech: 0, comboCap: PVP.comboCap, letters: {}
  });
  FOE = { id: 'pvp', name: 'คู่แข่ง' + (PV.opp.mode ? ' · ' + MODE_TXT[PV.opp.mode] : ''), icon: '⚔', sprite: PV.opp.hero || 'airin', hp: PVP.hp, dmg: 1, idle: 1, charge: 1, words: WORDS,
    trait: { th: 'ผู้เล่นจริง — ระวังท่าหนัก!', en: 'ผู้เล่นจริง — ระวังท่าหนัก!' } };
  PV.meKO = PV.oppKO = PV.forfeit = false; PV.lastSt = 0;
  startFight();
  Object.assign(S, { ehp: PVP.hp, emax: PVP.hp, ult: 0, pvQ: [], pvOpp: { ult: 0, combo: 0 }, pvHold: 0, pvDealt: 0, pvTaken: 0, pvLive: true, pvClash: null, pvClashUntil: 0, pvClashSeq: 0, pvNextClash: gclock + 25 });
  S.enemy.t = Infinity;
  const hasSeries = PV.series && (PV.series.me + PV.series.opp + PV.series.draws > 0);
  $('#wave').textContent = '⚔ PvP · ' + MODE_TXT[cfg.mode] + (hasSeries ? ` · ${PV.series.me}–${PV.series.opp}` : '');
  $('#bottom .hint').innerHTML = '<kbd>Tab</kbd> ท่าไม้ตาย · 🔥 คำแรง = ท่าหนักให้คู่แข่งกัน · ไม่มีหยุดเกม';
  setText($('#eTag'), 'PvP');
  renderWords();
}
function pvEnd(win) {
  S.pvLive = false;
  if (!win) { PV.meKO = true; pvSend({ t: 'ko' }); }
  phase = 'busy';
  setTimeout(() => {
    play(win ? FIG.E : FIG.P, 'ko'); play(win ? FIG.P : FIG.E, 'win');
    fx(win ? 'big' : 'hurtp', win ? 'K.O.!' : 'แพ้...', win ? E : P, 0, -30);
    win ? SFX.win() : SFX.lose();
  }, 380);
  setTimeout(() => pvResult(win), 1800);
}
function pvResult(win) {
  const st = S.stats, dur = S.activeTime || Math.max(0, (st.end - st.start) / 1000), min = Math.max(1 / 60, dur / 60);
  const draw = PV.meKO && PV.oppKO;
  const wpm = Math.round(st.correct / 5 / min), acc = st.correct + st.errors ? st.correct / (st.correct + st.errors) * 100 : 100;
  const secs = Math.round(dur);
  if (!PV.series) PV.series = { me: 0, opp: 0, draws: 0 };
  if (draw) PV.series.draws++;
  else if (win) PV.series.me++;
  else PV.series.opp++;
  const shardGain = (!draw && win) ? 10 : 5;
  if (typeof META !== 'undefined') {
    META.pvp = META.pvp || { wins: 0, played: 0 };
    META.pvp.played = (META.pvp.played || 0) + 1;
    if (!draw && win) META.pvp.wins = (META.pvp.wins || 0) + 1;
    META.shards = (META.shards || 0) + shardGain;
    META.total = (META.total || 0) + shardGain;
    META.miss = META.miss || {};
    for (const [c, n] of Object.entries(st.miss || {})) META.miss[c] = (META.miss[c] || 0) + n;
    if (typeof recordCareerStats === 'function') recordCareerStats(wpm, acc, st.words);
    if (typeof saveMeta === 'function') saveMeta();
  }
  const seriesTxt = `${PV.series.me}–${PV.series.opp}` + (PV.series.draws ? ` (เสมอ ${PV.series.draws})` : '');
  const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  PV.last = {
    title: draw ? 'เสมอ!' : win ? 'ชนะการดวล!' : 'แพ้การดวล...',
    sub: (draw ? 'ล้มพร้อมกันทั้งคู่' : PV.forfeit ? 'คู่แข่งหลุดการเชื่อมต่อ — ชนะโดยปริยาย' : win ? 'โค่นคู่แข่งได้! ' + `เหลือเลือด ${Math.ceil(S.php)}/${PVP.hp}` : `คู่แข่งเหลือเลือด ${Math.ceil(S.ehp)}/${PVP.hp}`) +
      ` · ซีรีส์ ${seriesTxt} · +${shardGain} 💎`,
    html: `<div class="stats">` + stat(seriesTxt, 'คะแนนซีรีส์') + stat(`+${shardGain} 💎`, 'รางวัล') +
      stat(wpm, 'WPM') + stat(acc.toFixed(1) + '%', 'ความแม่นยำ') + stat(S.maxCombo, 'คอมโบสูงสุด') +
      stat(Math.round(S.pvDealt), 'ดาเมจที่ทำ') + stat(Math.round(S.pvTaken), 'ดาเมจที่โดน') + stat(`${st.blocks}/${st.counters}`, 'กัน / สวนกลับ') +
      stat(st.heavy || 0, 'ท่าหนักที่ปล่อย') + stat(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'เวลา') + `</div>`
  };
  R.pvp = false;   // หยุดส่งสถานะ
  showPvp('over');
  if (PV.opp.again) { PV.stat = 'คู่แข่งอยากดวลอีกตา — พิมพ์ ' + PV.opts[0].w.text; pvRender(); }
}
function pvAgain() {
  if (!PV.conn || PV.me.again) return;
  PV.me.again = true;
  PV.opts.forEach(o => { if (o.fn === pvAgain) o.off = true; });
  pvSend({ t: 'again' });
  PV.stat = PV.opp.again ? 'เริ่มแล้ว!' : 'รอคู่แข่งตอบรับ…'; pvRender(true);
  if (PV.role === 'host' && PV.opp.again) pvGo();
}
// ลิงก์เชิญ: index.html#duel=1-2-3
(() => {
  const m = location.hash.match(/^#duel=(\d+)-(\d+)-(\d+)$/);
  if (!m) return;
  const code = m.slice(1).map(Number);
  if (code.some(i => i >= PV_CODE.length)) return;
  history.replaceState(null, '', location.href.split('#')[0]);
  setTimeout(() => { showPvp(); pvJoin(code); }, 0);
})();
