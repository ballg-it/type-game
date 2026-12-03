// ตรวจคลังคำใน words.js (ไม่ต้องเปิดเบราว์เซอร์): node tests/words.js
// - ทุกตัวอักษรต้องพิมพ์ได้บนแป้นเกษมณี / QWERTY
// - หมวดแถวแป้น: ≥60% ของตัวอักษรอยู่ในแถวนั้น (แถวล่าง ≥50%)
// - หมวด shift: มีตัว Shift ≥1 · หมวด tone: มีวรรณยุกต์ ≥1 · หมวด punct: มี ' ! ? -
// - ความยาวตามช่อง s/m/l (ไทย s≤7 m3–12 l≥6 · อังกฤษ s≤6 m2–11 l≥5) · ไม่มีคำซ้ำภายในช่องเดียวกัน
// - กองกลาง WORDS ใหญ่กว่าชุดเดิม (ไทย 82 / อังกฤษ 71) อย่างน้อย 3 เท่า
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../words.js'), 'utf8')
  .replace(/^const (\w+)/gm, 'var $1'), ctx);
const { KB_TH, KB_EN, WORD_BANK, BOSS_WORDS, OVERLORD_DECREES, WORDS, ULT, DEF, WORD_HIST } = ctx;

const errs = [];
const rowOf = (kb, ch) => { for (const sh of ['u', 's']) for (let r = 0; r < 4; r++) if (kb[sh][r].includes(ch)) return { r, sh }; return null; };
const KB = { th: KB_TH, en: KB_EN };
const LEN = { th: { s: [1, 7], m: [3, 12], l: [6, 99] }, en: { s: [1, 6], m: [2, 11], l: [5, 99] } };
const chars = t => [...t].filter(c => c !== ' ');

function typeable(lang, t, where) {
  for (const c of chars(t)) {
    if (lang === 'th' && /[a-z]/i.test(c)) { errs.push(`${where}: "${t}" มีอักษรอังกฤษปน`); return; }
    if (lang === 'en' && /[฀-๿]/.test(c)) { errs.push(`${where}: "${t}" มีอักษรไทยปน`); return; }
    if (!rowOf(KB[lang], c)) { errs.push(`${where}: "${t}" พิมพ์ "${c}" ไม่ได้บนแป้น ${lang.toUpperCase()}`); return; }
  }
}
const ROWS = { top: [0, 1], home: [2], bottom: [3] };
function rule(lang, cat, t) {
  const cs = chars(t);
  if (ROWS[cat]) {
    // ไทย: แถวบนนับแถวเลข (ไม่กด Shift) รวมด้วย · อังกฤษ: นับเฉพาะแถว q–p
    const rows = lang === 'en' && cat === 'top' ? [1] : ROWS[cat];
    const hit = cs.filter(c => { const p = rowOf(KB[lang], c.toLowerCase()); return p && p.sh === 'u' && rows.includes(p.r); }).length;
    const need = cat === 'bottom' ? 0.5 : 0.6;
    return hit / cs.length >= need || `${Math.round(hit / cs.length * 100)}% อยู่ในแถว`;
  }
  if (cat === 'shift') return cs.some(c => { const p = rowOf(KB[lang], c); return p && p.sh === 's'; }) || 'ไม่มีตัว Shift';
  if (cat === 'tone') return /[่้๊๋]/.test(t) || 'ไม่มีวรรณยุกต์';
  if (cat === 'punct') return /['!?-]/.test(t) || 'ไม่มีเครื่องหมาย';
  if (cat === 'num') return /[0-9๐-๙$#%@]/.test(t) || 'ไม่มีตัวเลข';
  return true;
}
function checkTiers(lang, tiers, where, cat) {
  for (const tier of ['s', 'm', 'l']) {
    const list = tiers[tier];
    if (!Array.isArray(list) || !list.length) { errs.push(`${where}.${tier} ว่าง`); continue; }
    const dup = list.filter((t, i) => list.indexOf(t) !== i);
    if (dup.length) errs.push(`${where}.${tier} คำซ้ำ: ${dup.join(', ')}`);
    for (const t of list) {
      typeable(lang, t, where);
      const n = chars(t).length, [lo, hi] = LEN[lang][tier];
      if (n < lo || n > hi) errs.push(`${where}.${tier}: "${t}" ยาว ${n} (ควร ${lo}–${hi})`);
      const r = cat ? rule(lang, cat, t) : true;
      if (r !== true) errs.push(`${where}.${tier}: "${t}" ${r}`);
    }
  }
}
for (const lang of ['th', 'en']) {
  for (const cat in WORD_BANK[lang]) checkTiers(lang, WORD_BANK[lang][cat], `${lang}.${cat}`, cat);
  for (const b in BOSS_WORDS) checkTiers(lang, BOSS_WORDS[b][lang], `boss.${b}.${lang}`);
  ULT[lang].forEach(t => typeable(lang, t, 'ULT.' + lang));
  OVERLORD_DECREES[lang].forEach(t => typeable(lang, t, 'OVERLORD_DECREES.' + lang));
  DEF[lang].forEach(t => typeable(lang, t, 'DEF.' + lang));
}
// บอสกระจกไทย: ทุกคำต้องเปลี่ยนรูปเมื่อกลับด้านทีละพยางค์
const mirrorTh = s => {
  const gs = [], cs = [];
  for (const ch of s) { if (/[ัำ-ฺ็-๎]/.test(ch) && cs.length) cs[cs.length - 1] += ch; else cs.push(ch); }
  let joinNext = false;
  for (const c of cs) {
    if (joinNext || ('ะาำๆ'.includes(c[0]) && gs.length)) gs[gs.length - 1].push(c);
    else gs.push([c]);
    joinNext = 'เแโใไ'.includes(c[0]);
  }
  return gs.reverse().flat().join('');
};
for (const tier of ['s', 'm', 'l']) {
  for (const t of BOSS_WORDS.mirror.th[tier]) if (mirrorTh(t) === t) errs.push(`boss.mirror.th.${tier}: "${t}" กลับด้านแล้วเหมือนเดิม`);
}
// กองกลาง EN ไม่ควรมีตัวพิมพ์ใหญ่ (เก็บไว้เฉพาะโอนิดาบแดงใน en.shift)
for (const tier of ['s', 'm', 'l']) {
  for (const t of WORDS.en[tier]) if (/[A-Z]/.test(t)) errs.push(`WORDS.en.${tier}: "${t}" มีตัวพิมพ์ใหญ่ปนในกองกลาง`);
}

// ขนาดคลัง
const size = o => o.s.length + o.m.length + o.l.length;
const uniq = lang => new Set([
  ...Object.values(WORD_BANK[lang]).flatMap(o => [...o.s, ...o.m, ...o.l]),
  ...Object.values(BOSS_WORDS).flatMap(b => [...b[lang].s, ...b[lang].m, ...b[lang].l])]).size;
const OLD = { th: 397, en: 370 };   // ทั้งเกมก่อนแยกไฟล์ (WORDS + words ของศัตรูทุกตัว)
for (const lang of ['th', 'en']) {
  const n = uniq(lang);
  console.log(`${lang}: กองกลาง ${size(WORDS[lang])} คำ · ทั้งคลัง ${n} คำไม่ซ้ำ (เดิม ${OLD[lang]} → ×${(n / OLD[lang]).toFixed(1)})` +
    ' · ' + Object.entries(WORD_BANK[lang]).map(([k, o]) => `${k} ${size(o)}`).join(', '));
  if (n < OLD[lang] * 3) errs.push(`${lang}: คลังรวม ${n} คำ ยังไม่ถึง 3 เท่าของเดิม`);
}

// กันซ้ำข้ามไฟต์: จำลอง 3 ไฟต์ ไฟต์ละ 25 คำจากช่องเดียว ไม่ควรมีคำซ้ำเลย
WORD_HIST.reset();
const seen = [];
for (let f = 0; f < 3; f++) {
  WORD_HIST.newFight();
  for (let i = 0; i < 25; i++) {
    const pool = WORD_HIST.fresh(WORDS.th.m);
    const t = pool[Math.floor(Math.random() * pool.length)];
    if (seen.includes(t)) errs.push(`WORD_HIST: "${t}" ซ้ำภายใน 3 ไฟต์`);
    seen.push(t); WORD_HIST.mark(t);
  }
}
// ไฟต์ที่ 4: คำของไฟต์แรกปล่อยกลับมาได้ (เก็บแค่ไฟต์นี้ + 2 ไฟต์ก่อน)
WORD_HIST.newFight();
if (WORD_HIST.seen(seen[0]) || !WORD_HIST.seen(seen[30])) errs.push('WORD_HIST: ช่วงจำไม่ใช่ 3 ไฟต์');
// คลังหมด → ยอมซ้ำแทนการค้าง
if (WORD_HIST.fresh(['ก']).length !== 1) errs.push('WORD_HIST: fresh() คืนว่าง');

if (errs.length) { console.log(errs.length + ' ปัญหา:\n' + errs.join('\n')); process.exit(1); }
console.log('words OK');
