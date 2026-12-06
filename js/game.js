'use strict';
// ไอคอนธาตุพิกเซลสำหรับช่องคำ (HUD v5) มาจากชุดไอคอนพิกเซลใน icons.js → ตัวแปร CSS --ic-*
// และเปลี่ยน emoji ทุกตัวที่เกมพิมพ์ออกจอเป็นไอคอนพิกเซล (PXI.watch)
Object.entries({ fire: '🔥', water: '💧', wind: '🌪', skull: '☠' })
  .forEach(([k, e]) => document.documentElement.style.setProperty('--ic-' + k, `url("${PXI.url(e)}")`));
document.documentElement.style.setProperty('--ic-kb', `url("${PXI.url('⌨')}")`);
PXI.watch(document.body);
const prefersReducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
if (typeof shake === 'function') {
  const _origShake = shake;
  shake = function(lvl = 1) {
    if (prefersReducedMotion()) return;
    if (typeof cfg !== 'undefined' && (cfg.shake === 'off' || cfg.fxLevel === 'reduced')) return;
    if (typeof cfg !== 'undefined' && cfg.shake === 'light') lvl = Math.min(1, lvl);
    return _origShake(lvl);
  };
}
if (typeof flash === 'function') {
  const _origFlash = flash;
  flash = function(kind) {
    if (prefersReducedMotion()) return;
    if (typeof cfg !== 'undefined' && cfg.fxLevel === 'reduced') return;
    return _origFlash(kind);
  };
}
/* ================= Data ================= */
// คลังคำ (WORDS, WORD_BANK, BOSS_WORDS, DEF, ULT, KB_TH/KB_EN, WORD_HIST) อยู่ใน words.js
const DIFF = {
  easy:   { idle: [5, 8],   charge: 3.4, dmg: 8,  ult: 1.3,  hp: 0.85, label: 'ง่าย' },
  normal: { idle: [3.5, 6], charge: 2.5, dmg: 12, ult: 1.0,  hp: 1,    label: 'ปกติ' },
  hard:   { idle: [2.2, 4], charge: 1.9, dmg: 16, ult: 0.85, hp: 1.15, label: 'ยาก' }
};
// สวนกลับ (parry): ต้อง "เริ่มพิมพ์" คำกันในช่วงทองท้ายแถบ แล้วพิมพ์ให้จบก่อนโดน — พิมพ์รอไว้ก่อนแล้วกดตัวสุดท้ายตอนทอง = แค่กัน
// ช่วงทองยาวตามความยาวคำ (ไทย 3 ตัว ≈ 1.05 วิ, อังกฤษ 5 ตัว ≈ 1.45 วิ, เพดาน 60% ของแถบ) — คนพิมพ์ ~4 ตัว/วิ ขึ้นไปสวนได้ (รวมเวลาตอบสนอง)
// ระดับยาก: บอสชาร์จเร็วขึ้น+เลือดมากขึ้น สำหรับคนพิมพ์เร็ว (2026-11-21: 5 ตัว/วิ ชนะบอสเลือดเต็มทุกตัวใน ~30 วิ) — ระดับปกติไม่แตะ เพราะ 3 ตัว/วิ แค่ชาร์จเร็วขึ้น 15% ก็แพ้ 6/6
const BOSS_HARD = { charge: 0.85, hp: 1.3 };
const COUNTER_WINDOW = 0.45, COUNTER_PER_CHAR = 0.2, COUNTER_CHIP = 0, COUNTER_NEXT = 2, COUNTER_ULT = 6;

/* ================= ระบบธาตุ (ไฟ > ลม > น้ำ > ไฟ) ================= */
const ELEMENTS = {
  fire:  { icon: '🔥', name: 'ไฟ',  beats: 'wind',  weak: 'water', col: '#fb923c' },
  water: { icon: '💧', name: 'น้ำ', beats: 'fire',  weak: 'wind',  col: '#38bdf8' },
  wind:  { icon: '🌪️', name: 'ลม',  beats: 'water', weak: 'fire',  col: '#4ade80' }
};
const ELEM_KEYS = ['fire', 'water', 'wind'];
function elemMult(atk, def) {
  if (!atk || !def || !ELEMENTS[atk] || !ELEMENTS[def]) return 1;
  if (ELEMENTS[atk].beats === def) {
    const base = (R && R.mod && R.mod.elemMult) || 1.5;
    return hasMod('chaos') ? Math.max(base, 2.2) : base;
  }
  if (ELEMENTS[def].beats === atk) return (S && S.running && S.combo >= 20) ? 1 : 0.75;
  return 1;
}

/* ================= Run: enemies ================= */
// hp/dmg/idle/charge เป็นตัวคูณจากค่าความยาก (DIFF)
const ENEMIES = [
  { id: 'bandit', elem: 'wind', name: 'โจรค้อนคีย์', icon: '🔨', sprite: 'bandit', hp: 110, dmg: 0.75, idle: 0.7, charge: 1.1,
    trait: { th: 'เน้นแป้นแถวบน · ตีถี่แต่เบา', en: 'เน้นแป้นแถวบน (Q–P) · ตีถี่แต่เบา' },
    words: { th: WORD_BANK.th.top, en: WORD_BANK.en.top } },
  { id: 'ghost', elem: 'water', name: 'ภูตตัวเลข', icon: '👻', sprite: 'ghost', hp: 120, dmg: 0.9, idle: 1, charge: 1.05,
    trait: { th: 'เน้นเลขไทย ๑–๙ (กด Shift หรือ 0–9)', en: 'เน้นตัวเลขและสัญลักษณ์' },
    words: { th: WORD_BANK.th.num, en: WORD_BANK.en.num } },
  { id: 'oni', elem: 'fire', name: 'โอนิดาบแดง', icon: '👹', sprite: 'oni', hp: 150, dmg: 1, idle: 1, charge: 1,
    trait: { th: 'เน้นตัว Shift (ฆ ธ ศ ฐ ฎ ฏ)', en: 'เน้นตัวพิมพ์ใหญ่ (Shift)' },
    words: { th: WORD_BANK.th.shift, en: WORD_BANK.en.shift } },
  { id: 'queen', boss: true, elem: 'wind', name: 'ราชินีวรรณยุกต์', icon: '👸', sprite: 'queen', hp: 230, dmg: 1.25, idle: 1, charge: 1,
    trait: { th: 'บอส · วรรณยุกต์และสระบน/ล่าง · เลือดต่ำกว่าครึ่งจะโกรธ', en: "บอส · เครื่องหมาย ' ! ? · เลือดต่ำกว่าครึ่งจะโกรธ" },
    def: { th: ['ป้อง','ห้าม','ต้าน','เบี่ยง'], en: ["don't", 'stop!', 'nope!', 'halt!'] },
    words: { th: WORD_BANK.th.tone, en: WORD_BANK.en.punct } },
  { id: 'mirror', boss: true, bossMech: 'mirror', elem: 'water', name: 'จอมกระจกเงา', icon: '🪞', sprite: 'mirror', hp: 205, dmg: 1.15, idle: 1.05, charge: 1.05,
    trait: { th: 'บอสกระจก · คำกลับด้าน (อ่านขวาไปซ้าย แล้วพิมพ์คำจริง!)', en: 'Mirror Boss · Words are reversed — read right-to-left & type the real word!' },
    def: { th: ['สะท้อน','กระจก','ปัด','รับ'], en: ['mirror', 'glass', 'guard', 'parry'] },
    words: BOSS_WORDS.mirror },
  { id: 'phantom', boss: true, bossMech: 'stealth', elem: 'wind', name: 'ภูตล่องหน', icon: '👁️', sprite: 'phantom', hp: 220, dmg: 1.15, idle: 1.05, charge: 1.05,
    trait: { th: 'บอสล่องหน · คำจะค่อยๆ จางหาย ต้องจำแล้วพิมพ์สัมผัส!', en: 'Stealth Boss · Words fade away — memorize & touch-type!' },
    def: { th: ['เพ่ง','มอง','หลบ','ต้าน'], en: ['focus', 'sense', 'dodge', 'guard'] },
    words: BOSS_WORDS.phantom },
  { id: 'jester', boss: true, bossMech: 'swap', elem: 'fire', name: 'ตัวตลกสลับแป้น', icon: '🤡', sprite: 'jester', hp: 235, dmg: 1.15, idle: 1.05, charge: 1.05,
    trait: { th: 'บอสสลับแป้น · สลับปุ่ม 2 ตัวกลางไฟต์! ดูแถบสีเขียวด้านบน', en: 'Key-Swap Boss · Swaps 2 keys mid-fight! Watch the green banner' },
    def: { th: ['ตั้งสติ','ปัด','รับ','หลบ'], en: ['calm', 'block', 'parry', 'dodge'] },
    words: BOSS_WORDS.jester },
  { id: 'twins', boss: true, bossMech: 'twins', elem: 'fire', name: 'แฝดแห่งคีย์บอร์ด', icon: '👯', sprite: 'twins', hp: 260, dmg: 1.1, idle: 0.88, charge: 1.0,
    trait: { th: 'บอสแฝด · 🔴 อัคคี (แพ้ 💧) & 🔵 วารี (แพ้ 🌪️) แยกเป้าตามช่อง!', en: 'Twin Boss · 🔴 Ember (weak 💧) & 🔵 Aqua (weak 🌪️) — separate targets!' },
    def: { th: ['กันคู่','ปัดคู่','หลบ','ต้าน'], en: ['split', 'parry', 'block', 'dodge'] },
    words: BOSS_WORDS.twins }
];
const BOSS_IDS = ENEMIES.filter(e => e.boss).map(e => e.id);
// บอสสุดท้าย (True Final Boss) — พิมพ์ผิดบอสฟื้นเลือด + ครึ่งหลอดเข้าสู่ประกาศิตประโยคต่อเนื่อง
const FINAL_BOSS = {
  id: 'overlord', boss: true, finalBoss: true, bossMech: 'final', elem: 'fire',
  name: 'จักรพรรดิไร้เสียง', icon: '👑', sprite: 'overlord', hp: 310, dmg: 1.3, idle: 0.95, charge: 0.96,
  trait: {
    th: 'บอสสุดท้าย · พิมพ์ผิดบอสฟื้นเลือด (+6/+8 HP) · ครึ่งหลอดเข้าสู่ประกาศิตต่อเนื่อง!',
    en: 'Final Boss · Mistakes heal the boss (+6/+8 HP) · Below 50% HP unleashes Final Decree!'
  },
  def: { th: ['ต้านทาน','ปัดป้อง','ทลายเงา','ตั้งมั่น'], en: ['resist', 'shatter', 'steady', 'endure'] },
  words: BOSS_WORDS.overlord
};
const findEnemy = id => id === 'overlord' ? FINAL_BOSS : ENEMIES.find(e => e.id === id);

/* ================= กฎพิเศษโหมด Endless (หมุนเวียนทุก 5 ด่าน ตั้งแต่ด่าน 6) ================= */
const ENDLESS_MODS = [
  { id: 'blitz', icon: '⚡', name: 'พายุสปีด', desc: 'ศัตรูชาร์จไวขึ้น 20% · คอมโบ +2/คำ · เกจท่าไม้ตาย +30%' },
  { id: 'glass', icon: '💎', name: 'ดาบแก้ว', desc: 'ดาเมจทั้งสองฝั่ง ×1.5 (ตีแรงสะใจ พลาดกันเจ็บหนัก!)' },
  { id: 'long',  icon: '📜', name: 'คัมภีร์ยาว', desc: 'เน้นคำยาวขึ้น · ดาเมจ +25% · เหรียญ +30%' },
  { id: 'vamp',  icon: '🩸', name: 'คำสาปเลือด', desc: 'ตีโดนฟื้น HP +2 · พิมพ์ผิดเสีย HP 2 (ไม่ถึงตาย)' },
  { id: 'parry', icon: '🛡️', name: 'สังเวียนสวนกลับ', desc: 'ช่วงทอง +0.3 วิ · บัฟสวนกลับ ×3 · ตีปกติ −15%' },
  { id: 'chaos', icon: '🌪️', name: 'คลื่นธาตุแปรปรวน', desc: 'ธาตุแพ้ทาง ×2.2 · ศัตรูสลับธาตุทุกครั้งที่โดนแพ้ทาง' }
];
const activeEndlessMod = () => (R && R.endless && R.endlessMod) ? ENDLESS_MODS.find(m => m.id === R.endlessMod) || null : null;
const activeMods = () => {
  if (!R || R.pvp || R.practice) return [];
  if (R.endless) return R.endlessMod ? [R.endlessMod] : [];
  return Array.isArray(R.mutators) ? R.mutators : [];
};
const hasMod = id => activeMods().includes(id);

/* ================= Elite Affixes & Combat Scrolls ================= */
const ELITE_AFFIXES = {
  armored: { id: 'armored', icon: '🛡️', name: 'เกราะหนัก', desc: 'ช่องเร็ว ×0.65 · ช่องแรง ×1.35' },
  shifter: { id: 'shifter', icon: '🌀', name: 'สลับธาตุ', desc: 'สลับธาตุทุก 3 ครั้งที่โดนตี' },
  hasted:  { id: 'hasted',  icon: '⚡', name: 'เร่งชาร์จ', desc: 'ชาร์จไว +20% · ช่วงสวนกลับ +0.15 วิ' },
  trapper: { id: 'trapper', icon: '🪤', name: 'วางกับดัก', desc: 'คำหลอกถี่ขึ้น · ตีช่องอื่นเพื่อทำลาย (+8 ดาเมจ)' }
};
const SCROLLS = {
  ice:   { id: 'scroll_ice',   scrollId: 'ice',   icon: '❄️', name: 'ยันต์แช่แข็ง',  desc: 'หยุดศัตรูชาร์จ 4 วิ (พิมพ์ แช่ / ice)',       price: 25, w: { th: 'แช่',  en: 'ice'   } },
  clean: { id: 'scroll_clean', scrollId: 'clean', icon: '🧹', name: 'ยันต์ชำระล้าง', desc: 'ล้างคำหลอก + ฟื้น SP +25 (พิมพ์ ล้าง / clean)', price: 20, w: { th: 'ล้าง', en: 'clean' } },
  surge: { id: 'scroll_surge', scrollId: 'surge', icon: '⚡', name: 'ยันต์เร่งพลัง', desc: 'เกจท่าไม้ตาย +40% ทันที (พิมพ์ เร่ง / surge)', price: 30, w: { th: 'เร่ง', en: 'surge' } }
};
const SCROLL_LIST = Object.values(SCROLLS);

/* ================= Run: upgrades ================= */
const UPGRADES = [
  { id: 'atk',     icon: '👊', name: 'หมัดหนัก',     desc: 'ดาเมจโจมตีทุกคำ +20%', apply: m => m.atk += 0.2 },
  { id: 'heavy',   icon: '🔥', name: 'คำยาวเดือด',   desc: 'คำในช่อง "แรง" ดาเมจ +40%', apply: m => m.heavy += 0.4 },
  { id: 'elem',    icon: '🌈', name: 'เจ้าแห่งธาตุ', desc: 'โจมตีธาตุแพ้ทางแรงขึ้นเป็น ×2 (เดิม ×1.5)', once: true, apply: m => m.elemMult = 2 },
  { id: 'forgive', icon: '🧘', name: 'ใจนิ่ง',       desc: 'พิมพ์ผิดครั้งแรกในแต่ละคำ คอมโบไม่หลุด', once: true, apply: m => m.forgive = true },
  { id: 'shield',  icon: '🛡️', name: 'โล่คอมโบ',     desc: 'ทุกคอมโบ 10 ได้โล่ กันการโจมตีได้ 1 ครั้ง', once: true, apply: m => m.shieldEvery = 10 },
  { id: 'hpmax',   icon: '❤', name: 'เลือดเหล็ก',    desc: 'HP สูงสุด +25 และฟื้น 25', apply: (m, R) => { R.pmax += 25; R.php += 25; } },
  { id: 'heal',    icon: '🍵', name: 'ชาสมุนไพร',    desc: 'ฟื้น HP 50% ของเลือดสูงสุด', cond: R => R.php < R.pmax * 0.8, apply: (m, R) => { R.php = Math.min(R.pmax, R.php + R.pmax * 0.5); } },
  { id: 'counter', icon: '⚡', name: 'สวนกลับทอง',   desc: 'ช่วงสวนกลับยาวขึ้น 0.2 วิ · หลังสวนกลับ คำต่อไป ×2.5 (เดิม ×2)', apply: m => { m.counterWin += 0.2; m.counterMult += 0.5; } },
  { id: 'ult',     icon: '✨', name: 'จิตรวมพลัง',    desc: 'เกจท่าไม้ตายขึ้นเร็วขึ้น 40%', apply: m => m.ultGain += 0.4 },
  { id: 'stam',    icon: '💨', name: 'ลมหายใจยาว',   desc: 'พิมพ์แล้ว Stamina ลดลงแค่ครึ่งเดียว', once: true, apply: m => m.stamCost *= 0.5 },
  { id: 'leech',   icon: '🩸', name: 'ดูดพลัง',      desc: 'ทุกคำที่โจมตีโดน ฟื้น HP 1', apply: m => m.leech += 1 },
  { id: 'combo',   icon: '🔗', name: 'โซ่คอมโบ',     desc: 'คอมโบคูณได้สูงสุด ×4 (เดิม ×3)', once: true, apply: m => m.comboCap = 30 }
];
const LETTERS = { th: ['น','ร','ก','ม','ย','ต','บ','ด','ส','ว','อ','ง'], en: ['e','a','r','t','o','n','i','s','l'] };
function letterUpgrade(fixedCh) {
  const lang = pickLang();
  const pool = LETTERS[lang].filter(c => !R.mod.letters[c]);
  const ch = fixedCh || pick(pool.length ? pool : LETTERS[lang]);
  return { id: 'letter', ch, icon: '🔠', name: `อักษรเพลิง "${ch}"`, desc: `คำที่มีตัว "${ch}" ดาเมจ ×1.5`,
    apply: m => m.letters[ch] = (m.letters[ch] || 1) * 1.5 };
}
function upgradeFromSnap(s) {
  if (!s) return null;
  if (s.id === 'potion') return POTION;
  if (s.id && s.id.startsWith('scroll_')) return SCROLL_LIST.find(x => x.id === s.id) || null;
  if (s.id === 'letter') return letterUpgrade(s.ch);
  return UPGRADES.find(u => u.id === s.id) || null;
}
/* ---------- ร้านเหมียวมิ ---------- */
const SHOP_WORDS = { th: ['ปลา','แมว','หมี','ไก่','ช้าง','เต่า','กบ'], en: ['fish','cat','bear','duck','owl','hawk','lynx'] };
const SHOP_CMD = { th: { roll: 'สุ่ม', leave: 'ออก' }, en: { roll: 'roll', leave: 'go' } };
const POTION = { id: 'potion', icon: '🧋', name: 'ชาไทยเหมียวมิ', desc: 'ฟื้น HP 40% ของเลือดสูงสุด', price: 20,
  apply: (m, R) => { R.php = Math.min(R.pmax, R.php + Math.round(R.pmax * 0.4)); } };
const SHOP_SAY = {
  hi: ['เอาอะไรดีล่ะ~?', 'ยินดีต้อนรับเมี้ยว!', 'เดินทางเหนื่อยไหม แวะช้อปก่อนสิ~'],
  buy: ['ขอบคุณเมี้ยว~!', 'ของดีนะนั่น!', 'ตาถึงจริงๆ'],
  poor: ['เหรียญไม่พอนะ~', 'แหม ขาดอีกนิดเดียว'],
  roll: ['จัดของใหม่ให้แล้ว~'],
  bye: ['โชคดีนะ! อย่าแพ้ล่ะ']
};
const upPrice = u => u.once ? 50 : 40;
// เหรียญจากไฟต์: ฐาน + โบนัสความแม่น + คอมโบสูงสุด + สวนกลับ (เล่นเก่ง = ได้เยอะ)
function fightCoins(st, maxCombo) {
  const acc = st.correct + st.errors ? st.correct / (st.correct + st.errors) : 1;
  const base = 12 + (acc >= .97 ? 12 : acc >= .9 ? 6 : 0) + Math.min(15, Math.floor(maxCombo / 2)) + st.counters * 3 + (FOE.boss ? 20 : 0) + (FOE.elite ? 15 : 0);
  return hasMod('long') ? Math.round(base * 1.3) : base;
}
/* ---------- แผนที่แตกทาง ---------- */
const NODE = {
  fight: { icon: '⚔', name: 'ศัตรู',        desc: 'ไฟต์ปกติ' },
  elite: { icon: '💀', name: 'ศัตรูเก่ง',    desc: 'HP/ดาเมจสูงขึ้น · เหรียญ ×2 · การ์ดอัปเกรด +1 ใบ' },
  event: { icon: '❓', name: 'เหตุการณ์',    desc: 'สุ่มเรื่องแปลกๆ ระหว่างทาง' },
  rest:  { icon: '🔥', name: 'จุดพัก',       desc: 'ฟื้นเลือด หรือฝึกเพื่อรับอัปเกรด' },
  shop:  { icon: '🐱', name: 'ร้านเหมียวมิ', desc: 'ใช้เหรียญซื้ออัปเกรด/ยา' },
  boss:  { icon: '👑', name: 'บอส',          desc: 'บอสประจำชั้นสุดท้าย' }
};
const MAP_LAYERS = 7;
const MAP_WORDS = { th: ['ดาว','ทะเล','ภูเขา','ป่า','เมือง','หาด','ถ้ำ'], en: ['star','hill','forest','city','lake','cave','road'] };
// โครง: ชั้น 1 = ไฟต์ · ชั้น 2–5 = 2–3 ทางสุ่ม · ชั้น 6 = จุดพัก/ร้าน · ชั้น 7 = บอส
function genMap() {
  const L = [[{ t: 'fight' }]];
  for (let i = 1; i <= 4; i++) {
    const n = Math.random() < .5 ? 2 : 3, row = [];
    for (let j = 0; j < n; j++) {
      const r = Math.random();
      row.push({ t: r < .46 ? 'fight' : r < .64 ? 'event' : i < 2 ? 'fight' : r < .8 ? 'elite' : r < .91 ? 'rest' : 'shop' });
    }
    if (!row.some(x => x.t === 'fight')) row[Math.floor(Math.random() * n)].t = 'fight';
    L.push(row);
  }
  L.push(shuffle([{ t: 'rest' }, { t: 'shop' }]));
  L.push([{ t: 'boss' }]);
  L.forEach((row, i) => row.forEach((nd, j) => {
    Object.assign(nd, { layer: i, col: j, y: (j + .5) / row.length, next: [] });
    if (nd.t === 'fight' || nd.t === 'elite') nd.foe = i === 0 ? 'bandit' : pick(i <= 1 ? ['bandit', 'ghost'] : i === 2 ? ['bandit', 'ghost', 'oni'] : ['ghost', 'oni']);
    if (nd.t === 'boss') nd.foe = META.wins > 0 ? pick(BOSS_IDS) : 'queen';
  }));
  // เส้นทาง: ต่อไปยังจุดที่ใกล้ที่สุดในชั้นถัดไป (+ทางแยกบางที) และทุกจุดต้องมีทางเข้า
  const near = (arr, y) => arr.reduce((m, b) => Math.abs(b.y - y) < Math.abs(m.y - y) ? b : m);
  for (let i = 0; i < L.length - 1; i++) {
    const A = L[i], B = L[i + 1];
    const crosses = (a, k) => A.some(o => o !== a && o.next.some(c => (o.col < a.col && c > k) || (o.col > a.col && c < k)));
    if (i === 0) A[0].next = B.map(b => b.col);   // จุดเริ่ม: เลือกได้ทุกทาง
    else for (const a of A) a.next.push(near(B, a.y).col);
    for (const b of B) if (!A.some(a => a.next.includes(b.col))) {
      const a = A.filter(a => !crosses(a, b.col)).sort((x, y) => Math.abs(x.y - b.y) - Math.abs(y.y - b.y))[0] || near(A, b.y);
      a.next.push(b.col);
    }
    // ทางแยกเพิ่ม ถ้าไม่ตัดกับเส้นที่มีอยู่
    for (const a of shuffle(A)) {
      const c0 = a.next[0], d = a.y > B[c0].y ? 1 : -1;
      const k = [c0 + d, c0 - d].find(k => B[k] && !a.next.includes(k) && !crosses(a, k));
      if (k !== undefined) a.next.push(k);
    }
    A.forEach(a => a.next.sort((x, y) => x - y));
  }
  return L;
}
function makeFoe(nd) {
  const base = findEnemy(nd.foe);
  if (nd.t === 'boss') return { ...base };
  const el = nd.t === 'elite', sc = 1 + 0.07 * nd.layer;
  const affix = el ? pick(Object.values(ELITE_AFFIXES)) : null;
  return { ...base, hp: Math.round(base.hp * sc * (el ? 1.25 : 1)), dmg: base.dmg * (1 + 0.03 * nd.layer) * (el ? 1.2 : 1),
    idle: base.idle * (el ? 0.9 : 1), elite: el, affix, name: (el ? 'ยอด' : '') + base.name };
}
const nodeName = nd => nd.foe ? (nd.t === 'elite' ? 'ยอด' : '') + (findEnemy(nd.foe)?.name || '') : NODE[nd.t].name;
const nodeIcon = nd => (nd.t === 'fight' || nd.t === 'boss') && nd.foe ? (findEnemy(nd.foe)?.icon || '👑') : NODE[nd.t].icon;
function trailHTML() {
  if (R.endless) return R.trail.slice(-6).map((nd, i, a) => `<span class="node ${i === a.length - 1 ? 'cur' : 'done'}">${nodeIcon(nd)} ${nd.layer + 1}</span>`).join('<i>›</i>');
  const t = R.trail.map((nd, i) => `<span class="node ${i === R.trail.length - 1 ? 'cur' : 'done'}">${nodeIcon(nd)} ${esc(nodeName(nd))}</span>`);
  const bnd = R.map && R.map[MAP_LAYERS - 1] && R.map[MAP_LAYERS - 1][0];
  if (!R.trail.length || R.trail[R.trail.length - 1].t !== 'boss') t.push(`<span class="node">${bnd ? nodeIcon(bnd) : '👑'} ชั้น ${MAP_LAYERS}</span>`);
  return t.join('<i>›</i>');
}
function cardArtHTML(nd) {
  if (nd.foe) return `<img src="art/enemies/${nd.foe}.png" alt="${esc(nodeName(nd))}">`;
  if (nd.t === 'shop') return `<img src="art/shop-miaomi.png" alt="ร้านเหมียวมิ">`;
  if (nd.t === 'rest') return `<svg width="46" height="46" viewBox="0 0 32 32" fill="none" aria-hidden="true">` +
    `<path d="M16 4c2 4 6 6 6 12a6 6 0 1 1-12 0c0-3 2-6 4-8 0 2 1 3 2 3 0-3 0-5 0-7z" fill="#f97316"/>` +
    `<path d="M16 11c2 2 3.5 3.5 3.5 6.5a3.5 3.5 0 1 1-7 0c0-2 1.5-4 3.5-6.5z" fill="#fde047"/>` +
    `<rect x="7" y="23" width="18" height="3" rx="1" fill="#78350f" transform="rotate(-8 16 24.5)"/>` +
    `<rect x="7" y="23" width="18" height="3" rx="1" fill="#92400e" transform="rotate(8 16 24.5)"/></svg>`;
  return `<svg width="44" height="44" viewBox="0 0 32 32" fill="none" aria-hidden="true">` +
    `<polygon points="16,3 28,16 16,29 4,16" fill="#0c2a42" stroke="#38bdf8" stroke-width="2"/>` +
    `<text x="16" y="18" text-anchor="middle" dominant-baseline="central" fill="#e0f2fe" font-size="16" font-weight="800">?</text></svg>`;
}
function mapNodeArtSVG(nd, cx, cy, r) {
  const s = r * 1.62;
  if (nd.foe) return `<image class="art" href="art/enemies/${nd.foe}.png" x="${(cx - s / 2).toFixed(1)}" y="${(cy - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;
  if (nd.t === 'shop') return `<image class="art" href="art/shop-miaomi.png" x="${(cx - s / 2).toFixed(1)}" y="${(cy - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;
  if (nd.t === 'rest') return `<g transform="translate(${cx - 11},${cy - 11}) scale(.7)">` +
    `<path d="M16 4c2 4 6 6 6 12a6 6 0 1 1-12 0c0-3 2-6 4-8 0 2 1 3 2 3 0-3 0-5 0-7z" fill="#f97316"/>` +
    `<path d="M16 11c2 2 3.5 3.5 3.5 6.5a3.5 3.5 0 1 1-7 0c0-2 1.5-4 3.5-6.5z" fill="#fde047"/>` +
    `<rect x="7" y="23" width="18" height="3" rx="1" fill="#92400e"/></g>`;
  return `<text x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="central" fill="#7dd3fc" font-size="16" font-weight="800">?</text>`;
}
function mapSVG(opts) {
  const W = 820, H = 244, padX = 56;
  const X = i => padX + i * (W - padX * 2) / (MAP_LAYERS - 1);
  const Y = nd => 32 + nd.y * (H - 64);
  const past = new Set(R.trail), at = R.at, can = new Map(opts.map((o, idx) => [o.nd, { o, idx }]));
  // หาจุดที่ยังเดินไปถึงได้จากจุดปัจจุบัน เพื่อหรี่เส้นทางที่ข้ามไปแล้ว
  const reach = new Set([at]);
  for (let i = at.layer; i < R.map.length - 1; i++) {
    R.map[i].forEach(a => { if (reach.has(a)) a.next.forEach(c => reach.add(R.map[i + 1][c])); });
  }
  let cols = '', ed = '', nodes = '', defs = '';
  for (let i = 0; i < MAP_LAYERS; i++) {
    const x = X(i), cls = i === at.layer ? 'cur' : i === at.layer + 1 ? 'nxt' : i === MAP_LAYERS - 1 ? 'boss' : '';
    cols += `<line class="fl-line" x1="${x}" y1="22" x2="${x}" y2="${H - 8}"/>` +
      `<text class="fl-lbl ${cls}" x="${x}" y="14">${i === MAP_LAYERS - 1 ? 'บอส' : 'ชั้น ' + (i + 1)}</text>`;
  }
  R.map.forEach((row, i) => row.forEach(a => a.next.forEach(c => {
    const b = R.map[i + 1][c], x1 = X(i), y1 = Y(a), x2 = X(i + 1), y2 = Y(b), mx = (x1 + x2) / 2;
    const isPast = past.has(a) && past.has(b), isGo = a === at && can.has(b), isDim = !isPast && !reach.has(a);
    const cls = isPast ? 'past' : isGo ? 'go' : isDim ? 'dim' : '';
    const extra = isGo ? ` data-to="${b.layer}-${b.col}"` : '';
    ed += `<path class="ed ${cls}"${extra} d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}"/>`;
  })));
  R.map.forEach((row, i) => row.forEach(nd => {
    const hit = can.get(nd), o = hit && hit.o, cx = X(i), cy = Y(nd);
    const r = nd.t === 'boss' ? 24 : (hit || nd === at) ? 20 : 17;
    const state = nd === at ? 'cur' : past.has(nd) ? 'past' : hit ? 'can' : (!reach.has(nd) ? 'dim' : '');
    const id = `${nd.layer}-${nd.col}`, cid = `mc-${id}`;
    defs += `<clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r - 2.5}"/></clipPath>`;
    let label = '';
    if (o) {
      const pw = Math.max(46, [...o.w.text].length * 9 + 18);
      label = `<rect class="w-pill" x="${cx - pw / 2}" y="${cy + r + 3}" width="${pw}" height="18" rx="2"/>` +
        `<text class="lbl" x="${cx}" y="${cy + r + 12}">${esc(o.w.text)}</text>`;
    }
    const curTag = nd === at ? `<circle class="halo" cx="${cx}" cy="${cy}" r="${r + 4}"/><text class="tag-cur" x="${cx}" y="${cy - r - 6}">คุณ</text>` : '';
    const pip = past.has(nd) && nd !== at
      ? `<circle class="pip-done" cx="${cx + r - 3}" cy="${cy - r + 3}" r="5.5"/><text x="${cx + r - 3}" y="${cy - r + 3.5}" text-anchor="middle" dominant-baseline="central" fill="#052e16" font-size="8.5" font-weight="800">✓</text>`
      : nd.t === 'elite'
      ? `<circle class="pip-elite" cx="${cx + r - 3}" cy="${cy - r + 3}" r="5.5"/><text x="${cx + r - 3}" y="${cy - r + 3.5}" text-anchor="middle" dominant-baseline="central" fill="#fff" font-size="8.5" font-weight="800">★</text>`
      : '';
    nodes += `<g class="nd t-${nd.t} ${state}" data-id="${id}"${hit ? ` data-opt="${hit.idx}"` : ''}>` +
      `${curTag}<circle class="ring" cx="${cx}" cy="${cy}" r="${r}"/>` +
      `<g clip-path="url(#${cid})">${mapNodeArtSVG(nd, cx, cy, r)}</g>${pip}${label}</g>`;
  }));
  return `<div class="map-board"><svg class="mapsvg" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${cols}${ed}${nodes}</svg>` +
    `<div class="map-leg">` +
    `<span><i style="background:#6d55c7"></i>ศัตรู</span>` +
    `<span><i style="background:#f43f5e"></i>ศัตรูเก่ง ★</span>` +
    `<span><i style="background:#38bdf8"></i>เหตุการณ์</span>` +
    `<span><i style="background:#f59e0b"></i>จุดพัก</span>` +
    `<span><i style="background:#eab308"></i>ร้านเหมียวมิ</span>` +
    `<span><i style="background:#fbbf24;box-shadow:0 0 6px #fbbf24"></i>บอส</span>` +
    `</div></div>`;
}

/* ---------- เนื้อเรื่องสั้นก่อนบอส ----------
   บทของศัตรู/คีย์บอท: กด Enter (หรือคลิก) เพื่อไปต่อ · บทของไอริน: ต้องพิมพ์ประโยคเอง
   ท้ายฉากเลือกท่าที (พิมพ์) ได้โบนัสต่างกัน · Esc = ข้ามไปที่ตัวเลือก */
const SPEAKER = {
  bandit:  ['🔨 โจรค้อนคีย์', '#fbbf24'],
  queen:   ['👸 ราชินีวรรณยุกต์', '#f0abfc'],
  mirror:  ['🪞 จอมกระจกเงา', '#7dd3fc'],
  phantom: ['👁️ ภูตล่องหน', '#5eead4'],
  jester:  ['🤡 ตัวตลกสลับแป้น', '#bef264'],
  twins:   ['👯 แฝดอัคคี & วารี', '#fde047'],
  overlord:['👑 จักรพรรดิไร้เสียง', '#fb7185'],
  robo:    ['🤖 คีย์บอท', '#67e8f9'],
  me:      ['⌨ ไอริน (คุณ)', '#fbbf24'],
  nar:     ['📜 บทบรรยาย', '#e9d5ff']
};
const SPEAKER_PITCH = {
  robo: 880, me: 620, nar: 420, bandit: 260,
  queen: 360, mirror: 480, phantom: 540, jester: 680, twins: 390, overlord: 220
};
const BOSS_SUB = {
  queen:   'ผู้ขโมยเสียงสูงต่ำแห่งนครนีออน',
  mirror:  'ภาพสะท้อนลวงตาแห่งห้องโถงกระจก',
  phantom: 'เงาในสายหมอกที่ลบเลือนทุกถ้อยคำ',
  jester:  'จอมป่วนผู้สลับสายแป้นพิมพ์กลางศึก',
  twins:   'คู่พิฆาตสองธาตุ — อัคคีและวารี',
  overlord:'ราชาผู้กลืนกินเสียงและถ้อยคำบนยอดหอคอย'
};
/* ---------- ฉากจบหลังชนะบอส (3 แบบ รวมฉากจบแท้จากบอสสุดท้าย) ---------- */
const ENDINGS = {
  friend: { icon: '🤝', name: 'มิตรภาพ', desc: 'ราชินีกลายเป็นผู้ปกป้องวรรณยุกต์' },
  seal:   { icon: '🔒', name: 'ผู้พิทักษ์', desc: 'ผนึกราชินี แล้วไอรินเฝ้าวรรณยุกต์เอง' },
  true:   { icon: '👑', name: 'ตำนานแห่งคีย์บอร์ด', desc: 'โค่นจักรพรรดิไร้เสียงและคืนเสียงทั้งเมืองอย่างแท้จริง' }
};
function clearStageFx() {
  if (typeof fxLive !== 'undefined') { fxLive.length = 0; fxCharge = null; fxECharge = null; }
  $('#fx').innerHTML = '';
  $('#banner').classList.remove('show');
  $('#toast').classList.remove('show');
}
function showCineCard(card) {
  const el = $('#cineCard');
  if (!el) return;
  if (!card) { el.hidden = true; return; }
  el.style.setProperty('--cc', card.color || '#c084fc');
  $('#ccTag').textContent = card.tag || '';
  $('#ccTitle').textContent = card.title || '';
  $('#ccSub').textContent = card.sub || '';
  el.hidden = false;
}
function hideCineUI() {
  $('#story').hidden = true;
  showCineCard(null);
  document.body.classList.remove('cine');
  arena.classList.remove('cine');
}
/* ---------- องก์ที่ 1: บทเปิดเรื่อง (Act I — ต่อยอดจาก docs/cutscenes-stash.js) ---------- */
function openingScript() {
  return [
    { who: 'nar', bg: 'street', mood: 'night', hideP: true, hideE: true,
      card: { tag: 'ACT I · บทเปิดเรื่อง', title: 'ค่ำคืนที่เสียงหายไป', sub: 'นครนีออน — หอคอยแป้นพิมพ์ 7 ชั้น', color: '#c084fc' },
      t: 'นครนีออนเคยสว่างไสวด้วยเสียงพิมพ์และถ้อยคำ... จนกระทั่งค่ำคืนหนึ่ง เสียงวรรณยุกต์ทุกตัวพลันหายไปจากเมือง' },
    { who: 'queen', foeId: 'queen', bg: 'boss', hideP: true, hideE: false, eFromX: 280, eTargetX: 222, mood: 'vortex', fx: 'vortex', e: 'charge', flash: 'purple', shake: true, sfx: 'ult', card: null,
      t: 'ไม้เอก ไม้โท ไม้ตรี ไม้จัตวา... ข้าจะยึดเสียงสูงต่ำทั้งหมดไว้แต่เพียงผู้เดียว! เมืองนี้จะต้องไร้เสียงตลอดกาล!' },
    { who: 'robo', bg: 'street', hideP: false, pFromX: -12, pTargetX: 96, hideE: true, mood: 'night', fx: null, p: 'idle', sfx: 'warn',
      t: 'บี๊บ!! แจ้งเตือนฉุกเฉิน! ราชินีวรรณยุกต์ส่งสมุนยึดหอคอยครบทั้ง 7 ชั้นแล้ว... ไอริน มีแค่เธอที่ยังพิมพ์ได้!' },
    { who: 'me', bg: 'street', hideP: false, hideE: false, foeId: 'bandit', eFromX: 345, eTargetX: 228, mood: 'clash', p: 'attack',
      say: { th: 'คืนเสียงมา', en: 'take it back' } },
    { who: 'bandit', bg: 'street', mood: 'clash', p: 'idle', e: 'charge', flash: 'white', shake: true, sfx: 'counter',
      t: 'เฮ้ย! นักพิมพ์ตัวจ้อยคิดจะฝ่าด่านแรกขึ้นหอคอยเรอะ? ลองผ่านค้อนคีย์ของข้าไปก่อนเถอะ!' }
  ];
}
/* ---------- องก์ที่ 2: ครึ่งทางชั้น 4 (Act II) ---------- */
function midScript(bossId) {
  const b = findEnemy(bossId) || ENEMIES.find(e => e.boss);
  const taunt = {
    queen:   'หึ... ฝ่ามาได้ถึงครึ่งหอคอยแล้วหรือ? วังวรรณยุกต์ของข้ารออยู่ชั้นบนสุด เข้ามาสิ!',
    mirror:  'ภาพสะท้อนของเจ้าเริ่มสั่นไหวแล้วนะ นักพิมพ์... อีกไม่นานเราจะได้พบกันในห้องโถงกระจก',
    phantom: 'หมอกกำลังหนาขึ้นเรื่อยๆ... คิดหรือว่าความจำของเจ้าจะพาไปถึงยอดหอคอยได้?',
    jester:  'ฮิๆ เก่งเหมือนกันนี่นา! รีบขึ้นมาเลย ข้าเตรียมสลับสายคีย์บอร์ดรอไว้แล้ว!',
    twins:   'สัมผัสได้ถึงความร้อนและสายน้ำไหม? อัคคีและวารีรอทดสอบเจ้าอยู่ที่ชั้นบน!'
  }[b.id] || 'อีกไม่กี่ชั้นก็จะถึงยอดหอคอยแล้ว... เตรียมตัวให้พร้อม!';
  return [
    { who: 'nar', bg: 'street', mood: 'ominous', hideP: false, hideE: true, pTargetX: 96,
      card: { tag: 'ACT II · เขตชั้นใน', title: 'เงามืดเหนือหอคอย', sub: 'ครึ่งทางสู่ยอดหอคอยแป้นพิมพ์', color: '#f472b6' },
      t: 'ไอรินก้าวเข้าสู่เขตชั้นในของหอคอยนีออน แสงไฟกะพริบถี่ขึ้น... คลื่นพลังของบอสแผ่ลงมาจากชั้นบนสุด' },
    { who: 'robo', mood: 'ominous', hideE: true, p: 'block', sfx: 'warn', card: null,
      t: `บี๊บ! ตรวจพบศัตรูระดับสูงและคำหลอกมากขึ้น! อีกไม่กี่ชั้นก็จะถึงห้องโถงของ${b.name}แล้วนะไอริน!` },
    { who: b.id, foeId: b.id, bg: 'boss', hideE: false, eFromX: 340, eTargetX: 235, mood: 'vortex', fx: 'vortex', e: 'charge', flash: 'purple', shake: true, sfx: 'ult',
      t: taunt },
    { who: 'me', mood: 'clash', p: 'attack', say: { th: 'ไม่ถอยหรอก', en: 'never yield' } }
  ];
}
/* ---------- องก์ที่ 4: ฉากจบหลังชนะบอสชั้น 7 (Act IV) + ทางแยกสู่บอสสุดท้าย ---------- */
function endingScript() {
  const first = !META.wins, close = R.php < R.pmax * 0.25;
  const trueOpt = {
    icon: '👑', name: 'ไล่ล่าต้นตอ', desc: 'บุกยอดหอคอยสู่บอสสุดท้าย: จักรพรรดิไร้เสียง (+ฟื้น HP 50% · ปลดล็อกฉากจบแท้)',
    say: { th: 'ตามล่า', en: 'pursue' }, ending: 'trueRoute', p: 'attack',
    then: [
      { who: 'robo', mood: 'eclipse', sfx: 'warn', t: 'บี๊บ!! ตรวจพบสัญญาณมืดเหนือห้องโถงนี้ขึ้นไปอีกชั้น... มีใครบางคนอยู่เบื้องหลังคำสาปทั้งหมด!' },
      { who: 'overlord', foeId: 'overlord', bg: 'boss', eFromX: 320, eTargetX: 228, mood: 'eclipse', fx: 'vortex', e: 'charge', flash: 'purple', shake: true, sfx: 'ult',
        t: 'น่าทึ่งมาก นักพิมพ์... ถ้าอยากคืนเสียงให้เมืองนี้อย่างแท้จริง ก็ขึ้นมาเผชิญหน้ากับข้าบนบัลลังก์ไร้เสียงสิ!' }
    ]
  };
  if (FOE.id !== 'queen') {
    const id = FOE.id;
    const fall = {
      mirror:  'กระจกของข้า... แตกร้าวหมดแล้ว เจ้าอ่านภาพสะท้อนทะลุปรุโปร่งเลยหรือ...',
      phantom: 'แม้ไร้ร่าง... เจ้ายังจำทุกคำได้ไม่ผิดเพี้ยน... น่าทึ่งนักพิมพ์...',
      jester:  'ฮะๆ! สลับแป้นตั้งหลายรอบยังไม่หลงกลอีกหรือ? ยอมแพ้เลยจ้า!',
      twins:   'ทั้งอัคคีและวารี... พ่ายแพ้พร้อมกัน! จังหวะนิ้วของเจ้ารวดเร็วเกินคาด!'
    }[id] || 'พลังของข้า... ถูกทำลายลงแล้ว...';
    const L = [
      { who: id, mood: 'dawn', card: { tag: 'ACT IV · บทส่งท้าย', title: 'เสียงที่หวนคืน', sub: `หลังโค่น${FOE.name}`, color: '#fbbf24' }, t: fall },
      { who: 'robo', mood: 'dawn', fx: 'glyphs', card: null, t: `บี๊บ! ปลดปล่อยพลังจาก${FOE.name}เรียบร้อย! ระบบแป้นพิมพ์กลับสู่สภาวะปกติแล้ว` }
    ];
    if (close) L.push({ who: 'robo', t: 'เลือดเหลือนิดเดียวเอง... แต่ผ่านมาได้อย่างเท่!' });
    L.push(
      { who: 'me', choice: [
        { icon: '🤝', name: 'จับมือ', desc: 'ชวนมาร่วมฝึกนักพิมพ์รุ่นใหม่', say: { th: 'ให้อภัย', en: 'forgive' }, ending: 'friend', then: [
          { who: id, t: 'หึ... ถ้าเจ้าว่าอย่างนั้น ครั้งหน้าข้าจะช่วยทดสอบนักพิมพ์คนอื่นแทนก็แล้วกัน' },
          { who: 'nar', mood: 'dawn', t: `ไอรินและ${FOE.name}กลายเป็นคู่ซ้อมแห่งนครนีออน เสียงแป้นพิมพ์ดังก้องไปด้วยความหวัง` }] },
        { icon: '🔒', name: 'ผนึก', desc: 'ผนึกพลังไว้ในแป้นพิมพ์', say: { th: 'ผนึก', en: 'seal' }, ending: 'seal', then: [
          { who: 'robo', t: 'กำลังผนึกข้อมูลบอสเข้าสู่คลัง... ๓... ๒... ๑... เรียบร้อย!' },
          { who: 'nar', mood: 'dawn', t: `ไอรินปราบ${FOE.name}และปกป้องแป้นพิมพ์แห่งนครนีออนไว้ได้อีกครั้ง` }] },
        trueOpt] }
    );
    return L;
  }
  const L = [
    { who: 'queen', mood: 'dawn', card: { tag: 'ACT IV · บทส่งท้าย', title: 'รุ่งอรุณเหนือนครนีออน', sub: 'เสียงวรรณยุกต์กลับคืนสู่ท้องฟ้า', color: '#fbbf24' },
      t: 'ไม่... ไม่จริง... นิ้วของเจ้าเร็วกว่าเสียงวรรณยุกต์ของข้าอีกหรือ...' },
    { who: 'robo', mood: 'dawn', fx: 'glyphs', card: null, t: 'บี๊บ! ตรวจพบวรรณยุกต์ไหลกลับคืนสู่นครนีออน! ไม้เอก ไม้โท ไม้ตรี ไม้จัตวา... ครบทุกตัว!' }
  ];
  if (R.revived) L.push({ who: 'robo', t: 'เกือบไปแล้วนะไอริน ดีที่มีขนนกฟีนิกซ์ติดตัวมาด้วย' });
  else if (close) L.push({ who: 'robo', t: 'เลือดเหลือนิดเดียวเอง... ระบบของผมเกือบช็อตแน่ะ!' });
  L.push(
    { who: 'queen', t: 'ข้าแค่... อยากให้ทุกคนได้ยินเสียงของข้า ในเมืองที่ไม่มีใครฟังกันเลย...' },
    { who: 'me', say: { th: 'ทุกคนได้ยินแล้ว', en: 'we hear you' }, p: 'idle' },
    { who: 'me', choice: [
      { icon: '🤝', name: 'ให้อภัย', desc: 'ยื่นมือให้ราชินี', say: { th: 'ให้อภัย', en: 'forgive' }, ending: 'friend', then: [
        { who: 'queen', e: 'hurt', t: '...เจ้ายังจะช่วยข้าอีกหรือ? หึ... นักพิมพ์ประหลาดจริงๆ' },
        { who: 'queen', t: 'ก็ได้ ข้าจะเฝ้าวรรณยุกต์พวกนี้ไว้เอง ไม่ให้ใครมาขโมยไปอีก' },
        { who: 'nar', mood: 'dawn', t: 'นับแต่วันนั้น ราชินีกลายเป็นผู้ดูแลเสียงสูงต่ำของนครนีออน และทุกคืนจะมีเสียงหัวเราะดังมาจากวัง' }] },
      { icon: '🔒', name: 'ผนึก', desc: 'ผนึกราชินีไว้ในแป้นพิมพ์', say: { th: 'ผนึก', en: 'seal' }, ending: 'seal', then: [
        { who: 'robo', t: 'กำลังผนึก... ๓... ๒... ๑... บี๊บ! ผนึกลงแป้น Shift เรียบร้อย!' },
        { who: 'queen', t: 'จำไว้นะนักพิมพ์... ทุกครั้งที่เจ้ากด Shift ข้าจะเฝ้ามองอยู่...' },
        { who: 'nar', mood: 'dawn', t: 'ไอรินกลายเป็นผู้พิทักษ์แป้นพิมพ์แห่งนครนีออน และคีย์บอทก็ไม่ยอมให้ใครแตะแป้น Shift อีกเลย' }] },
      trueOpt] },
    { who: 'nar', mood: 'dawn', t: first ? 'แต่ไกลออกไปเหนือยอดหอคอย... เงาของ "จักรพรรดิไร้เสียง" ยังคงรอคอยนักพิมพ์ผู้กล้า' : 'การเดินทางของนักพิมพ์ยังไม่จบ... เสียงพิมพ์ดังขึ้นอีกครั้งท่ามกลางแสงอรุณ' }
  );
  return L;
}
/* ---------- องก์สุดท้าย: บอสสุดท้าย จักรพรรดิไร้เสียง (Final Act) ---------- */
function finalBossIntroScript() {
  return [
    { who: 'nar', bg: 'boss', mood: 'eclipse', hideP: false, hideE: false, foeId: 'overlord', eFromX: 340, eTargetX: 228,
      card: { tag: 'FINAL ACT · ยอดหอคอยต้องห้าม', title: 'จักรพรรดิไร้เสียง', sub: BOSS_SUB.overlord, color: '#fb7185' },
      t: 'เหนือชั้น 7 ขึ้นไปคือห้องโถงสุริยุปราคา ที่ซึ่งตัวอักษรทุกตัวสั่นสะท้านอยู่ใต้บัลลังก์เงา' },
    { who: 'overlord', mood: 'eclipse', fx: 'vortex', e: 'charge', flash: 'purple', shake: true, sfx: 'ult', card: null,
      t: 'ทุกความผิดพลาดของเจ้าจะหล่อเลี้ยงพลังของข้า! หากนิ้วของเจ้าสั่นไหวแม้เพียงนิดเดียว เมืองนี้จะจมสู่ความเงียบตลอดกาล!' },
    { who: 'robo', mood: 'eclipse', sfx: 'warn',
      t: 'ระวังนะไอริน! จักรพรรดิไร้เสียงจะฟื้น HP ทุกครั้งที่เราพิมพ์ผิด — ใจเย็นแล้วพิมพ์ให้แม่นที่สุด!' },
    { who: 'me', mood: 'clash', p: 'attack', say: { th: 'ทลายความเงียบ', en: 'break the silence' } }
  ];
}
function finalBossEndingScript() {
  return [
    { who: 'overlord', bg: 'boss', mood: 'dawn', fx: 'glyphs', e: 'hurt',
      card: { tag: 'TRUE EPILOGUE · ฉากจบแท้', title: 'ตำนานแห่งคีย์บอร์ด', sub: 'เสียงของนครนีออนเป็นอิสระตลอดกาล', color: '#fde047' },
      t: 'เป็นไปไม่ได้... แม้แต่ประกาศิตสุดท้ายของข้าก็หยุดจังหวะนิ้วของเจ้าไม่ได้... แสงอรุณ... สว่างเหลือเกิน...' },
    { who: 'robo', mood: 'dawn', card: null, sfx: 'counter',
      t: 'บี๊บ!! ทำสำเร็จแล้วไอริน! บัลลังก์ไร้เสียงแตกสลายแล้ว คลื่นถ้อยคำกำลังกระจายกลับไปทุกมุมเมือง!' },
    { who: 'me', mood: 'dawn', p: 'win', say: { th: 'เสียงกลับมาแล้ว', en: 'voices restored' } },
    { who: 'nar', mood: 'dawn',
      t: 'ภายใต้แสงอาทิตย์ยามเช้า เสียงแป้นพิมพ์ดังประสานกันเป็นท่วงทำนองทั่วทั้งนครนีออน — และชื่อของ "ไอริน" ถูกจารึกไว้ในฐานะตำนานแห่งคีย์บอร์ดตลอดกาล' }
  ];
}
function showEnding() {
  phase = 'story';
  document.body.classList.add('cine'); arena.classList.add('cine');
  const isFinal = !!(FOE && FOE.id === 'overlord');
  ST = { kind: isFinal ? 'finalEnding' : 'ending', lines: isFinal ? finalBossEndingScript() : endingScript(), i: -1, buf: '', ending: isFinal ? 'true' : null, end: true, mood: 'dawn' };
  $('#story').hidden = false; kb.value = ''; blurKB(); focusKB();
  updatePauseBtn();
  nextLine();
}
function showOpeningCutscene(fromTheater) {
  phase = 'story';
  $('#startScr').hidden = true; $('#chScr').hidden = true; $('#resultScr').hidden = true;
  FOE = { ...ENEMIES[0] }; S = freshState();
  FIG.P.x = 96; FIG.E.id = 'bandit'; FIG.E.x = 228; play(FIG.P, 'idle'); play(FIG.E, 'idle');
  document.body.classList.add('cine'); arena.classList.add('cine');
  ST = { kind: fromTheater ? 'theater' : 'intro', lines: openingScript(), i: -1, buf: '', bg: 'street', mood: 'night' };
  $('#story').hidden = false; kb.value = ''; blurKB(); focusKB();
  updatePauseBtn();
  nextLine();
}
function showMidCutscene(nd, fromTheater) {
  phase = 'story';
  const bossNode = R && R.map && R.map[MAP_LAYERS - 1] && R.map[MAP_LAYERS - 1][0];
  const bossId = (bossNode && bossNode.foe) || 'queen';
  FOE = { ...(findEnemy(bossId) || ENEMIES[3]) }; S = freshState();
  FIG.P.x = 96; FIG.E.id = bossId; FIG.E.x = 340; play(FIG.P, 'idle'); play(FIG.E, 'idle');
  document.body.classList.add('cine'); arena.classList.add('cine');
  ST = { kind: fromTheater ? 'theater' : 'mid', nd, lines: midScript(bossId), i: -1, buf: '', bg: 'street', mood: 'ominous' };
  if (!fromTheater) { R.midStorySeen = true; saveRunSnapshot('midStory'); }
  $('#story').hidden = false; kb.value = ''; blurKB(); focusKB();
  updatePauseBtn();
  nextLine();
}
function showFinalBossStory(fromTheater) {
  phase = 'story';
  $('#startScr').hidden = true; $('#chScr').hidden = true; $('#resultScr').hidden = true;
  if (!fromTheater && R && !R.bossMode) {
    const heal = Math.round(R.pmax * 0.5);
    R.php = Math.min(R.pmax, R.php + heal);
    R.finalBoss = true;
    R.at = { t: 'boss', foe: 'overlord', layer: MAP_LAYERS - 1 };
    R.trail.push(R.at);
    saveRunSnapshot('finalIntro');
  }
  FOE = { ...FINAL_BOSS }; S = freshState(); [0, 1, 2].forEach(newSlotWord); renderWords();
  FIG.P.x = 96; FIG.E.id = 'overlord'; FIG.E.x = 340; play(FIG.P, 'idle'); play(FIG.E, 'idle');
  $('#eName').textContent = FOE.name; setText($('#eTag'), 'FINAL BOSS');
  $('#wave').textContent = '👑 บอสสุดท้าย · ยอดหอคอย';
  document.body.classList.add('cine'); arena.classList.add('cine');
  ST = { kind: fromTheater ? 'theater' : 'finalIntro', lines: finalBossIntroScript(), i: -1, buf: '', bg: 'boss', mood: 'eclipse' };
  $('#story').hidden = false; kb.value = ''; blurKB(); focusKB();
  updatePauseBtn();
  nextLine();
}
const GLY = [];
function glyphImg(i) {
  if (!GLY[i]) { const g = new Px(12, 14); g.blit(GKO, 3, 5, { X: '#fde68a' }); g.blit(MARKS[i], 5, 1, { X: '#fde68a' }); g.outline('#a16207'); GLY[i] = g.toCanvas(document.createElement('canvas')); }
  return GLY[i];
}
// วรรณยุกต์สีทองลอยออกจากราชินีกลับสู่เมือง
function risingGlyphs(x, t) {
  for (let i = 0; i < 18; i++) {
    const ph = (t * 0.28 + i / 18) % 1, side = i % 2 ? 1 : -1;
    const xx = x + side * (10 + ph * (120 + (i * 37) % 160)), yy = GROUND * 2 - 70 - ph * 250 - Math.sin(ph * 6 + i) * 8;
    sctx.globalAlpha = Math.min(1, ph * 6, (1 - ph) * 2.5);
    sctx.drawImage(glyphImg(i % MARKS.length), Math.round(xx) - 12, Math.round(yy) - 14, 24, 28);
  }
  sctx.globalAlpha = 1;
}
// วังวนวรรณยุกต์หมุนวนดูดพลังเข้าหาบอส (Act I / II / III / Final)
function vortexGlyphs(x, t) {
  const cy = GROUND * 2 - 96;
  for (let i = 0; i < 14; i++) {
    const ph = (t * 0.45 + i / 14) % 1;
    const rad = (1 - ph) * 145 + 16;
    const ang = t * 2.6 + i * (Math.PI * 2 / 14) + ph * 3;
    const xx = x + Math.cos(ang) * rad, yy = cy + Math.sin(ang) * rad * 0.55;
    sctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
    sctx.drawImage(glyphImg(i % MARKS.length), Math.round(xx) - 10, Math.round(yy) - 12, 20, 24);
  }
  sctx.globalAlpha = 1;
}
function storyScript() {
  const again = META.wins > 0, low = R.php < R.pmax * 0.5, strong = R.ups.length >= 5;
  const vsCard = { tag: 'ACT III · ศึกชี้ชะตา', title: `${FOE.icon} ${FOE.name}`, sub: BOSS_SUB[FOE.id] || trait(FOE), color: '#f0abfc' };
  if (FOE.id !== 'queen') {
    const id = FOE.id;
    const intro = {
      mirror:  ['บี๊บ! ตรวจพบห้องโถงกระจกเงา... คำพูดที่นี่จะกลับด้านทั้งหมด!', 'ทุกสิ่งที่เจ้ามองเห็นคือภาพสะท้อน... อ่านจากขวาไปซ้าย แล้วพิมพ์คำจริงให้ถูกสิ!', 'ระวังนะไอริน! อ่านคำกลับด้านให้ชัด อย่าสับสนลำดับตัวอักษร!'],
      phantom: ['บี๊บ! หมอกลงหนาจัด! สัญญาณคำศัพท์กำลังจางหายไป...', 'ในสายหมอกของข้า คำทุกคำจะเลือนหายในพริบตา... นิ้วของเจ้าจำแป้นได้จริงหรือ?', 'ไอริน! รีบอ่านคำก่อนมันจาง แล้วพิมพ์สัมผัสด้วยความจำเลย!'],
      jester:  ['บี๊บ! สัญญาณแป้นพิมพ์รวน! มีใครบางคนแฮกสายคีย์บอร์ด!', 'ฮ่าๆ ยินดีต้อนรับสู่เวทีตัวตลก! ข้าจะสลับปุ่ม 2 ตัวกลางไฟต์ ดูซิจะพิมพ์ถูกไหม!', 'ดูแถบสีเขียวด้านบนให้ดีนะไอริน ว่าคู่ปุ่มไหนถูกสลับอยู่!'],
      twins:   ['บี๊บ! ตรวจพบคลื่นความร้อนและคลื่นน้ำพร้อมกัน... ศัตรูมีสองตัว!', 'ข้าคืออัคคี! และข้าคือวารี! เลือกเป้าให้ถูกแล้วรับมือพวกเราสองคนพร้อมกันให้ได้!', 'อัคคีแพ้ 💧 น้ำ · วารีแพ้ 🌪️ ลม — ถ้าล้มตัวหนึ่ง อีกตัวจะโกรธนะ!']
    }[id];
    return [
      { who: 'robo', mood: 'ominous', card: vsCard, t: intro[0] },
      { who: id, mood: 'vortex', fx: 'vortex', e: 'charge', flash: 'purple', shake: true, card: null, t: intro[1] },
      { who: 'me', mood: 'clash', say: { th: 'พร้อมแล้ว', en: 'ready now' }, p: 'block' },
      { who: 'robo', t: intro[2] },
      { who: 'me', choice: [
        { icon: '🔥', name: 'ใจกล้า', desc: 'เริ่มไฟต์ด้วยเกจท่าไม้ตาย +50%', say: { th: 'ลุยเลย', en: 'bring it' }, bonus: 'ult', p: 'attack',
          then: [{ who: id, e: 'charge', t: 'น่าสนใจ! เข้ามาเลย!' }] },
        { icon: '🧊', name: 'ใจเย็น', desc: 'เริ่มไฟต์พร้อมโล่ 1 ครั้ง', say: { th: 'ตั้งการ์ด', en: 'stay calm' }, bonus: 'shield', p: 'block',
          then: [{ who: id, e: 'charge', t: 'ระวังตัวดีนี่... แต่จะกันได้นานแค่ไหนกัน?' }] }] }
    ];
  }
  return [
    { who: 'robo', mood: 'ominous', card: vsCard, t: 'บี๊บ! ตรวจพบคลื่นวรรณยุกต์ความเข้มสูง... ประตูข้างหน้าคือวังของราชินี!' },
    { who: 'queen', mood: 'vortex', fx: 'vortex', e: 'charge', flash: 'purple', shake: true, card: null, t: again ? 'เจ้าอีกแล้วหรือ นักพิมพ์... ครั้งก่อนข้าแค่ประมาท คราวนี้ไม่มีทางหรอก!'
                                         : 'หึๆ... นักพิมพ์ตัวน้อย ฝ่าลูกน้องข้ามาจนถึงวังได้ด้วยหรือ' },
    { who: 'queen', t: 'ไม้เอก ไม้โท ไม้ตรี ไม้จัตวา... วรรณยุกต์ทุกตัวในนครนีออนเป็นของข้าแล้ว! คำทุกคำจะต้องไร้เสียงสูงต่ำตลอดไป' },
    { who: 'me', mood: 'clash', say: { th: 'คืนวรรณยุกต์มา', en: 'give them back' }, p: 'block' },
    { who: 'queen', t: low ? 'เลือดเหลือแค่นั้น ยังกล้าสั่งข้าอีกหรือ? น่าขันจริงๆ!'
                     : strong ? 'อืม... เจ้าแข็งแกร่งขึ้นมากระหว่างทาง แต่ก็แค่นั้นแหละ'
                     : 'สั่งข้าหรือ? นิ้วแค่นั้นจะทำอะไรข้าได้' },
    { who: 'robo', t: 'ไอริน! ระวังนะ ถ้าเลือดนางเหลือครึ่ง นางจะโกรธแล้วโจมตีถี่ขึ้น!' },
    { who: 'me', choice: [
      { icon: '🔥', name: 'ใจกล้า', desc: 'เริ่มไฟต์ด้วยเกจท่าไม้ตาย +50%', say: { th: 'ลุยเลย', en: 'bring it' }, bonus: 'ult', p: 'attack',
        then: [{ who: 'queen', e: 'charge', t: 'ฮะ! ใจกล้าดีนี่ มาดูกันว่าใครจะเหลือรอด!' }] },
      { icon: '🧊', name: 'ใจเย็น', desc: 'เริ่มไฟต์พร้อมโล่ 1 ครั้ง', say: { th: 'ตั้งการ์ด', en: 'stay calm' }, bonus: 'shield', p: 'block',
        then: [{ who: 'queen', e: 'charge', t: 'สุขุมดีนี่... แต่การ์ดนั่นจะทนได้สักกี่ที?' }] }] }
  ];
}
let ST = null;
const storyLang = () => cfg.mode === 'en' ? 'en' : cfg.mode === 'bi' && Math.random() < .5 ? 'en' : 'th';
function showStory(nd, fromTheater) {
  phase = 'story';
  FOE = makeFoe(nd); S = freshState(); [0, 1, 2].forEach(newSlotWord); renderWords();
  FIG.P.x = 96; FIG.E.id = FOE.sprite; FIG.E.x = 360; play(FIG.P, 'idle'); play(FIG.E, 'idle');
  $('#eName').textContent = FOE.name; setText($('#eTag'), 'BOSS');
  $('#wave').textContent = `ชั้น ${nd.layer + 1} / ${MAP_LAYERS}`;
  document.body.classList.add('cine'); arena.classList.add('cine');
  ST = { kind: fromTheater ? 'theater' : 'boss', nd, lines: storyScript(), i: -1, buf: '', bonus: null, bg: 'boss', mood: 'ominous' };
  if (!fromTheater) saveRunSnapshot('bossStory');
  $('#story').hidden = false; kb.value = ''; blurKB(); focusKB();
  updatePauseBtn();
  nextLine();
}
function nextLine() {
  ST.i++; ST.buf = ''; kb.value = '';
  const L = ST.lines[ST.i];
  if (!L) return endStory();
  const h = typeof currentHero === 'function' ? currentHero() : null;
  if (h && h.id !== 'airin') {   // บทเขียนชื่อไอรินไว้ตรงๆ: เล่นตัวอื่นก็แทนชื่อในบทและตัวเลือก
    if (typeof L.t === 'string') L.t = L.t.replaceAll('ไอริน', h.name);
    if (L.choice) L.choice.forEach(c => { if (typeof c.desc === 'string') c.desc = c.desc.replaceAll('ไอริน', h.name); });
  }
  ST.shown = 0; ST.full = !L.t;
  if ('mood' in L) ST.mood = L.mood;
  if ('bg' in L) ST.bg = L.bg;
  if ('hideP' in L) ST.hideP = !!L.hideP;
  if ('hideE' in L) ST.hideE = !!L.hideE;
  if ('card' in L) showCineCard(L.card);
  if (L.foeId) FIG.E.id = L.foeId;
  if (L.pFromX != null) FIG.P.x = L.pFromX;
  if (L.pTargetX != null) ST.pTargetX = L.pTargetX;
  if (L.eFromX != null) FIG.E.x = L.eFromX;
  if (L.eTargetX != null) ST.eTargetX = L.eTargetX;
  if (L.flash) flash(L.flash);
  if (L.shake) shake();
  if (L.sfx === 'ult') SFX.ultStart();
  else if (L.sfx === 'warn') SFX.warn();
  else if (L.sfx === 'counter') SFX.counter();
  const [name, col] = L.who === 'me' && h ? [h.speaker, h.accent] : (SPEAKER[L.who] || [FOE.icon + ' ' + FOE.name, '#f0abfc']);
  const stEl = $('#story'), who = $('#story .who'), port = $('#storyPort');
  who.textContent = name; who.style.color = col;
  stEl.style.setProperty('--sc', col);
  const pId = L.who === 'me' ? (h ? h.id : 'airin') : (L.who !== 'robo' && L.who !== 'nar' ? (L.who || FOE.sprite) : '');
  if (pId === 'overlord') {
    port.hidden = false;
    port.innerHTML = `<img src="${OVERLORD_PORT}" alt="">`;
  } else if (pId) {
    port.hidden = false;
    port.innerHTML = `<img src="art/portraits/${pId}.png" alt="">`;
  } else if (L.who === 'robo') {
    port.hidden = false;
    port.textContent = '🤖';
  } else {
    port.hidden = true;
    port.innerHTML = '';
  }
  if (L.e) { play(FIG.E, L.e); if (L.e === 'charge') setTimeout(() => phase === 'story' && FIG.E.st === L.e && play(FIG.E, 'idle'), 900); }
  if ('fx' in L) { ST.fx = L.fx; ST.fxT = 0; if (L.fx === 'glyphs') SFX.win(); }
  if (L.p) play(FIG.P, L.p);
  if (L.say) { const lang = storyLang(); L.w = makeWord(L.say[lang], lang, 'story'); }
  if (L.choice) L.choice.forEach(c => { const lang = storyLang(); c.w = makeWord(c.say[lang], lang, 'story'); });
  if (L.who !== 'me' && L.who !== 'nar') tone(SPEAKER_PITCH[L.who] || 520, 0.05, 'square', 0.04);
  renderStory();
}
function renderStory() {
  const L = ST.lines[ST.i], txt = $('#story .txt'), rep = $('#story .reply'), hint = $('#story .hint');
  $('#story').classList.toggle('choice', !!L.choice);
  if (L.t !== undefined) {
    txt.textContent = [...L.t].slice(0, Math.floor(ST.shown)).join('');
    rep.innerHTML = '';
    hint.innerHTML = IS_TOUCH
      ? (ST.full ? 'แตะเพื่อไปต่อ' : 'แตะเพื่อแสดงทั้งหมด') + '<button type="button" class="st-skip">ข้าม ⏭</button>'
      : (ST.full ? '<kbd>Enter</kbd> ต่อไป' : '<kbd>Enter</kbd> แสดงทั้งหมด') + ' · <kbd>Esc</kbd> ข้าม';
  } else if (L.say) {
    txt.textContent = 'พิมพ์คำพูดของคุณ:';
    rep.innerHTML = `<span class="w">${wordHTML(L.w, ST.buf)}</span>`;
    hint.innerHTML = IS_TOUCH ? 'แตะเพื่อเปิดแป้นพิมพ์ <button type="button" class="st-skip">ข้าม ⏭</button>' : '<kbd>Esc</kbd> ข้าม';
  } else {
    txt.textContent = 'คุณจะตอบว่า...';
    rep.innerHTML = '<div class="upcs">' + L.choice.map((c, i) => {
      const m = match(ST.buf, c.w);
      return `<button class="upc ${ST.buf && !m.ok ? 'off' : ST.buf ? 'lock' : ''}" data-i="${i}"><div class="nm">${c.icon} ${esc(c.name)}</div>` +
        `<div class="ds">${esc(c.desc)}</div><div class="w">${wordHTML(c.w, ST.buf)}</div></button>`;
    }).join('') + '</div>';
    rep.querySelectorAll('.upc').forEach(b => b.onclick = e => { e.stopPropagation(); pickStory(L.choice[+b.dataset.i]); });
    hint.innerHTML = IS_TOUCH ? 'แตะตัวเลือก หรือพิมพ์คำในกรอบ' : 'พิมพ์คำในกรอบเพื่อเลือก (หรือคลิก)';
  }
  const sk = hint.querySelector('.st-skip');
  if (sk) sk.onclick = e => { e.stopPropagation(); storySkip(); };
}
function storyTick(dt) {
  const eGoal = ST.eTargetX != null ? ST.eTargetX : 228;
  if (Math.abs(FIG.E.x - eGoal) > 1) FIG.E.x += Math.sign(eGoal - FIG.E.x) * Math.min(Math.abs(eGoal - FIG.E.x), 180 * dt);
  if (ST.pTargetX != null && Math.abs(FIG.P.x - ST.pTargetX) > 1) {
    FIG.P.x += Math.sign(ST.pTargetX - FIG.P.x) * Math.min(Math.abs(ST.pTargetX - FIG.P.x), 180 * dt);
  }
  if (ST.fx) ST.fxT += dt;
  const L = ST.lines[ST.i];
  if (L && L.t && !ST.full) {
    const was = Math.floor(ST.shown);
    ST.shown += dt * 38;
    const chars = [...L.t];
    if (ST.shown >= chars.length) ST.full = true;
    const now = Math.floor(ST.shown);
    if (now !== was) {
      const ch = chars[Math.min(chars.length - 1, now - 1)];
      if (ch && ch.trim() && L.who !== 'nar') {
        ST.blipN = (ST.blipN || 0) + 1;
        if (ST.blipN % 3 === 1) {
          const base = SPEAKER_PITCH[L.who] || 520;
          tone(base * (0.94 + Math.random() * 0.12), 0.032, 'triangle', 0.025);
        }
      }
      renderStory();
    }
  }
}
function storyAdvance() {
  const L = ST.lines[ST.i];
  if (!L || L.t === undefined) return;   // บทของเราต้องพิมพ์
  if (!ST.full) { ST.shown = [...L.t].length; ST.full = true; renderStory(); return; }
  nextLine();
}
function storySkip() {
  if (!ST) return;
  const ci = ST.lines.findIndex(l => l.choice);
  if (ci >= 0 && ST.i < ci) { ST.i = ci - 1; nextLine(); }
  else if (ci < 0 || ST.i > ci) endStory();
  else storyAdvance();
}
function storyInput() {
  const L = ST.lines[ST.i];
  if (!L || L.t !== undefined) { kb.value = ''; return; }
  const v = kb.value.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
  const opts = L.say ? [L.w] : L.choice.map(c => c.w);
  const ok = opts.filter(w => match(v, w).ok);
  if (v === '' || ok.length) {
    if ([...v].length > [...ST.buf].length) SFX.tick([...v].length);
    ST.buf = v; kb.value = v;
    const done = ok.find(w => match(v, w).full);
    if (done) { if (L.say) { SFX.uiOk(); return nextLine(); } return pickStory(L.choice.find(c => c.w === done)); }
    return renderStory();
  }
  const prevOk = opts.filter(w => match(ST.buf, w).ok);
  kb.value = ST.buf;
  if (checkLayoutMismatch(v, ST.buf, prevOk)) return;
  SFX.err(); anim($('#story'), 'err', 230);
}
function pickStory(c) {
  if (phase !== 'story') return;
  ST.bonus = c.bonus; if (c.ending) ST.ending = c.ending;
  SFX.uiOk();
  if (c.p) play(FIG.P, c.p);
  if (c.then) ST.lines.splice(ST.i + 1, 0, ...c.then);
  nextLine();
}
function endStory() {
  const cur = ST;
  hideCineUI();
  ST = null;
  if (!cur) return toMenu();
  if (cur.kind === 'theater') return showStoryTheater();
  if (cur.kind === 'intro') return enterNode(R.map[0][0]);
  if (cur.kind === 'mid') return enterNode(cur.nd, true);
  if (cur.kind === 'finalIntro') { FOE = { ...FINAL_BOSS }; return startFight(); }
  if (cur.kind === 'finalEnding') {
    R.ending = 'true';
    META.endings = Object.assign({}, META.endings, { true: (META.endings && META.endings.true || 0) + 1 });
    if (!R.bossMode) { META.shards += 40; META.total += 40; }
    saveMeta();
    return showResult(true);
  }
  if (cur.end) {
    if (cur.ending === 'trueRoute') return showFinalBossStory(false);
    const e = cur.ending || 'friend';
    R.ending = e; META.endings = Object.assign({}, META.endings, { [e]: (META.endings && META.endings[e] || 0) + 1 }); saveMeta();
    return showResult(true);
  }
  META.story = (META.story || 0) + 1; saveMeta();
  R.storyBonus = cur.bonus;
  startFight();
}
/* ---------- โรงฉายเนื้อเรื่อง 4 องก์ (ดูย้อนหลังหรือเริ่มรันพร้อมบทเปิดเรื่องได้ตลอด) ---------- */
function showStoryTheater() {
  if (HELP) showHelp(false);
  cleanupActiveState();
  $('#startScr').hidden = true; $('#resultScr').hidden = true;
  const endN = Object.keys(META.endings || {}).length;
  showChoice({
    title: '📖 โรงฉายเนื้อเรื่อง 4 องก์',
    sub: `ฉากจบที่ปลดล็อก ${endN}/${Object.keys(ENDINGS).length} · เลือกชมคัตซีนแต่ละองก์หรือเริ่มรันเต็มรูปแบบ`,
    lobbyMenu: true,
    opts: [
      { icon: '🌙', name: 'องก์ที่ 1: ค่ำคืนที่เสียงหายไป', desc: 'บทเปิดเรื่อง — ราชินีวรรณยุกต์ยึดหอคอยและโจรค้อนคีย์', word: { th: 'หนึ่ง', en: 'one' }, fn: () => showOpeningCutscene(true), end: 1 },
      { icon: '🌆', name: 'องก์ที่ 2: เงามืดเหนือหอคอย', desc: 'ฉากกลางเรื่องชั้น 4 — เผชิญหน้าคำท้าจากบอส', word: { th: 'สอง', en: 'two' }, fn: () => { R = newRun(); R.map = genMap(); showMidCutscene(null, true); }, end: 1 },
      { icon: '⚔', name: 'องก์ที่ 3: ศึกชี้ชะตา (Boss VS)', desc: 'ฉากเผชิญหน้าบอสชั้น 7 พร้อม Boss Card', word: { th: 'บอส', en: 'boss' }, fn: () => { R = newRun(); showStory({ t: 'boss', foe: 'queen', layer: 6 }, true); }, end: 1 },
      { icon: '👑', name: 'องก์สุดท้าย: จักรพรรดิไร้เสียง', desc: 'บทเปิดตัวบอสสุดท้ายบนยอดหอคอยต้องห้าม', word: { th: 'ท้าย', en: 'final' }, fn: () => { R = newRun(); showFinalBossStory(true); }, end: 1 },
      { icon: '▶', name: 'เริ่มรันพร้อมบทเปิดเรื่อง', desc: 'เล่นตั้งแต่ Act I → แผนที่ 7 ชั้น → Act IV / บอสสุดท้าย', word: { th: 'ลุย', en: 'play' }, fn: () => startRun({ withIntro: true }), end: 1 },
      { icon: '🏠', name: 'กลับ Lobby', desc: 'กลับหน้าแรก', word: { th: 'ออก', en: 'exit' }, fn: toMenu, end: 1 }
    ]
  });
  $('#chCards').style.display = 'grid';
  $('#chCards').style.gridTemplateColumns = 'repeat(auto-fit,minmax(220px,1fr))';
}

/* ---------- เหตุการณ์ระหว่างทาง ---------- */
const PASS = { icon: '🚶', name: 'เดินผ่าน', desc: 'ไม่เป็นไร ไปต่อ', word: { th: 'ผ่าน', en: 'pass' }, fn: () => {} };
const EVENTS = [
  () => ({ title: '📦 หีบสมบัติ', sub: 'หีบเก่าวางอยู่กลางทาง ข้างในมีเสียงเหรียญกระทบกัน', opts: [
    { icon: '🪙', name: 'เปิดหีบ', desc: 'ได้เหรียญ 20–40', word: { th: 'เปิด', en: 'open' },
      fn: () => { const c = Math.round(rand(20, 40)); R.coins += c; R.earned += c; return `ได้ ${c} 🪙`; } }, PASS] }),
  () => ({ title: '⛩ ศาลพระภูมิร้าง', sub: 'ศาลเล็กๆ มีแสงม่วงเรืองรอง ดูเหมือนจะต้องการเครื่องเซ่น', opts: [
    { icon: '🩸', name: 'ไหว้ด้วยเลือด', desc: `เสีย HP 15% · ได้อัปเกรดสุ่ม 1 อย่าง`, word: { th: 'ไหว้', en: 'offer' },
      cond: () => R.php > R.pmax * 0.2, fn: () => { R.php -= Math.round(R.pmax * 0.15); const u = randomUp(); applyUp(u); return `ได้ ${u.icon} ${u.name}`; } }, PASS] }),
  () => ({ title: '🐈 แมวจรจัด', sub: 'แมวผอมๆ ร้องเหมียวๆ เดินตามไม่ยอมไป', opts: [
    { icon: '🐟', name: 'ให้อาหาร', desc: 'จ่าย 15 🪙 · ได้โล่ 1 ครั้ง + ฟื้น HP 10', word: { th: 'ให้อาหาร', en: 'feed' },
      cond: () => R.coins >= 15, fn: () => { R.coins -= 15; R.shields++; R.php = Math.min(R.pmax, R.php + 10); return 'แมวมอบโล่ให้ 🛡️ +1'; } }, PASS] }),
  () => ({ title: '♨ บ่อน้ำพุร้อน', sub: 'ไอน้ำอุ่นๆ ลอยขึ้นมาจากซอกหิน', opts: [
    { icon: '🛁', name: 'แช่น้ำ', desc: 'ฟื้น HP 25%', word: { th: 'แช่', en: 'soak' },
      fn: () => { const h = Math.min(R.pmax - R.php, Math.round(R.pmax * .25)); R.php += h; return h > 0 ? `ฟื้น HP +${h}` : 'HP เต็มอยู่แล้ว ♨'; } },
    { icon: '💪', name: 'ฝึกใต้น้ำตก', desc: 'HP สูงสุด +8 (ไม่ฟื้นเลือด)', word: { th: 'ฝึก', en: 'train' },
      fn: () => { R.pmax += 8; return 'HP สูงสุด +8'; } }, PASS] })
];
const PICK_WORDS = { th: ['ไฟ','ลม','ดิน','น้ำ','ฟ้า','เมฆ'], en: ['fire','wind','rock','wave','sky','moon'] };

/* ================= Thai-aware matching =================
   แบ่งคำเป็น "กลุ่มตัวอักษร" (พยัญชนะ + สระบน/ล่าง/วรรณยุกต์ที่ซ้อนอยู่)
   ภายในกลุ่มเดียวกัน ยอมให้พิมพ์เครื่องหมายสลับลำดับได้ */
const MARK_RE = /[ัำ-ฺ็-๎]/;
const isThai = c => /[฀-๿]/.test(c);
function markRank(c) {
  if (c === 'ำ') return 3;
  const k = c.charCodeAt(0);
  if (k >= 0xE48 && k <= 0xE4B) return 1;
  if (k >= 0xE4C && k <= 0xE4E) return 2;
  return 0;
}
function clusters(s, raw) {
  const out = [];
  for (const ch of s) {
    if (MARK_RE.test(ch) && out.length) out[out.length - 1].m.push(ch);
    else out.push({ b: ch, m: [] });
  }
  if (!raw) for (const c of out) c.m.sort((a, b) => markRank(a) - markRank(b));
  return out;
}
const sameMarks = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
function missingMarks(have, need) {
  const r = [...need];
  for (const x of have) { const i = r.indexOf(x); if (i < 0) return null; r.splice(i, 1); }
  return r;
}
const TH_DIGITS = '๐๑๒๓๔๕๖๗๘๙';
const normDigit = ch => { const d = TH_DIGITS.indexOf(ch); return d >= 0 ? String(d) : ch; };
const sameBase = (a, b, lang) => a === b || (lang === 'th' && a >= '0' && a <= '9' && b === TH_DIGITS[+a]);
const TH_NUM_HINT = (() => {
  const m = {};
  for (let r = 0; r < KB_TH.s.length; r++) {
    const sr = [...KB_TH.s[r]], ur = [...KB_TH.u[r]], er = [...KB_EN.u[r]];
    for (let c = 0; c < sr.length; c++) {
      if ('๐๑๒๓๔๕๖๗๘๙฿'.includes(sr[c])) m[sr[c]] = { en: er[c].toUpperCase(), th: ur[c] };
    }
  }
  return m;
})();
function getThaiNumHint() {
  if (!S || !S.running || !FOE || FOE.id !== 'ghost' || S.ultMode || (R && (R.pvp || R.practice))) return '';
  if (S.buf) {
    const nxt = validFor(S.buf).map(w => expectedNext(S.buf, w)).find(c => c && TH_NUM_HINT[c]);
    if (nxt) {
      const h = TH_NUM_HINT[nxt], d = TH_DIGITS.indexOf(nxt);
      if (IS_TOUCH) return d >= 0 ? `เลขไทย <b>${nxt}</b> พิมพ์เลข <b>${d}</b> แทนได้` : `สัญลักษณ์ <b>${nxt}</b>`;
      return `กด <kbd>Shift</kbd>+<kbd>${esc(h.en)} ${esc(h.th)}</kbd> → <b>${nxt}</b>` + (d >= 0 ? ` · หรือ <b>${d}</b>` : '');
    }
  }
  const seen = [], add = ch => { if (TH_NUM_HINT[ch] && !seen.includes(ch)) seen.push(ch); };
  const live = S.slots.filter(w => w && !w.trap && w.lang === 'th');
  live.forEach(w => add(w.c[0].b));
  live.forEach(w => { for (const c of w.c) add(c.b); });
  if (!seen.length) return '';
  if (IS_TOUCH) return 'เลขไทย ๐–๙ พิมพ์ด้วยเลข 0–9 บนแป้นได้';
  return seen.slice(0, 4).map(ch => {
    const h = TH_NUM_HINT[ch];
    return `${ch}=<kbd>⇧${esc(h.en)} ${esc(h.th)}</kbd>`;
  }).join(' · ') + ' (หรือ 0–9)';
}
function match(typed, w) {
  const tc = clusters(typed), gc = w.c;
  if (!tc.length) return { ok: true, n: 0, partial: false, full: false };
  if (tc.length > gc.length) return { ok: false };
  for (let i = 0; i < tc.length - 1; i++)
    if (!sameBase(tc[i].b, gc[i].b, w.lang) || !sameMarks(tc[i].m, gc[i].m)) return { ok: false };
  const l = tc.length - 1, a = tc[l], g = gc[l];
  if (!sameBase(a.b, g.b, w.lang)) return { ok: false };
  const miss = missingMarks(a.m, g.m);
  if (!miss) return { ok: false };
  return { ok: true, n: tc.length, partial: miss.length > 0, full: !miss.length && tc.length === gc.length };
}
function expectedNext(typed, w) {
  const tc = clusters(typed), gc = w.c;
  if (!tc.length) return gc[0].b;
  const l = tc.length - 1;
  const miss = missingMarks(tc[l].m, gc[l].m);
  if (miss && miss.length) return miss[0];
  return gc[l + 1] ? gc[l + 1].b : null;
}
function makeWord(text, lang, kind) {
  return { text, lang, kind, c: clusters(text), raw: clusters(text, true), len: [...text].length };
}

/* ================= State ================= */
const $ = s => document.querySelector(s);
function setText(el, v) { v = String(v); if (el && el._t !== v) { el._t = v; el.textContent = v; } }
function setHtml(el, v) { if (el && el._h !== v) { el._h = v; el.innerHTML = v; } }
function setW(el, v) { if (el && el._w !== v) { el._w = v; el.style.width = v; } }
const kb = $('#kb'), arena = $('#arena');
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
document.body.classList.toggle('is-touch', IS_TOUCH);
function setKb(val) {
  if (kb.value !== val) {
    kb.value = val;
    try { kb.setSelectionRange(val.length, val.length); } catch {}
  }
}
function syncKbBtn() {
  const on = document.activeElement === kb;
  document.body.classList.toggle('kb-on', on);
  setText($('#kbBtn'), on ? '⌨ ซ่อน' : '⌨ พิมพ์');
}
function focusKB(force = false) {
  if (IS_TOUCH && !force) {
    const typingStory = phase === 'story' && typeof ST !== 'undefined' && ST && ST.lines[ST.i] && ST.lines[ST.i].say;
    const pvpCd = phase === 'busy' && typeof R !== 'undefined' && R && R.pvp && typeof S !== 'undefined' && S && S.pvLive;
    if (phase !== 'fight' && !typingStory && !pvpCd) return;
  }
  try { kb.focus({ preventScroll: true }); } catch { kb.focus(); }
  syncKbBtn();
}
function blurKB() {
  if (IS_TOUCH && document.activeElement === kb) kb.blur();
  syncKbBtn();
}
const ASSET_VER = '20261205b';
const HEROES = {
  airin: {
    id: 'airin', name: 'ไอริน', speaker: '⚡ ไอริน', accent: '#67e8f9',
    titleArt: 'art/title-airin.png', portrait: 'art/portraits/airin.png',
    perk: '⚡ ไอริน · คำเร็ว (⚡) +15% · Speed-Crit ×1.35',
    ultMode: 'frames', ultTag: '✦ ULTIMATE BURST ✦',
    ultNames: ['คมดาบอักษรผ่าฟากฟ้า', 'เพลงดาบแสงนีออน', 'พายุคีย์บอร์ดทลายฟ้า'],
    resPose: { win: 'art/poses/airin-win-5.png', lose: 'art/poses/airin-hurt-2b.png' },
    mod: { fast: 1.15, speedCrit: 1.35 }
  },
  phimphon: {
    id: 'phimphon', name: 'โซล่า', speaker: '☀️ โซล่า', accent: '#fbbf24',
    titleArt: `art/title-phimphon.png?v=${ASSET_VER}`, portrait: 'art/portraits/phimphon.png',
    perk: '☀️ โซล่า · คำแรง (🔥) +25% · เกจอัลติไว +20%',
    ultMode: 'video', ultVideo: `art/ult-phimphon.mp4?v=${ASSET_VER}`, ultTag: '✦ SOLAR OVERLOAD ✦', ultClass: 'solar',
    ultTitleAt: 1.4, ultImpactAt: 8.15,
    ultNames: ['สุริยันถล่มเมือง', 'ดวงอาทิตย์เทียมโอเวอร์โหลด', 'มหาอัคคีสุริยะ'],
    resPose: { win: 'art/poses/phimphon-win-3.png', lose: 'art/poses/phimphon-hurt-2.png' },
    mod: { heavy: 1.25, ultGain: 1.2 }
  }
};
const CFG_KEY = 'typegame.cfg.v1';
const cfg = {
  mode: 'th', diff: 'normal', ultCine: 'full', hero: 'airin',
  bgmVol: 80, sfxVol: 100, tickMode: 'thock', fxLevel: 'full', shake: 'full',
  fontLg: false, haptics: true, decoys: true, parryAssist: false, mutators: []
};
try {
  const sc = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
  if (sc) {
    if (sc.mode === 'th' || sc.mode === 'en' || sc.mode === 'bi') cfg.mode = sc.mode;
    if (DIFF[sc.diff]) cfg.diff = sc.diff;
    if (sc.ultCine === 'full' || sc.ultCine === 'skip') cfg.ultCine = sc.ultCine;
    if (HEROES[sc.hero]) cfg.hero = sc.hero;
    if (typeof sc.bgmVol === 'number') cfg.bgmVol = Math.max(0, Math.min(100, Math.round(sc.bgmVol)));
    if (typeof sc.sfxVol === 'number') cfg.sfxVol = Math.max(0, Math.min(100, Math.round(sc.sfxVol)));
    if (sc.tickMode === 'thock' || sc.tickMode === 'synth' || sc.tickMode === 'off') cfg.tickMode = sc.tickMode;
    if (sc.fxLevel === 'full' || sc.fxLevel === 'reduced') cfg.fxLevel = sc.fxLevel;
    if (sc.shake === 'full' || sc.shake === 'light' || sc.shake === 'off') cfg.shake = sc.shake;
    if (typeof sc.fontLg === 'boolean') cfg.fontLg = sc.fontLg;
    if (typeof sc.haptics === 'boolean') cfg.haptics = sc.haptics;
    if (typeof sc.decoys === 'boolean') cfg.decoys = sc.decoys;
    if (typeof sc.parryAssist === 'boolean') cfg.parryAssist = sc.parryAssist;
    if (Array.isArray(sc.mutators)) cfg.mutators = sc.mutators.filter(id => ENDLESS_MODS.some(m => m.id === id));
  }
} catch (e) {}
function heroId() { return (R && R.hero && HEROES[R.hero]) ? R.hero : (HEROES[cfg.hero] ? cfg.hero : 'airin'); }
function currentHero() { return HEROES[heroId()]; }
function saveCfg() {
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify({
      mode: cfg.mode, diff: cfg.diff, ultCine: cfg.ultCine, hero: cfg.hero,
      bgmVol: cfg.bgmVol, sfxVol: cfg.sfxVol, tickMode: cfg.tickMode, fxLevel: cfg.fxLevel,
      shake: cfg.shake, fontLg: cfg.fontLg, haptics: cfg.haptics, decoys: cfg.decoys,
      parryAssist: cfg.parryAssist, mutators: cfg.mutators
    }));
  } catch (e) {}
}
function applySettings() {
  if (typeof BGM !== 'undefined') BGM.setVol?.(cfg.bgmVol / 100);
  if (typeof SFX !== 'undefined') {
    SFX.setVol?.(cfg.sfxVol / 100);
    SFX.setTickMode?.(cfg.tickMode);
    SFX.setHaptics?.(!!cfg.haptics);
  }
  document.body.classList.toggle('font-lg', !!cfg.fontLg);
  document.body.classList.toggle('fx-reduced', cfg.fxLevel === 'reduced');
}
function applyHeroUI() {
  const h = HEROES[cfg.hero] || HEROES.airin;
  const active = currentHero();
  const scr = $('#startScr');
  for (const id of Object.keys(HEROES)) {
    document.body.classList.toggle('hero-' + id, active.id === id);
    if (scr) scr.classList.toggle('hero-' + id, h.id === id);
  }
  const pn = $('#pName');
  if (pn) pn.textContent = active.name;
  const perk = $('#heroPerk');
  if (perk) { perk.textContent = h.perk || ''; perk.hidden = !h.perk; }
  const ha = $('#heroArt');
  if (ha && ha.dataset.hero !== h.id) {
    ha.dataset.hero = h.id;
    ha.src = h.titleArt;
  }
  if (typeof FIG !== 'undefined' && FIG.P) { FIG.P.id = active.id; lastStageF = -1; }
}
function syncCfgUI() {
  document.querySelectorAll('[data-group=mode] .opt').forEach(o => o.classList.toggle('sel', o.dataset.v === cfg.mode));
  document.querySelectorAll('[data-group=diff] .opt').forEach(o => o.classList.toggle('sel', o.dataset.v === cfg.diff));
  document.querySelectorAll('[data-group=hero] .opt').forEach(o => o.classList.toggle('sel', o.dataset.v === cfg.hero));
  applyHeroUI();
  const skip = cfg.ultCine === 'skip';
  const ub = $('#ultModeBtn');
  if (ub) { ub.classList.toggle('skip', skip); setText(ub, skip ? '⚡ คัตซีน: ย่อ' : '🎬 คัตซีน: เต็ม'); }
  const pb = $('#pauseUltBtn');
  if (pb) { pb.classList.toggle('skip', skip); setText(pb, skip ? '⚡ คัตซีนท่าไม้ตาย: ย่อ (ข้ามอัตโนมัติ)' : '🎬 คัตซีนท่าไม้ตาย: เต็ม'); }
}
function toggleUltCine() {
  cfg.ultCine = cfg.ultCine === 'skip' ? 'full' : 'skip';
  saveCfg(); syncCfgUI();
  if (cfg.ultCine === 'full' && phase === 'fight') loadUltFrames();
  toast(cfg.ultCine === 'skip' ? '⚡ คัตซีนท่าไม้ตาย: ย่อ (ข้ามอัตโนมัติ)' : '🎬 คัตซีนท่าไม้ตาย: เต็ม');
  focusKB();
}
let S, R, FOE = ENEMIES[0], phase = 'menu', PK = null, SHOP = null;   // phase: menu | fight | pick | shop | result
const HEAL_BETWEEN = 0.15;   // ฟื้นเลือดหลังชนะแต่ละไฟต์ (สัดส่วนของ HP สูงสุด)

/* ================= แต้มถาวรข้ามรัน (localStorage) =================
   จบรันได้ "เศษคริสตัล 💎" → ถวายที่ศาลเจ้าเพื่ออัปเกรดถาวร */
const META_KEY = 'typegame.meta.v1';
const PERKS = [
  { id: 'hp',     icon: '❤', name: 'หัวใจนักสู้',   desc: 'HP สูงสุดเริ่มต้น +10',            max: 3, cost: 20, w: { th: 'ใจ', en: 'heart' } },
  { id: 'coin',   icon: '🪙', name: 'ถุงเงินติดตัว', desc: 'เริ่มรันพร้อมเหรียญ +15',          max: 3, cost: 25, w: { th: 'ทอง', en: 'gold' } },
  { id: 'heal',   icon: '🍵', name: 'ลมหายใจสงบ',   desc: 'ฟื้นเลือดระหว่างไฟต์ +5%',         max: 2, cost: 30, w: { th: 'ยา', en: 'tea' } },
  { id: 'ult',    icon: '✨', name: 'จิตตื่นรู้',      desc: 'เริ่มไฟต์ด้วยเกจท่าไม้ตาย +20%',  max: 2, cost: 30, w: { th: 'พลัง', en: 'power' } },
  { id: 'card',   icon: '🃏', name: 'ตาที่สาม',      desc: 'การ์ดอัปเกรดให้เลือก 4 ใบ (เดิม 3)', max: 1, cost: 80, w: { th: 'ไพ่', en: 'card' } },
  { id: 'dice',   icon: '🎲', name: 'ลูกเต๋าเหมียว', desc: 'สุ่มของในร้านครั้งแรกฟรี',          max: 1, cost: 40, w: { th: 'ลูกเต๋า', en: 'dice' } },
  { id: 'revive', icon: '🪽', name: 'ขนนกฟีนิกซ์',   desc: 'ตายครั้งแรกในรัน ฟื้นคืน 30% HP',   max: 1, cost: 100, w: { th: 'ฟื้น', en: 'rise' } }
];
const META_EXIT = { th: 'ออก', en: 'back' }, META_RESET = { th: 'รีเซ็ต', en: 'wipe' }, META_OPEN = { th: 'ศาล', en: 'shrine' };
const perkCost = (p, lv) => p.cost * (lv + 1);
function loadMeta() {
  const d = { shards: 0, lv: {}, runs: 0, wins: 0, best: 0, total: 0, endless: 0, miss: {},
    bestWpm: 0, bestAcc: 0, bossClears: {}, pvp: { wins: 0, played: 0 }, endlessByDiff: {} };
  try {
    const o = Object.assign(d, JSON.parse(localStorage.getItem(META_KEY)) || {});
    if (!o.miss || typeof o.miss !== 'object') o.miss = {};
    if (!o.bossClears || typeof o.bossClears !== 'object') o.bossClears = {};
    if (!o.pvp || typeof o.pvp !== 'object') o.pvp = { wins: 0, played: 0 };
    if (!o.endlessByDiff || typeof o.endlessByDiff !== 'object') o.endlessByDiff = {};
    return o;
  } catch (e) { return d; }
}
const DIFF_RANK = { easy: 1, normal: 2, hard: 3 };
function recordCareerStats(wpm, acc, words) {
  if (!words || words < 1) return;
  if (wpm > (META.bestWpm || 0)) META.bestWpm = wpm;
  const rAcc = Math.round(acc * 10) / 10;
  if (rAcc > (META.bestAcc || 0)) META.bestAcc = rAcc;
}
function recordBossClear(bossId, diff, secs, wpm) {
  if (!bossId) return;
  META.bossClears = META.bossClears || {};
  const cur = META.bossClears[bossId] || { count: 0, diff: '', bestSec: 0, bestWpm: 0 };
  cur.count = (cur.count || 0) + 1;
  if ((DIFF_RANK[diff] || 0) > (DIFF_RANK[cur.diff] || 0)) cur.diff = diff;
  if (secs > 0 && (!cur.bestSec || secs < cur.bestSec)) cur.bestSec = secs;
  if (wpm > (cur.bestWpm || 0)) cur.bestWpm = wpm;
  META.bossClears[bossId] = cur;
}
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) {} }
const META = loadMeta();
const lv = id => META.lv[id] || 0;
// เศษคริสตัลที่ได้ตอนจบรัน: ไฟต์ที่ชนะ + เหรียญที่หาได้ + โบนัสพิชิตรัน
function runShards(win) {
  const parts = [[`ชนะ ${R.cleared} ไฟต์`, R.cleared * 6], [`เหรียญ ${R.earned}`, Math.floor(R.earned / 4)]];
  if (win) parts.push(['พิชิตรัน', 25]);
  const filtered = parts.filter(p => p[1] > 0);
  const mutN = (!R.endless && Array.isArray(R.mutators)) ? R.mutators.length : 0;
  if (mutN > 0 && filtered.length) {
    const sub = filtered.reduce((a, p) => a + p[1], 0);
    const bonus = Math.max(1, Math.round(sub * 0.15 * mutN));
    filtered.push([`กฎพิเศษ ×${mutN} (+${mutN * 15}%)`, bonus]);
  }
  return filtered;
}
function newRun() {
  const h = HEROES[cfg.hero] || HEROES.airin;
  const mod = Object.assign({ atk: 1, fast: 1, heavy: 1, speedCrit: 1.25, elemMult: 1.5, forgive: false, shieldEvery: 0, counterWin: 0, counterMult: 1,
    ultGain: 1, stamCost: 1, leech: 0, comboCap: 20, letters: {} }, h.mod || {});
  return {
    hero: h.id,
    php: 100 + lv('hp') * 10, pmax: 100 + lv('hp') * 10, shields: 0, coins: lv('coin') * 15, earned: 0, bought: [],
    revive: lv('revive'), revived: false, map: null, at: null, trail: [], cleared: 0, ups: [], taken: {}, time: 0, maxCombo: 0,
    endlessMod: null, mutators: Array.isArray(cfg.mutators) ? [...cfg.mutators] : [], scrolls: [],
    midStorySeen: false, finalBoss: false,
    mod,
    stats: { correct: 0, errors: 0, words: 0, blocks: 0, counters: 0, miss: {} }
  };
}
function freshState() {
  WORD_HIST.newFight();   // ไฟต์ใหม่: เลื่อนประวัติคำ (กันซ้ำ 3 ไฟต์ล่าสุด)
  let ehp = Math.round(FOE.hp * DIFF[cfg.diff].hp * (FOE.boss && cfg.diff === 'hard' ? BOSS_HARD.hp : 1));
  let twins = null;
  if (FOE.bossMech === 'twins') {
    const h = Math.round(ehp / 2); ehp = h * 2;
    twins = [
      { name: 'อัคคี', icon: '🔴', elem: 'fire', hp: h, max: h },
      { name: 'วารี', icon: '🔵', elem: 'water', hp: h, max: h }
    ];
  }
  return {
    running: false, paused: false, over: false,
    php: R.php, pmax: R.pmax, ehp, emax: ehp, ehpVis: ehp, ehpVisAt: 0, elem: FOE.elem || null, twins,
    keySwap: null, stealthPeek: 0, lastAtkElem: null, lastAtkSuper: false, overlordHits: 0,
    shields: R.shields, forgiven: false, enraged: false, defGoldSeen: false, graceResume: 0, introT: 0,
    pendingBanner: null, pendingToast: null,
    stamina: 100, tired: false, ult: lv('ult') * 20,
    ultMode: false, ultWord: null, ultTime: 0, ultMax: 0,
    combo: 0, maxCombo: 0, buf: '',
    wordStartAt: null, wordMistake: false, burn: null, chillUntil: 0,
    fireInfuseUntil: 0, enemyFreezeUntil: 0, affixHits: 0, scrollWords: [],
    slots: [null, null, null], def: null,
    enemy: { state: 'idle', t: 3, charge: 0, chargeMax: 1 },
    freeze: 0, activeTime: 0,
    stats: { correct: 0, errors: 0, words: 0, blocks: 0, counters: 0, start: 0, end: 0, miss: {} }
  };
}
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const pickLang = () => cfg.mode === 'bi' ? (Math.random() < 0.5 ? 'th' : 'en') : cfg.mode;
const comboMult = () => 1 + Math.min(S.combo, R.mod.comboCap) * 0.1;
const feverTier = () => (!S || !S.running) ? 0 : S.combo >= 20 ? 2 : S.combo >= 10 ? 1 : 0;
const counterWin = () => Math.min(
  COUNTER_WINDOW + (S.def ? [...S.def.text].length * COUNTER_PER_CHAR : 0) + R.mod.counterWin +
    (hasMod('parry') ? 0.3 : 0) +
    (FOE && FOE.affix && FOE.affix.id === 'hasted' ? 0.15 : 0) +
    (!R.pvp && cfg.parryAssist ? 0.25 : 0),
  S.enemy.chargeMax * 0.6);
// เริ่มพิมพ์คำกันตอนไหน (เวลาที่เหลือของแถบชาร์จ) — null = ยังไม่เริ่ม / ลบจนว่างแล้ว
const defEarly = () => S.defStart != null && S.defStart > counterWin() + 0.05;
const idleTime = () => rand(...DIFF[cfg.diff].idle) * FOE.idle * (S.enraged ? 0.6 : 1);
// บอสโกรธ (เลือด < ครึ่ง) ตีสองจังหวะ: หลังจบท่าหนึ่ง (กันได้/โดน) ชาร์จต่อทันทีสลับกัน — 5 ตัว/วิ เดิมชนะบอสเลือดเต็มทุกตัวใน ~30 วิ
const nextIdle = () => {
  if (!R.pvp && !S.tut && cfg.diff !== 'easy' && FOE && FOE.boss && S.enraged) {
    S.chain = !S.chain;
    if (S.chain) { fx('bad', '⚠ ตีซ้ำ!', E, 0, -60); return rand(0.5, 0.8); }
  }
  return idleTime();
};
function letterMult(w) {
  let m = 1;
  for (const [ch, k] of Object.entries(R.mod.letters)) if (w.text.includes(ch)) m *= k;
  return m;
}
function targetElem(w) {
  if (S && S.twins && w && w.twin != null && S.twins[w.twin]) return S.twins[w.twin].elem;
  return S ? S.elem : FOE.elem;
}
function atkDmg(w, i) {
  const atkEl = (S && S.fireInfuseUntil && gclock < S.fireInfuseUntil) ? 'fire' : w.elem;
  const em = (R && (R.practice || R.pvp)) ? 1 : elemMult(atkEl, targetElem(w));
  const modAtk = (hasMod('glass') ? 1.5 : 1) * (hasMod('long') ? 1.25 : 1) * (hasMod('parry') && !S.cBuff ? 0.85 : 1);
  const cMult = S.cBuff ? (hasMod('parry') ? 3 : 1 + (COUNTER_NEXT - 1) * R.mod.counterMult) : 1;
  const decMult = w.decree ? 1.65 : 1;
  const slotMult = i === 0 ? (R.mod.fast || 1) : i === 2 ? R.mod.heavy : 1;
  const affixMult = (FOE && FOE.affix && FOE.affix.id === 'armored') ? (i === 0 ? 0.65 : i === 2 ? 1.35 : 1) : 1;
  const feverDmg = feverTier() >= 2 ? 1.15 : 1;
  return Math.round((3 + w.len * 2.2) * comboMult() * (S.tired ? 0.5 : 1) * R.mod.atk * slotMult * affixMult * letterMult(w) * em * cMult * modAtk * decMult * feverDmg);
}
const TIERS = ['s', 'm', 'l'];

function pickTwinTarget(i) {
  if (!S || !S.twins) return null;
  const a0 = S.twins[0].hp > 0, a1 = S.twins[1].hp > 0;
  if (a0 && !a1) return 0;
  if (!a0 && a1) return 1;
  if (i === 0) return 0;
  if (i === 1) return 1;
  return S.twins[0].hp >= S.twins[1].hp ? 0 : 1;
}
const SWAP_PAIRS = {
  th: [['ก','น'], ['ร','ม'], ['ด','ต'], ['ส','ว'], ['บ','ป'], ['ง','ย']],
  en: [['a','e'], ['r','t'], ['s','n'], ['o','i'], ['l','d'], ['c','p']]
};
function rollKeySwap(silent) {
  const langs = cfg.mode === 'bi' ? ['th', 'en'] : [cfg.mode];
  const pairs = [], map = {};
  for (const l of langs) {
    const prev = S.keySwap && S.keySwap.pairs.find(p => isThai(p[0]) === (l === 'th'));
    const pool = SWAP_PAIRS[l].filter(p => !prev || p[0] !== prev[0]);
    const pair = pick(pool.length ? pool : SWAP_PAIRS[l]);
    pairs.push(pair);
    const [a, b] = pair;
    map[a] = b; map[b] = a;
    if (!isThai(a)) { map[a.toUpperCase()] = b.toUpperCase(); map[b.toUpperCase()] = a.toUpperCase(); }
  }
  S.keySwap = { pairs, map, nextAt: gclock + (S.enraged ? 10 : 14) };
  if (!silent) {
    SFX.warn();
    toast('🔄 สลับแป้นใหม่: ' + pairs.map(([a, b]) => `${a} ⇄ ${b}`).join(' · '));
  }
  renderWords();
}

function newSlotWord(i, forceSafe) {
  const others = S.slots.filter((w, j) => w && j !== i);
  if (S.def) others.push(S.def);
  if (Array.isArray(S.scrollWords)) S.scrollWords.forEach(sw => sw && others.push(sw));
  let w;
  // บอสสุดท้ายช่วงโกรธ (≤50% HP): ช่องที่ 3 เป็น "ประกาศิตต่อเนื่อง" ประโยคยาววัดความแม่นยำ
  if (FOE.bossMech === 'final' && S && S.enraged && i === 2 && typeof OVERLORD_DECREES !== 'undefined') {
    for (let k = 0; k < 20; k++) {
      const lang = pickLang();
      const txt = pick(WORD_HIST.fresh(OVERLORD_DECREES[lang]));
      w = makeWord(txt, lang, 'atk'); w.decree = true;
      if (!others.some(o => o.text === w.text || normDigit(o.c[0].b) === normDigit(w.c[0].b))) break;
    }
    WORD_HIST.mark(w.text);
    const usedEl = S.slots.filter((x, j) => x && j !== i && x.elem).map(x => x.elem);
    const fresh = ELEM_KEYS.filter(e => !usedEl.includes(e));
    w.elem = pick(fresh.length ? fresh : ELEM_KEYS);
    S.slots[i] = w;
    return;
  }
  const tierIdx = hasMod('long') ? Math.min(2, i + 1) : i;
  for (let k = 0; k < 40; k++) {
    const lang = pickLang();
    let list;
    if (R && R.adaptive && S && S.adaptive && S.adaptive.pool[lang]) {
      list = S.adaptive.pool[lang][TIERS[i]];
    } else if (CUSTOM_PACK.pool && R && !R.pvp && !R.adaptive) {
      list = CUSTOM_PACK.pool[TIERS[tierIdx]];
    } else {
      const rPool = Math.random();
      const pool = rPool < (FOE.boss ? 0.85 : 0.65) ? FOE.words[lang]
        : (!FOE.boss && rPool < 0.8 && WORD_BANK[lang]) ? WORD_BANK[lang][Math.random() < 0.5 ? 'home' : 'bottom']
        : WORDS[lang];
      list = pool[TIERS[tierIdx]];
      if (pool !== WORDS[lang] && list.every(t => WORD_HIST.seen(t))) list = WORDS[lang][TIERS[tierIdx]];   // คำธีมหมด → ยืมกองกลางแทนการซ้ำ
    }
    const txt = pick(WORD_HIST.fresh(list));   // ไม่ซ้ำกับคำในไฟต์นี้ + 2 ไฟต์ก่อน (words.js)
    const wLang = (CUSTOM_PACK.pool && R && !R.pvp && !R.adaptive) ? (/[\u0E00-\u0E7F]/.test(txt) ? 'th' : 'en') : lang;
    w = makeWord(txt, wLang, 'atk');
    if (!others.some(o => o.text === w.text || normDigit(o.c[0].b) === normDigit(w.c[0].b))) break;
  }
  WORD_HIST.mark(w.text);
  // บอสแฝด: แยกเป้าหมายตามช่อง
  if (S && S.twins) w.twin = pickTwinTarget(i);
  // ธาตุ: สุ่มธาตุไฟ/น้ำ/ลม (ปิดในโหมดฝึกและ PvP)
  if (R && !R.practice && !R.pvp) {
    const usedEl = S.slots.filter((x, j) => x && j !== i && x.elem).map(x => x.elem);
    const fresh = ELEM_KEYS.filter(e => !usedEl.includes(e));
    w.elem = pick(fresh.length && Math.random() < 0.7 ? fresh : ELEM_KEYS);
  }
  // คำหลอก (Decoy): สุ่มเกิดได้เฉพาะช่อง 0 หรือ 1 (ทีละไม่เกิน 1 ช่อง, ตั้งแต่ชั้น 2 / ด่าน 2 / ท้าบอส)
  const canTrap = !forceSafe && cfg.decoys !== false && R && !R.practice && !R.pvp && i < 2 &&
    ((R.at && R.at.layer >= 1) || (R.endless && R.wave >= 2) || R.bossMode) &&
    !S.slots.some((x, j) => j !== i && x && x.trap);
  const trapChance = (FOE.affix && FOE.affix.id === 'trapper') ? 0.36 : FOE.boss || FOE.elite ? 0.22 : cfg.diff === 'easy' ? 0.08 : 0.14;
  if (canTrap && Math.random() < trapChance) {
    w.trap = true; w.born = gclock; w.elem = null;
  } else {
    // กลไกบอสกระจก / บอสล่องหน
    if (FOE.bossMech === 'mirror' && ((S && S.enraged) || i >= 1)) w.mirror = true;
    if (FOE.bossMech === 'stealth') { w.stealth = true; w.born = gclock; }
  }
  S.slots[i] = w;
}

function dealDamage(dmg, kind = 'atk', power = 0, twinIdx = null) {
  if (R.pvp) return pvDeal(dmg, kind, power);
  if (R.practice) { S.ehp = Math.max(1, S.ehp - dmg); return; }   // หุ่นซ้อมไม่ตาย
  if (S.twins) {
    const alive = S.twins.map((t, idx) => t.hp > 0 ? idx : -1).filter(idx => idx >= 0);
    if (kind === 'ult' && alive.length === 2) {
      const each = Math.round(dmg * 0.65);
      S.twins.forEach(t => t.hp = Math.max(0, t.hp - each));
    } else {
      const ti = (twinIdx != null && S.twins[twinIdx] && S.twins[twinIdx].hp > 0) ? twinIdx : (alive[0] ?? 0);
      S.twins[ti].hp = Math.max(0, S.twins[ti].hp - dmg);
    }
    S.ehp = S.twins[0].hp + S.twins[1].hp;
    if (S.ehp <= 0) return endFight(true);
    const dead = S.twins.find(t => t.hp <= 0), live = S.twins.find(t => t.hp > 0);
    if (dead && live && !S.enraged) {
      S.enraged = true; hitstop(160); flash('purple'); shake(2); SFX.bossRoar();
      banner(`👯 ${dead.name} ล้มลง!`, `${live.icon} ${live.name} โกรธแล้ว — โจมตีถี่ขึ้น!`);
      const liveIdx = S.twins.indexOf(live);
      S.slots.forEach(w => { if (w) w.twin = liveIdx; });
    }
    return;
  }
  S.ehp = Math.max(0, S.ehp - dmg);
  if (S.ehp <= 0) return endFight(true);
  if (FOE.boss && !S.enraged && S.ehp <= S.emax / 2) {
    S.enraged = true; hitstop(160); flash('purple'); shake(2); SFX.bossRoar();
    let sub = 'โจมตีถี่ขึ้น — ตั้งสติไว้';
    if (FOE.id === 'queen') {
      const nextEl = pick(ELEM_KEYS.filter(e => e !== S.elem));
      S.elem = nextEl;
      sub = `เปลี่ยนธาตุเป็น ${ELEMENTS[nextEl].icon} ${ELEMENTS[nextEl].name} (แพ้ ${ELEMENTS[ELEMENTS[nextEl].weak].icon}) · โจมตีถี่ขึ้น!`;
    } else if (FOE.bossMech === 'final') {
      const nextEl = pick(ELEM_KEYS.filter(e => e !== S.elem));
      S.elem = nextEl;
      newSlotWord(2, true);
      sub = `เข้าสู่ประกาศิตต่อเนื่อง! พิมพ์ผิดบอสฟื้น +8 HP · ช่องขวาคือประโยคทลายผนึก!`;
    } else if (FOE.bossMech === 'mirror') {
      S.slots.forEach(w => { if (w && !w.trap) w.mirror = true; });
      sub = 'ทุกช่องกลับด้านแล้ว!';
    } else if (FOE.bossMech === 'swap') {
      rollKeySwap(true);
      sub = 'สลับแป้นไวขึ้น!';
    }
    banner(FOE.name + ' โกรธแล้ว!', sub);
    renderWords();
  }
}
function addUlt(n) {
  const was = S.ult >= 100;
  const modUlt = hasMod('blitz') ? 1.3 : 1;
  const feverUlt = feverTier() >= 1 ? 1.15 : 1;
  S.ult = Math.min(S.tut && S.tut.id !== 'ult' ? 90 : 100, S.ult + n * R.mod.ultGain * modUlt * feverUlt);   // ตอนฝึก เกจยังไม่เต็มก่อนถึงขั้นท่าไม้ตาย
  if (!was && S.ult >= 100) { SFX.ultReady(); toast('ท่าไม้ตายพร้อม! กด Tab'); }
}
function addCombo() {
  const step = hasMod('blitz') ? 2 : 1;
  for (let k = 0; k < step; k++) {
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
    if (R.mod.shieldEvery && S.combo % R.mod.shieldEvery === 0) { S.shields++; fx('msg', '+🛡️ โล่', P, 40, -50); }
    if (S.combo === 5) fx('msg', '✨ 5 COMBO!', P, 0, -55);
    else if (S.combo === 10) { fx('gold', '🔥 10 COMBO!', P, 0, -55); SFX.ultReady(); }
    else if (S.combo === 15) fx('gold', '⚡ 15 COMBO!', P, 0, -55);
    else if (S.combo === 20) { fx('gold', '⚡ 20 FEVER!', P, 0, -55); SFX.ultReady(); }
    if (R.pvp && S.combo > 0 && S.combo % 10 === 0 && typeof pvOnCombo === 'function') pvOnCombo(S.combo);
  }
  if (S.combo >= 2) anim($('#combo'), 'pop', 200);
}

function trapHit(i) {
  const dmg = Math.round(DIFF[cfg.diff].dmg * 0.65);
  play(FIG.P, 'hurt'); SFX.hurt(); flash('red'); shake(2); hitstop(90);
  fx('hurtp', '☠️ คำหลอก! -' + dmg, P, 0, -10);
  if (S.combo >= 5) SFX.comboBreak();
  if (S.combo >= 3) fx('bad', 'คอมโบหลุด', P, 0, -45);
  S.combo = 0; S.stats.errors++;
  const safe = R.practice;
  S.php = Math.max(safe ? 1 : 0, S.php - dmg);
  newSlotWord(i, true);
  anim($('#s' + i), 'pop', 260);
  if (S.php <= 0 && R.revive > 0) {
    R.revive--; R.revived = true; S.php = Math.round(S.pmax * 0.3);
    setTimeout(() => { if (!S.running) return; play(FIG.P, 'ult'); SFX.ultStart(); flash('white'); fx('big', '🪽 ฟื้นคืนชีพ!', P, 0, -40); setTimeout(() => S.running && play(FIG.P, 'idle'), 900); }, 300);
    return;
  }
  if (S.php <= 0) endFight(false);
}

function attack(i, speedCrit = false) {
  const w = S.slots[i];
  if (w.trap) return trapHit(i);
  const atkEl = (S.fireInfuseUntil && gclock < S.fireInfuseUntil) ? 'fire' : w.elem;
  const em = (R.practice || R.pvp) ? 1 : elemMult(atkEl, targetElem(w));
  const scMult = speedCrit ? (R.mod.speedCrit || 1.25) : 1;
  const dmg = Math.round(atkDmg(w, i) * scMult), buffed = S.cBuff; S.cBuff = false;
  if (R.pvp && i === 2) return pvHeavy(w, dmg);
  S.lastAtkElem = atkEl; S.lastAtkSuper = em > 1 || !!w.decree;
  addCombo(); S.stats.words++;
  const healAmt = (R.mod.leech || 0) + (hasMod('vamp') ? 2 : 0);
  if (healAmt) S.php = Math.min(S.pmax, S.php + healAmt);
  const power = Math.min(1, w.len / 10 + (em > 1 || w.decree || speedCrit ? 0.3 : 0));
  SFX.whoosh();
  play(FIG.P, 'attack');
  S.ehpVis = S.ehp; S.ehpVisAt = gclock + HIT_DELAY / 1000;
  setTimeout(() => {
    S.ehpVisAt = 0; S.ehpVis = S.ehp;
    hurtE(); spark(E, em > 1 || w.decree || speedCrit ? 'blue' : ''); SFX.hit(power);
    if (em > 1 || w.decree || speedCrit) SFX.crit(); else if (em < 1) SFX.resist();
    const lbl = (w.decree ? '💥 ทลายประกาศิต! -' + dmg : (buffed ? '⚡' : '') + (em > 1 ? `${ELEMENTS[atkEl].icon} แพ้ทาง! -${dmg}` : em < 1 ? `-${dmg} (ต้าน)` : '-' + dmg));
    fx(em > 1 || w.decree || speedCrit ? 'gold' : power > 0.6 ? 'big' : 'dmg', lbl, E, rand(-30, 30));
    if (speedCrit) fx('gold', '⚡ CRIT!', E, rand(-20, 20), -36);
    hitstop(50 + power * 70); if (power > 0.5 || em > 1 || w.decree || speedCrit) shake(w.decree ? 3 : em > 1 ? 2 : 1);
  }, HIT_DELAY);
  addUlt(dmg * 0.8);
  dealDamage(dmg, 'atk', power, w.twin);
  // ผลข้างเคียงธาตุเมื่อโจมตีแพ้ทาง (em > 1): ไฟ = Burn 2 ทิก, น้ำ = Chill 4 วิ, ลม = Gust +SP/+Ult
  if (S.running && em > 1 && !R.practice && !R.pvp) {
    if (atkEl === 'fire') {
      S.burn = { ticks: 2, dmg: Math.max(4, Math.round(dmg * 0.12)), nextAt: gclock + 1.2, twin: w.twin };
    } else if (atkEl === 'water') {
      S.chillUntil = Math.max(S.chillUntil || 0, gclock + 4.0);
      fx('msg', '💧 CHILL', E, 0, -52);
    } else if (atkEl === 'wind') {
      S.stamina = Math.min(100, S.stamina + 15);
      addUlt(5);
      fx('msg', '🌪️ +SP', P, 24, -48);
    }
  }
  // กฎพิเศษ (คลื่นธาตุแปรปรวน): โดนแพ้ทางแล้วศัตรูสลับธาตุทันที
  if (S.running && hasMod('chaos') && em > 1 && !S.twins && S.elem) {
    S.elem = pick(ELEM_KEYS.filter(e => e !== S.elem));
    fx('msg', `${ELEMENTS[S.elem].icon} สลับธาตุ!`, E, 0, -55);
  }
  // Elite Affix: Shifter สลับธาตุทุก 3 ครั้งที่โดนตี
  if (S.running && FOE.affix && FOE.affix.id === 'shifter' && !S.twins && S.elem) {
    S.affixHits = (S.affixHits || 0) + 1;
    if (S.affixHits % 3 === 0) {
      S.elem = pick(ELEM_KEYS.filter(e => e !== S.elem));
      fx('msg', `🌀 ${ELEMENTS[S.elem].icon} สลับธาตุ!`, E, 0, -55);
    }
  }
  // บอสสุดท้ายสลับธาตุทุก 3 การโจมตี
  if (S.running && FOE.bossMech === 'final') {
    S.overlordHits = (S.overlordHits || 0) + 1;
    if (S.overlordHits % 3 === 0) {
      S.elem = pick(ELEM_KEYS.filter(e => e !== S.elem));
      fx('msg', `${ELEMENTS[S.elem].icon} เปลี่ยนธาตุ!`, E, 0, -55);
    }
  }
  // ตีคำปกติสำเร็จ → ล้างคำหลอกในช่องอื่นให้หายไปด้วย (Trapper affix: ทำลายคำหลอกแถม +8 ดาเมจ!)
  let shatteredTrap = false;
  S.slots.forEach((o, j) => { if (j !== i && o && o.trap) { shatteredTrap = true; newSlotWord(j, true); anim($('#s' + j), 'pop', 260); } });
  if (shatteredTrap && S.running && FOE.affix && FOE.affix.id === 'trapper') {
    fx('gold', '🪤 ทำลายกับดัก! -8', E, 20, -44);
    dealDamage(8, 'trap', 0.3, w.twin);
  }
  newSlotWord(i);
  const el = $('#s' + i); anim(el, 'pop', 260);
  tutEvent('attack');
  if (R.adaptive && S.adaptive) adaptiveOnAttack(w);
}

function block() {
  const rem = S.enemy.chargeMax - S.enemy.charge;
  const parry = rem <= counterWin() && S.defStart != null && !defEarly();   // ก่อนล้าง S.def (ช่วงทองยาวตามคำ)
  const defLen = S.def ? S.def.len || [...S.def.text].length : 3;
  S.def = null; S.defStart = null; S.defGoldSeen = false; S.enemy.state = 'idle'; S.enemy.t = nextIdle();
  // กันได้ = คอมโบไม่หลุด แต่ไม่เพิ่ม (เดิม +1 ทุกครั้ง → รอกันอย่างเดียวคอมโบ ×3 ชนะได้โดยไม่ต้องตี)
  anim(P, 'shield', 460); play(FIG.P, 'block'); play(FIG.E, 'attack');
  if (parry) {
    S.stats.counters++;
    // สวนกลับ = ศัตรูเสียหลัก (ไม่มีดาเมจ) + คำโจมตีถัดไปแรง ×2 — กัน/สวนอย่างเดียวชนะไม่ได้ ต้องตี (เดิมสวนแรง 26 = รอสวนอย่างเดียวก็ชนะ ดู HANDOFF)
    const dmg = Math.round(COUNTER_CHIP * (3 + defLen * 2.2) * comboMult() * (S.tired ? 0.5 : 1) * R.mod.counterMult);
    S.cBuff = true;
    SFX.counter();
    setTimeout(() => { play(FIG.P, 'attack'); }, 160);
    setTimeout(() => { hurtE(); spark(E); spark(E, 'blue'); fx('gold', dmg ? 'COUNTER! -' + dmg : 'COUNTER!', E, 0, -10); fx('msg', hasMod('parry') ? '⚡ คำต่อไป ×3' : '⚡ คำต่อไป ×2', P, 40, -40); shake(2); hitstop(140); }, 160 + HIT_DELAY);
    addUlt(COUNTER_ULT); if (dmg) dealDamage(dmg, 'counter');
    if (R.pvp) pvSend({ t: 'blk', c: 1 });
  } else {
    S.stats.blocks++;
    if (R.pvp) pvSend({ t: 'blk', c: 0 });
    SFX.block(); spark(P, 'blue'); fx('msg', 'BLOCK', P, 40, -20); hitstop(60);
    addUlt(4);
  }
  tutEvent(parry ? 'counter' : 'block');
}

function enemyStartCharge() {
  const e = S.enemy;
  const blitzMult = hasMod('blitz') ? 0.8 : 1;
  const hasteMult = (FOE && FOE.affix && FOE.affix.id === 'hasted') ? 0.8 : 1;
  e.state = 'charge'; e.charge = 0; e.chargeMax = R.pvp ? PVP.charge : DIFF[cfg.diff].charge * FOE.charge * (FOE.boss && cfg.diff === 'hard' ? BOSS_HARD.charge : 1) * blitzMult * hasteMult;
  if (R.pvp) S.pvDmg = S.pvQ.shift();
  const lang = pickLang();
  const defs = (FOE.def || DEF)[lang];
  let t; do { t = pick(defs); } while (S.slots.some(w => w && w.c[0].b === t[0]) && Math.random() < 0.9);
  S.def = makeWord(t, lang, 'def'); S.defStart = null; S.defGoldSeen = false;
  S.buf = ''; kb.value = '';
  E.classList.add('charging'); play(FIG.E, 'charge');
  SFX.warn();
  if (S.tut) { e.chargeMax = 4; tutEvent('charge'); }   // ตอนฝึกชาร์จช้า
  renderWords();
}

function enemyHit() {
  const glassMult = hasMod('glass') ? 1.5 : 1;
  const dmg = R.pvp ? S.pvDmg : Math.round(DIFF[cfg.diff].dmg * FOE.dmg * glassMult);
  S.def = null; S.defGoldSeen = false; S.enemy.state = 'idle'; S.enemy.t = nextIdle();
  if (R.pvp) pvSend({ t: 'land', dmg: S.shields > 0 ? 0 : dmg });
  E.classList.remove('charging');
  play(FIG.E, 'attack');
  setTimeout(() => {
    if (!S.running) return;
    if (S.shields > 0) {
      S.shields--; anim(P, 'shield', 460); play(FIG.P, 'block'); SFX.block(); spark(P, 'blue'); fx('msg', 'โล่กันไว้!', P, 40, -20); hitstop(60);
      return;
    }
    play(FIG.P, 'hurt'); SFX.hurt(); flash('red'); shake(2); hitstop(90);
    fx('hurtp', '-' + dmg, P);
    if (S.combo >= 5) SFX.comboBreak();
    if (S.combo >= 3) fx('bad', 'คอมโบหลุด', P, 0, -40);
    S.combo = 0; renderWords();
    const safe = R.practice;
    S.php = Math.max(safe ? 1 : 0, S.php - dmg);
    if (R.pvp) S.pvTaken += dmg;
    tutEvent('hurt');
    if (S.php <= 0 && R.revive > 0) {   // ขนนกฟีนิกซ์
      R.revive--; R.revived = true;
      S.php = Math.round(S.pmax * 0.3);
      setTimeout(() => { if (!S.running) return; play(FIG.P, 'ult'); SFX.ultStart(); flash('white'); fx('big', '🪽 ฟื้นคืนชีพ!', P, 0, -40); setTimeout(() => S.running && play(FIG.P, 'idle'), 900); }, 300);
      return;
    }
    if (S.php <= 0) endFight(false);
  }, HIT_DELAY);
  revalidate();
}

function mistake() {
  S.stats.errors++; S.wordMistake = true; tutEvent('mistake');
  if (R && R.adaptive && S.adaptive) { S.adaptive.miss++; renderAdaptiveCoach(); }
  S.stamina = Math.max(0, S.stamina - 10 * R.mod.stamCost);
  if (FOE.bossMech === 'stealth') S.stealthPeek = gclock + 0.9;   // พิมพ์ผิดให้แวบเห็นคำกันค้าง
  // บอสสุดท้าย (จักรพรรดิไร้เสียง): พิมพ์ผิดแล้วบอสฟื้นเลือด!
  if (FOE.bossMech === 'final' && !R.practice && S.running) {
    const h = S.enraged ? 8 : 6;
    if (S.ehp < S.emax) {
      S.ehp = Math.min(S.emax, S.ehp + h);
      spark(E);
      fx('bad', `🩸 ฟื้น +${h} HP`, E, 0, -35);
    }
  }
  // กฎพิเศษ (คำสาปเลือด): พิมพ์ผิดเสียเลือดเล็กน้อย (ไม่ถึงตาย)
  if (hasMod('vamp') && S.running && S.php > 1) {
    S.php = Math.max(1, S.php - 2);
    fx('hurtp', '-2', P, 24, -22);
  }
  const willBreak = S.combo >= 5 && !(R.mod.forgive && !S.forgiven);
  if (willBreak) SFX.comboBreak(); else SFX.err();
  if (S.ultMode) anim($('#ultBox'), 'err', 230);
  else if (S.def && (!S.buf || match(S.buf, S.def).ok)) anim($('#defBox'), 'err', 230);
  else {
    const locked = [...document.querySelectorAll('#words .slot.lock')];
    if (locked.length) locked.forEach(el => anim(el, 'err', 230));
    else document.querySelectorAll('#words .slot').forEach(el => anim(el, 'err', 230));
  }
  if (R.mod.forgive && !S.forgiven && S.combo > 0) { S.forgiven = true; fx('msg', '🧘 ใจนิ่ง', P, 0, -40); return; }
  if (S.combo >= 3) fx('bad', 'คอมโบหลุด', P, 0, -40);
  S.combo = 0;
}

/* ---------- คัตซีนท่าไม้ตาย (Ultimate Cutscene 114 เฟรม) ---------- */
const ULT_NAMES = ['คมดาบอักษรผ่าฟากฟ้า', 'เพลงดาบแสงนีออน', 'พายุคีย์บอร์ดทลายฟ้า'];
// คัตซีนโหลดแบบค่อยเป็นค่อยไป (เดิมยิงทั้ง 112 ใบ ~12MB พร้อมกันตอนเริ่มไฟต์แรก → แย่งเน็ตกับภาพในไฟต์):
//  1) เปิดหน้า: ยังไม่โหลด  2) เริ่มไฟต์แรก: รอหน้าโหลดเสร็จ + เครื่องว่าง แล้วโหลดเฟรมช่วงแรก ULT_EARLY ใบ (≈1.5 วิแรกของคัตซีน)
//  3) ที่เหลือทยอยโหลดทีละ ULT_BATCH ใบตอนเครื่องว่าง (requestIdleCallback)
//  4) เริ่มพิมพ์ท่าไม้ตาย/คัตซีนเล่นก่อนโหลดครบ → loadUltFramesNow() ยิงที่เหลือทันที; เฟรมที่ยังไม่มาใช้เฟรมล่าสุดที่โหลดแล้วแทน
// มือถือ/จอเล็ก/โหมดประหยัดดาต้า ใช้ art/ult-sm/ (688×384 ≈ 4.4MB แทน 1376×768 ≈ 12MB) — สร้างด้วย tools/ult_frames.py sm
const ULT_SMALL = IS_TOUCH || Math.min(screen.width, screen.height) <= 600 || !!(navigator.connection && navigator.connection.saveData);
const ULT_FRAMES = Array.from({ length: 114 }, (_, i) => `art/${ULT_SMALL ? 'ult-sm/' : ''}ult-${String(i + 1).padStart(2, '0')}.webp`);
const ULT_EARLY = 15, ULT_BATCH = 4;
// ถือ Image แคชไว้นอก DOM (ลด <img> ใน DOM จาก 114 เหลือ 2 ช่องสลับกันใน UC_SLOTS)
const ULT_IMGS = ULT_FRAMES.map(() => {
  const im = new Image();
  im.decoding = 'async';
  return im;
});
const UC_SLOTS = [0, 1].map(() => {
  const im = document.createElement('img');
  im.className = 'uc-img'; im.alt = ''; im.decoding = 'async';
  $('#ucFrames').appendChild(im);
  return im;
});
const ultReady = im => !!im.getAttribute('src') && im.complete && im.naturalWidth > 0;
const whenIdle = (fn, timeout) => window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 120);
const ULT_LOAD = { started: false, urgent: false, next: 0 };
function ultLoadImg(i) {
  const im = ULT_IMGS[i];
  if (im.getAttribute('src')) return Promise.resolve();
  return new Promise(res => {
    im.onload = im.onerror = () => res();
    im.fetchPriority = ULT_LOAD.urgent ? 'high' : 'low';
    im.src = ULT_FRAMES[i];
  });
}
function ultLoadBatch(n) {
  const jobs = [];
  while (n-- > 0 && ULT_LOAD.next < ULT_IMGS.length) jobs.push(ultLoadImg(ULT_LOAD.next++));
  return Promise.all(jobs);
}
function ultLoadPump() {
  if (ULT_LOAD.urgent || ULT_LOAD.next >= ULT_IMGS.length) return;
  whenIdle(() => ultLoadBatch(ULT_BATCH).then(ultLoadPump), 3000);
}
function preloadUltVideo(h) {
  const v = $('#ucVideo');
  if (!v || !h || !h.ultVideo || v.dataset.src === h.ultVideo) return;
  v.dataset.src = h.ultVideo;
  v.preload = 'auto';
  v.src = h.ultVideo;
  v.load();
}
function loadUltFrames() {   // เรียกตอนเริ่มไฟต์: เริ่มทยอยโหลด (ครั้งเดียว; ข้ามถ้าตั้งคัตซีนแบบย่อ)
  const h = currentHero();
  if (h.ultMode === 'video') { if (cfg.ultCine !== 'skip') preloadUltVideo(h); return; }
  if (ULT_LOAD.started || cfg.ultCine === 'skip') return;
  ULT_LOAD.started = true;
  const go = () => whenIdle(() => ultLoadBatch(ULT_EARLY).then(ultLoadPump), 1500);
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
function loadUltFramesNow() {   // ท่าไม้ตายใกล้เล่น: ยิงเฟรมที่เหลือทั้งหมดทันที
  const h = currentHero();
  if (h.ultMode === 'video') { preloadUltVideo(h); return; }
  ULT_LOAD.started = ULT_LOAD.urgent = true;
  ultLoadBatch(ULT_IMGS.length);
}
const ULT_SEQ = [
  { at: 0,    f: 0,   cam: 'zoom',       sfx: 'charge' },
  { at: 80, f: 1, cam: 'zoom' },   // AI in-between (63f): ออร่าสายฟ้าบานออก
  { at: 160,  f: 2,   cam: 'zoom2'                     },   // in-between: ออร่าพุ่งตอนเริ่มลุก
  { at: 207, f: 3, cam: 'zoom2' },   // AI in-between (112f)
  { at: 255, f: 4, cam: 'zoom2' },   // AI in-between (63f): เริ่มลุกชักดาบ
  { at: 330,  f: 5,   cam: 'zoom2',      sfx: 'draw'   },
  { at: 392, f: 6, cam: 'zoom2' },   // AI in-between (90f)
  { at: 455, f: 7, cam: 'zoom2' },   // AI in-between (63f): กล้องดันเข้าหน้า
  { at: 517, f: 8, cam: 'zoom2' },   // AI in-between (90f)
  { at: 558, f: 9, cam: 'zoom2' },   // AI in-between (112f)
  { at: 600,  f: 10,   cam: 'push',       focus: 1      },   // ซูมดันเข้า: เส้นสปีดพุ่งเข้าหาตา
  { at: 655, f: 11, cam: 'push', focus: 1 },   // AI in-between (112f)
  { at: 710, f: 12, cam: 'push', focus: 1 },   // AI in-between (63f): ซูมใกล้ ตาเริ่มเรือง
  { at: 800,  f: 13,   cam: 'cutin',      flash: 1, focus: 1, sfx: 'glint' },
  { at: 1060,  f: 14,   cam: 'macro',      focus: 2, sfx: 'heart' },   // มาโครซูมตา: เห็นศัตรูสะท้อนในรูม่านตา (ค้างจังหวะ)
  { at: 1520, f: 15,   cam: 'glint',      flash: 1, title: 1, sfx: 'flare' },
  { at: 1570, f: 16, cam: 'glint' },   // AI in-between (90f)
  { at: 1620, f: 17, cam: 'glint' },   // AI in-between (63f): หมุนตัวออกจากโคลสอัพ
  { at: 1655, f: 18, cam: 'glint' },   // AI in-between (112f)
  { at: 1690, f: 19, cam: 'glint' },   // AI in-between (90f)
  { at: 1740, f: 20,  cam: 'push',       focus: 1, shake: 1    },   // AI in-between: ย่อตัวหมุนลงฟาดดาบ สายฟ้าแตกรอบตัว (ซูมออกจากตา)
  { at: 1787, f: 21, cam: 'push', focus: 1 },   // AI in-between (90f)
  { at: 1821, f: 22, cam: 'push', focus: 1 },   // AI in-between (112f)
  { at: 1855, f: 23, cam: 'push', focus: 1 },   // AI in-between (63f): พุ่งต่ำ ร่างเงาแรกลอก
  { at: 1902, f: 24, cam: 'push', focus: 1 },   // AI in-between (90f)
  { at: 1950, f: 25,  cam: 'dash2',      focus: 1          },   // AI in-between: ร่างเงา Sandevistan 2 ร่างแรกเริ่มแยก
  { at: 2015, f: 26, cam: 'dash2', focus: 1 },   // AI in-between (63f): ร่างเงาสีรุ้งยืดเป็นแถว
  { at: 2057, f: 27, cam: 'dash2', focus: 1 },   // AI in-between (112f)
  { at: 2100, f: 28,   cam: 'sande',      focus: 1, sfx: 'sande'      },   // Sandevistan Ignition: แยกร่างสีรุ้งพุ่งความเร็วแสง
  { at: 2175, f: 29, cam: 'sande', focus: 1 },   // AI in-between (90f)
  { at: 2250, f: 30,  cam: 'dash2',      focus: 2                    },   // AI in-between: เร่งสปีด RGB แยกสี Sandevistan
  { at: 2340, f: 31, cam: 'dash2',      focus: 1, shake: 1    },   // AI in-between: ถีบพื้นพุ่งขึ้นฟ้า ร่างเงาสีรุ้งลอกออกเป็นเส้นแสง
  { at: 2395, f: 32, cam: 'dash2', focus: 1 },   // AI in-between (112f)
  { at: 2450, f: 33, cam: 'dash2',      focus: 1          },   // AI in-between: กลางอากาศ เริ่มแตกเป็น 3 ร่างตามเส้นแสง
  { at: 2497, f: 34, cam: 'dash2', focus: 1 },   // AI in-between (90f)
  { at: 2545, f: 35, cam: 'dash2', focus: 1 },   // AI in-between (63f): เส้นแสงแผ่ 3 ทาง
  { at: 2587, f: 36, cam: 'dash2', focus: 1 },   // AI in-between (112f)
  { at: 2630, f: 37,  cam: 'dash2',      focus: 1                    },   // in-between: แตก 3 เส้นแสงพุ่งกระจายทั่วถนน
  { at: 2750, f: 38, cam: 'surround',   flash: 1, sfx: 'dash'       },   // แยกร่าง 5 ร่างล้อมเป้ามุมสูง
  { at: 2810, f: 39, cam: 'surround' },   // AI in-between (90f)
  { at: 2870, f: 40, cam: 'surround' },   // AI in-between (63f): วงร่างโคลนหุบเข้ากลาง
  { at: 2925, f: 41, cam: 'surround' },   // AI in-between (112f)
  { at: 2980, f: 42, cam: 'push',       flash: 1, focus: 2          },   // AI in-between: 5 ดาบพุ่งบรรจบกลางวงระเบิดแสง
  { at: 3060, f: 43, cam: 'push', focus: 2 },   // AI in-between (63f): ระเบิดแสงกลายเป็นคลื่นดาบ
  { at: 3115, f: 44, cam: 'push', focus: 2 },   // AI in-between (90f)
  { at: 3170, f: 45, cam: 'dash',       beam: 1, sfx: 'blitz'       },   // in-between: พุ่งฟาดคลื่นดาบกวาดต่อเนื่อง
  { at: 3207, f: 46, cam: 'dash' },   // AI in-between (112f)
  { at: 3245, f: 47, cam: 'dash' },   // AI in-between (90f)
  { at: 3300, f: 48, cam: 'dash' },   // AI in-between (63f): บิดตัวเข้าฟันไขว้
  { at: 3380, f: 49, cam: 'blitz',      beam: 1, shake: 1, sfx: 'blitz' }, // ฟันไขว้มุมเอียงกลางอากาศ
  { at: 3430, f: 50, cam: 'blitz' },   // AI in-between (112f)
  { at: 3480, f: 51, cam: 'blitz' },   // AI in-between (63f): แสง X สว่างสุด
  { at: 3535, f: 52, cam: 'blitz' },   // AI in-between (90f)
  { at: 3590, f: 53, cam: 'slash',      flash: 1, shake: 1          },   // AI in-between: แสงฟันไขว้ X-Flare แยกสี RGB
  { at: 3670, f: 54, cam: 'slash' },   // AI in-between (63f): วิปแพนเข้าหน้า เริ่มยิ้ม
  { at: 3707, f: 55, cam: 'slash' },   // AI in-between (112f)
  { at: 3745, f: 56, cam: 'slash' },   // AI in-between (90f)
  { at: 3800, f: 57, cam: 'grin',       focus: 2, flash: 1, sfx: 'slash' }, // โคลสอัพหน้ายิ้มสะใจตวัดดาบ
  { at: 3950, f: 58, cam: 'push',       focus: 2                    },   // AI in-between: สปีดวิปซูมใกล้ตาเรืองแสง
  { at: 4030, f: 59, cam: 'push', focus: 2 },   // AI in-between (63f): สปริงตัวขึ้น เกลียวแสงเริ่มพัน
  { at: 4110, f: 60, cam: 'ascend',     shake: 1, focus: 1  },   // AI in-between: ถีบพื้นแตกหมุนตัวกระโดด วงสายฟ้าเริ่มก่อตัว
  { at: 4160, f: 61, cam: 'ascend', focus: 1 },   // AI in-between (112f)
  { at: 4210, f: 62, cam: 'ascend', focus: 1 },   // AI in-between (63f): ลอยสูงในเกลียวแสง
  { at: 4265, f: 63, cam: 'ascend', focus: 1 },   // AI in-between (90f)
  { at: 4320, f: 64, cam: 'ascend',     sfx: 'ascend'               },   // พุ่งเกลียวขึ้นฟ้าเหนือตึกนีออน
  { at: 4377, f: 65, cam: 'ascend' },   // AI in-between (112f)
  { at: 4435, f: 66, cam: 'ascend' },   // AI in-between (63f): พุ่งผ่านยอดตึกหาพระจันทร์
  { at: 4530, f: 67, cam: 'ascend',     focus: 1                    },   // in-between: ทะยานผ่านยอดตึกตรงสู่พระจันทร์
  { at: 4590, f: 68, cam: 'ascend', focus: 1 },   // AI in-between (90f)
  { at: 4650, f: 69, cam: 'ascend', focus: 1 },   // AI in-between (63f): กล้องเงยหาพระจันทร์
  { at: 4740, f: 70, cam: 'overcharge', focus: 1, sfx: 'overcharge' },   // ลอยกลางพระจันทร์ชาร์จสายฟ้าเข้าดาบ
  { at: 4830, f: 71, cam: 'overcharge', focus: 1 },   // AI in-between (90f)
  { at: 4920, f: 72, cam: 'overcharge', flash: 1, focus: 2          },   // AI in-between: แฟลร์พลาสมาปะทุที่ด้ามดาบ
  { at: 4972, f: 73, cam: 'overcharge', focus: 2 },   // AI in-between (112f)
  { at: 5025, f: 74, cam: 'overcharge', focus: 2 },   // AI in-between (63f): พลาสมายืดเป็นดาบเลเซอร์
  { at: 5110, f: 75, cam: 'burst',      flash: 1, sfx: 'claymore'   },   // in-between: พลาสมาพุ่งระเบิดขยายออกจากใบดาบ
  { at: 5172, f: 76, cam: 'burst' },   // AI in-between (90f)
  { at: 5225, f: 77, cam: 'burst' },   // AI in-between (114f): เกลียวพายุเริ่มจาง พระจันทร์เริ่มม่วง
  { at: 5275, f: 78, cam: 'burst' },   // AI in-between (114f): เกลียวพายุเหลือแค่เส้นจาง เส้นสปีดชัดขึ้น
  { at: 5325, f: 79, cam: 'burst' },   // AI in-between (112f): ฉากหลังเปลี่ยนเป็นโทริอิ
  { at: 5370, f: 80, cam: 'claymore', focus: 1 },   // AI in-between (114f): กล้องถอยออก ตัวเล็กลง เห็นโทริอิ
  { at: 5410, f: 81, cam: 'claymore',   focus: 1                    },   // ขยายเป็นดาบเลเซอร์ยักษ์สูงเท่าตึก
  { at: 5520, f: 82, cam: 'claymore', focus: 1 },   // AI in-between (90f)
  { at: 5630, f: 83, cam: 'overcharge', flash: 1, focus: 2          },   // AI in-between: ดาบยักษ์ชาร์จพลาสมาเต็มพิกัดก่อนฟาด
  { at: 5668, f: 84, cam: 'overcharge', focus: 2 },   // AI in-between (112f)
  { at: 5707, f: 85, cam: 'overcharge', focus: 2 },   // AI in-between (90f)
  { at: 5765, f: 86, cam: 'overcharge', focus: 2 },   // AI in-between (63f): เริ่มเหวี่ยงดาบยักษ์ลง
  { at: 5822, f: 87, cam: 'overcharge', focus: 2 },   // AI in-between (90f)
  { at: 5861, f: 88, cam: 'overcharge', focus: 2 },   // AI in-between (112f)
  { at: 5900, f: 89, cam: 'slash',      shake: 1, sfx: 'dash'       },   // in-between: เหวี่ยงดาบยักษ์โค้งฟาดดิ่งลงสู่ประตูโทริอิ!
  { at: 6030, f: 90, cam: 'slam',       cut: 1, vbeam: 1, shake: 2, flash: 2, sfx: 'slam' }, // Impact Frame 1 ขาว-ดำ-นีออน ฟาดผ่าเมือง
  { at: 6110, f: 91, cam: 'slam',       cut: 1, shake: 2            },   // Impact Frame 2 สลับสีเนกาทีฟ 80ms สไตล์อนิเมะ!
  { at: 6190, f: 92, cam: 'shockwave',  ring: 1, shake: 2, dmg: 1, sfx: 'boom' }, // เสาแสงระเบิด + คลื่นช็อกเวฟนีออน
  { at: 6260, f: 93, cam: 'shockwave' },   // AI in-between (90f)
  { at: 6330, f: 94, cam: 'shockwave' },   // AI in-between (63f): เสาแสงจาง ควันกระจาย
  { at: 6440, f: 95, cam: 'burst',      shake: 1                    },   // AI in-between: คลื่นช็อกเวฟขยายสูงสุด
  { at: 6480, f: 96, cam: 'burst' },   // AI in-between (112f)
  { at: 6520, f: 97, cam: 'burst' },   // AI in-between (90f)
  { at: 6580, f: 98, cam: 'burst' },   // AI in-between (63f): ทิ้งตัวลงคุกเข่า
  { at: 6670, f: 99, cam: 'zoom',       focus: 1          },   // AI in-between: เสาแสงสลายเป็นควัน ไอริณทิ้งตัวลงมา
  { at: 6725, f: 100, cam: 'zoom', focus: 1 },   // AI in-between (112f)
  { at: 6780, f: 101, cam: 'zoom', focus: 1 },   // AI in-between (63f): สายฟ้าจาง เงยหน้า
  { at: 6840, f: 102, cam: 'zoom', focus: 1 },   // AI in-between (90f)
  { at: 6900, f: 103, cam: 'land',       shake: 1, sfx: 'leap'       },   // ลงพื้นคุกเข่าข้างเดียวท่ามกลางควันนีออน
  { at: 7100, f: 104, cam: 'zoom'                                    },   // AI in-between: ลุกจากท่าคุกเข่า เหวี่ยงดาบโค้งขึ้น แมวหุ่นยนต์พุ่งเข้าจากขวา
  { at: 7165, f: 105, cam: 'zoom' },   // AI in-between (90f)
  { at: 7230, f: 106, cam: 'zoom' },   // AI in-between (63f): เริ่มลุก แมวหุ่นยนต์บินเข้า
  { at: 7300, f: 107, cam: 'zoom' },   // AI in-between (112f)
  { at: 7370, f: 108, cam: 'zoom' },   // AI in-between (65f): ครึ่งลุก เหวี่ยงดาบขึ้นบ่า กล้องเข้าใกล้
  { at: 7445, f: 109, cam: 'zoom' },   // AI in-between (90f)
  { at: 7520, f: 110, cam: 'settle'                          },   // AI in-between: ลุกยืน ดาบตกลงบ่า แมวหุ่นยนต์บินเข้ามา
  { at: 7605, f: 111, cam: 'settle' },   // AI in-between (112f)
  { at: 7690, f: 112, cam: 'settle' },   // AI in-between (65f): พาดดาบบนบ่า ยิ้ม แมวหุ่นยนต์ลอยเข้าใกล้
  { at: 7840, f: 113, cam: 'settle'                                  } // ท่าจบพาดดาบบนบ่า + น้องแมวหุ่นยนต์
];
const ULT_END_MS = 8410;
let ULT_CINE = null;
function playUltSfx(k) {
  if (k === 'charge') tone(220, 0.22, 'sawtooth', 0.08, 620);
  else if (k === 'draw') tone(520, 0.14, 'triangle', 0.08, 1280);
  else if (k === 'glint') { tone(760, 0.14, 'triangle', 0.09, 1680); }
  else if (k === 'flare') tone(1180, 0.12, 'sine', 0.08, 2200);
  else if (k === 'leap') { noise(0.14, 0.25, 1100); tone(180, 0.14, 'sine', 0.22, 80); }
  else if (k === 'dash') { noise(0.16, 0.28, 2000); tone(420, 0.14, 'sawtooth', 0.07, 1020); }
  else if (k === 'heart') { tone(62, 0.16, 'sine', 0.5, 40); setTimeout(() => tone(55, 0.2, 'sine', 0.42, 34), 170); tone(1900, 0.3, 'sine', 0.035, 2600); }
  else if (k === 'sande') { tone(1400, 0.22, 'sine', 0.12, 260); tone(920, 0.18, 'triangle', 0.09, 1980); noise(0.12, 0.2, 2600); }
  else if (k === 'blitz') { noise(0.12, 0.3, 2400); tone(880, 0.1, 'sawtooth', 0.08, 240); setTimeout(() => { noise(0.1, 0.26, 2800); tone(1120, 0.09, 'sawtooth', 0.08, 320); }, 75); }
  else if (k === 'ascend') { noise(0.22, 0.26, 1600); tone(240, 0.24, 'sawtooth', 0.09, 1320); }
  else if (k === 'overcharge') { tone(140, 0.3, 'sawtooth', 0.1, 680); tone(440, 0.28, 'sine', 0.08, 1760); }
  else if (k === 'claymore') { tone(110, 0.34, 'sawtooth', 0.16, 520); tone(660, 0.26, 'triangle', 0.11, 1980); noise(0.18, 0.24, 1400); }
  else if (k === 'slam') { noise(0.18, 0.5, 1600); tone(120, 0.2, 'sawtooth', 0.35, 28); SFX.ultHit(); }
  else if (k === 'slash') SFX.ultHit();
  else if (k === 'boom') { noise(0.38, 0.48, 820); tone(95, 0.46, 'sine', 0.46, 28); }
}
// ช็อตกล้อง: สเต็ปที่ cam เดียวกันต่อกันนับเป็นช็อตเดียว (cont = ต่อจากสเต็ปก่อน, dur = ความยาวทั้งช็อต)
const ULT_SHOTS = ULT_SEQ.map((st, i) => {
  const cont = i > 0 && ULT_SEQ[i - 1].cam === st.cam;
  let j = i + 1;
  while (j < ULT_SEQ.length && ULT_SEQ[j].cam === st.cam) j++;
  const end = j < ULT_SEQ.length ? ULT_SEQ[j].at : ULT_END_MS;
  return { cont, steps: j - i, dur: Math.max(120, end - st.at) };
});
function clearUltSlots() {
  UC_SLOTS.forEach(im => { im.className = 'uc-img'; im.removeAttribute('src'); });
}
function applyUltStep(step) {
  const st = $('#ucStage');
  st.classList.toggle('cut', !!step.cut);
  const prevIdx = ULT_CINE ? ULT_CINE.prev : -1;
  // เฟรมยังโหลดไม่มา (เน็ตช้า/กดท่าไม้ตายเร็ว) → ค้างเฟรมล่าสุดที่โหลดแล้ว แทนจอว่าง
  let f = step.f;
  while (f > 0 && !ultReady(ULT_IMGS[f])) f--;
  if (!ultReady(ULT_IMGS[f]) && prevIdx >= 0) f = prevIdx;
  if (ULT_CINE && f !== prevIdx) {
    const nextSlot = 1 - ULT_CINE.slot;
    const curEl = UC_SLOTS[nextSlot], prevEl = UC_SLOTS[ULT_CINE.slot];
    prevEl.className = prevIdx >= 0 ? 'uc-img prev' : 'uc-img';
    curEl.className = 'uc-img';
    curEl.src = ULT_FRAMES[f];
    curEl.dataset.f = String(f + 1);
    if (!step.cut && prevIdx >= 0) void curEl.offsetWidth;
    curEl.className = 'uc-img on';
    ULT_CINE.slot = nextSlot;
  }
  // กล้อง: เริ่มท่ากล้องใหม่เฉพาะตอนเปลี่ยนช็อต (cam ต่างจากสเต็ปก่อน) แล้วยืดให้ยาวเท่าทั้งช็อต
  // เดิมรีสตาร์ททุกเฟรม → ภาพดีดกลับจุดเริ่มทุก ~50-90ms ยิ่งเฟรมเยอะยิ่งกระตุก
  const shot = ULT_SHOTS[ULT_SEQ.indexOf(step)];
  if (!shot || !shot.cont) {
    const fr = $('#ucFrames');
    fr.className = 'uc-frames';
    fr.style.animationDuration = shot && shot.steps > 1 ? shot.dur + 'ms' : '';
    void fr.offsetWidth;
    if (step.cam) fr.classList.add('cam-' + step.cam);
  }
  if (step.flash) {
    const fl = $('#ucFlash'); fl.className = 'uc-flash'; void fl.offsetWidth; fl.classList.add('f' + step.flash);
  }
  if (step.beam) {
    const bm = $('#ucBeam'); bm.className = 'uc-beam'; void bm.offsetWidth; bm.classList.add('uc-go');
  }
  if (step.vbeam) {
    const vb = $('#ucVbeam'); vb.className = 'uc-vbeam'; void vb.offsetWidth; vb.classList.add('uc-go');
  }
  if (step.ring) {
    const rg = $('#ucRing'); rg.className = 'uc-ring'; void rg.offsetWidth; rg.classList.add('uc-go');
  }
  st.classList.remove('focus', 'focus2');
  if (step.focus) st.classList.add(step.focus === 2 ? 'focus2' : 'focus');
  if (step.shake) {
    st.classList.remove('shk1', 'shk2'); void st.offsetWidth; st.classList.add('shk' + step.shake);
  }
  if (step.title) $('#ucTitle').classList.add('show');
  if (step.dmg) $('#ucDmg').classList.add('show');
  if (step.sfx) playUltSfx(step.sfx);
  if (ULT_CINE) { ULT_CINE.prev = f; ULT_CINE.frame = step.f + 1; }
}
function playUltCutscene(dmg, onImpact) {
  if (cfg.ultCine === 'skip') {
    cancelUltCine();
    flash('purple'); SFX.ultHit();
    if (onImpact) onImpact();
    focusKB();
    return;
  }
  loadUltFramesNow();
  cancelUltCine();
  const h = currentHero();
  const el = $('#ultCine'), uv = $('#ucVideo'), ufr = $('#ucFrames');
  $('#ultCine .uc-tag').textContent = h.ultTag || '✦ ULTIMATE BURST ✦';
  $('#ucName').textContent = pick(h.ultNames || ULT_NAMES);
  $('#ucDmg').textContent = '💥 -' + dmg;
  $('#ucTitle').className = 'uc-title';
  $('#ucDmg').className = 'uc-dmg';
  $('#ucBeam').className = 'uc-beam';
  $('#ucVbeam').className = 'uc-vbeam';
  $('#ucRing').className = 'uc-ring';
  $('#ucFlash').className = 'uc-flash';
  $('#ucStage').className = 'uc-stage';
  clearUltSlots();
  if (S) S.ultCine = true;
  el.hidden = false;
  el.className = h.ultClass || '';
  const timers = [];
  if (h.ultMode === 'video' && uv) {
    ufr.hidden = true;
    uv.hidden = false;
    if (uv.dataset.src !== h.ultVideo) { uv.dataset.src = h.ultVideo; uv.src = h.ultVideo; }
    const uVol = Math.max(0, Math.min(1, (cfg.sfxVol != null ? cfg.sfxVol : 100) / 100));
    uv.volume = uVol;
    uv.muted = !!muted || uVol <= 0.001;
    try { uv.currentTime = 0; } catch (e) {}
    const cur = { timers, onImpact, done: false, mode: 'video', frame: 1, prev: -1, slot: 1, raf: 0, titleOn: false, dmgOn: false };
    ULT_CINE = cur;
    updatePauseBtn();
    const syncVideo = () => {
      if (!ULT_CINE || ULT_CINE !== cur || cur.done) return;
      const t = uv.currentTime || 0, dur = uv.duration || 11.4;
      cur.frame = Math.max(1, Math.min(100, Math.round((t / dur) * 100)));
      if (!cur.titleOn && t >= (h.ultTitleAt || 1.9)) {
        cur.titleOn = true;
        $('#ucTitle').classList.add('show');
      }
      if (!cur.dmgOn && t >= (h.ultImpactAt || 7.05)) {
        cur.dmgOn = true;
        const st = $('#ucStage');
        st.classList.remove('shk1', 'shk2'); void st.offsetWidth; st.classList.add('shk2');
        const fl = $('#ucFlash'); fl.className = 'uc-flash'; void fl.offsetWidth; fl.classList.add('f2');
        const rg = $('#ucRing'); rg.className = 'uc-ring'; void rg.offsetWidth; rg.classList.add('uc-go');
        $('#ucDmg').classList.add('show');
      }
      cur.raf = requestAnimationFrame(syncVideo);
    };
    uv.onended = () => { if (ULT_CINE === cur) finishUltCine(); };
    uv.onerror = () => { if (ULT_CINE === cur) finishUltCine(); };
    const p = uv.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (ULT_CINE !== cur || cur.done) return;
        uv.muted = true;
        const p2 = uv.play();
        if (p2 && typeof p2.catch === 'function') p2.catch(() => { if (ULT_CINE === cur) finishUltCine(); });
      });
    }
    cur.raf = requestAnimationFrame(syncVideo);
    timers.push(setTimeout(() => { if (ULT_CINE === cur) finishUltCine(); }, 15000));
    return;
  }
  if (ufr) ufr.hidden = false;
  if (uv) { try { uv.pause(); } catch (e) {} uv.hidden = true; uv.onended = uv.onerror = null; }
  ULT_CINE = { timers, onImpact, done: false, mode: 'frames', frame: 1, prev: -1, slot: 1 };
  updatePauseBtn();
  for (const step of ULT_SEQ) {
    if (step.at === 0) applyUltStep(step);
    else timers.push(setTimeout(() => { if (ULT_CINE && !ULT_CINE.done) applyUltStep(step); }, step.at));
  }
  timers.push(setTimeout(() => finishUltCine(), ULT_END_MS));
}
function stopUltVideo() {
  const uv = $('#ucVideo'), ufr = $('#ucFrames');
  if (uv) { try { uv.pause(); } catch (e) {} uv.onended = uv.onerror = null; uv.hidden = true; }
  if (ufr) ufr.hidden = false;
}
function finishUltCine() {
  if (!ULT_CINE || ULT_CINE.done) return;
  const cur = ULT_CINE;
  cur.done = true;
  cur.timers.forEach(clearTimeout);
  if (cur.raf) cancelAnimationFrame(cur.raf);
  stopUltVideo();
  ULT_CINE = null;
  const el = $('#ultCine');
  el.classList.add('out');
  if (S) S.ultCine = false;
  setTimeout(() => { if (!ULT_CINE) { el.hidden = true; el.className = ''; clearUltSlots(); } }, 210);
  updatePauseBtn();
  if (cur.onImpact) cur.onImpact();
  focusKB();
}
function cancelUltCine() {
  if (!ULT_CINE) return;
  ULT_CINE.timers.forEach(clearTimeout);
  if (ULT_CINE.raf) cancelAnimationFrame(ULT_CINE.raf);
  stopUltVideo();
  ULT_CINE = null;
  const el = $('#ultCine');
  el.hidden = true; el.className = '';
  clearUltSlots();
  if (S) S.ultCine = false;
}

function tryUlt() {
  if (!S.running || S.paused || S.ultMode || S.ultCine || S.ult < 100) return;
  S.ultMode = true; S.ult = 0; if (cfg.ultCine !== 'skip') loadUltFramesNow();   // เริ่มพิมพ์ท่าไม้ตาย = อีกไม่กี่วิคัตซีนเล่น
  if (R.pvp) pvSend({ t: 'ult' });   // PvP: ท่าหนักที่ค้างอยู่ยังไม่หาย (หยุดนับระหว่างร่าย)
  else { S.def = null; S.enemy.state = 'idle'; S.enemy.t = idleTime(); E.classList.remove('charging'); }
  const lang = pickLang();
  const ut = pick(WORD_HIST.fresh(ULT[lang])); WORD_HIST.mark(ut);
  S.ultWord = makeWord(ut, lang, 'ult');
  S.ultMax = (S.ultWord.len * 0.32 + 3) * DIFF[cfg.diff].ult * (S.tut ? 2 : 1); S.ultTime = S.ultMax;
  S.buf = ''; kb.value = '';
  $('#ultBox').hidden = false; flash('white'); SFX.ultStart();
  play(FIG.P, 'ult'); if (!R.pvp) play(FIG.E, 'idle');
  renderWords();
  tutEvent('ultStart');
}
function endUlt() { S.ultMode = false; S.ultWord = null; S.buf = ''; kb.value = ''; $('#ultBox').hidden = true; renderWords(); }
function ultHit() {
  const hid = heroId();
  const airinBuff = hid === 'airin' && S.cBuff;
  if (airinBuff) S.cBuff = false;
  const dmg = Math.round((30 + S.ultWord.len * 1.6) * comboMult() * R.mod.atk * (airinBuff ? 1.35 : 1));
  addCombo(); S.stats.words++;
  endUlt();
  playUltCutscene(dmg, () => {
    if (!S || !S.running) return;
    SFX.whoosh();
    play(FIG.P, 'attack'); airinUltAt = gclock; flash('white');
    S.ehpVis = S.ehp; S.ehpVisAt = gclock + HIT_DELAY / 1000;
    setTimeout(() => { S.ehpVisAt = 0; S.ehpVis = S.ehp; hurtE(); spark(E, 'huge'); fx('big', (airinBuff ? '⚡ ' : '') + 'ท่าไม้ตาย! -' + dmg, E, 0, -20); shake(3); hitstop(220); }, HIT_DELAY);
    dealDamage(dmg, 'ult', 1);
    if (S.running && !R.pvp) {
      if (hid === 'airin') {
        S.def = null; S.enemy.state = 'idle'; S.enemy.t = idleTime(); E.classList.remove('charging');
        fx('msg', '⚡ รีเซ็ตจังหวะศัตรู!', E, 0, -52);
      } else if (hid === 'phimphon') {
        S.burn = { ticks: 3, dmg: Math.max(6, Math.round(dmg * 0.1)), nextAt: gclock + 1.1, twin: null };
        S.fireInfuseUntil = gclock + 6.0;
        fx('gold', '☀️ สุริยันแผดเผา (6 วิ)', P, 0, -52);
      }
    }
    tutEvent('ult');
  });
}
function ultFail() {
  const m = S.ultWord ? match(S.buf, S.ultWord) : { n: 0 };
  const prog = (S.ultWord && S.ultWord.c.length) ? (m.n / S.ultWord.c.length) : 0;
  const refund = Math.floor(prog * 40);
  if (R.pvp) pvSend({ t: 'ultx' });
  endUlt();
  if (refund > 0) { S.ult = Math.min(100, S.ult + refund); fx('msg', `✨ คืนเกจ +${refund}%`, P, 0, -64); }
  play(FIG.P, 'idle'); fx('bad', 'ท่าไม้ตายพลาด!', P, 0, -40); SFX.err(); tutEvent('ultFail');
}

/* ================= Input ================= */
function candidates() {
  if (S.ultMode) return [S.ultWord];
  const c = S.slots.filter((w, i) => w && !(i === 2 && pvBusy()));
  if (S.def) c.unshift(S.def);
  if (R && R.pvp && S.pvClash) c.unshift(S.pvClash);
  if (R && !R.pvp && Array.isArray(S.scrollWords)) S.scrollWords.forEach(sw => sw && c.push(sw));
  return c;
}
const validFor = v => candidates().filter(w => match(v, w).ok);
function revalidate() { if (S.buf && !validFor(S.buf).length) { S.buf = ''; kb.value = ''; } renderWords(); }

function fire(w) {
  const elapsed = S.wordStartAt != null ? Math.max(0, S.activeTime - S.wordStartAt) : Infinity;
  const speedCrit = w.kind === 'atk' && !w.trap && w.len >= 2 && !S.wordMistake && elapsed <= Math.max(0.9, w.len * 0.24);
  S.buf = ''; kb.value = ''; S.forgiven = false; S.wordStartAt = null; S.wordMistake = false;
  if (w.kind === 'def') block();
  else if (w.kind === 'ult') ultHit();
  else if (w.kind === 'clash') { if (typeof pvWinClash === 'function') pvWinClash(); }
  else if (w.kind === 'scroll') useScroll(w.scrollIdx);
  else attack(S.slots.indexOf(w), speedCrit);
  E.classList.toggle('charging', !!S.def);
  renderWords();
}

let composing = false;
kb.addEventListener('compositionstart', () => composing = true);
kb.addEventListener('compositionend', () => { composing = false; onInput(); });
// มือถือ (Android Gboard): คงสถานะ composing ตลอดทั้งคำจนกว่าจะกด Space → ต้องอ่าน input ทันทีไม่ต้องรอ compositionend
kb.addEventListener('input', () => onInput());
kb.addEventListener('focus', syncKbBtn);
kb.addEventListener('blur', syncKbBtn);

function enterScr(el) {
  if (el) anim(el, 'scr-enter', 220);
}
function checkLayoutMismatch(v, prevBuf, words) {
  const added = v.startsWith(prevBuf) ? [...v.slice(prevBuf.length)] : [...v];
  const ch = added[added.length - 1];
  if (!ch || !words || !words.length) return false;
  const exp = words.map(w => expectedNext(prevBuf, w)).filter(Boolean);
  const expThai = exp.length && exp.every(isThai), expLatin = exp.length && exp.every(e => !isThai(e));
  if ((/[a-zA-Z]/.test(ch) && expThai) || (isThai(ch) && expLatin)) {
    const sw = IS_TOUCH ? 'แตะปุ่ม 🌐 บนแป้นเพื่อสลับภาษา' : '~ หรือ Alt+Shift';
    toast(expThai ? `แป้นยังเป็นภาษาอังกฤษ — สลับเป็นไทย (${sw})` : `แป้นยังเป็นภาษาไทย — สลับเป็นอังกฤษ (${sw})`);
    tone(300, 0.06, 'square', 0.05);
    return true;
  }
  return false;
}
function onInput() {
  if (isModalOpen()) { setKb(''); return; }
  if (ULT_CINE) { setKb(''); return; }
  if (PAUSED) return pauseInput();
  if (phase === 'draft') return draftInput();
  if (phase === 'pick') return pickInput();
  if (phase === 'shop') return shopInput();
  if (phase === 'meta') return metaInput();
  if (phase === 'choice') return chInput();
  if (phase === 'story') return storyInput();
  if (phase === 'pvp') return pvInput();
  if (phase === 'busy') { setKb(''); return; }
  if (phase === 'result') return resultInput();
  if (phase === 'menu') return menuInput();
  if (phase === 'shopExit') { setKb(''); return; }
  if (!S || !S.running || S.paused || S.tour || S.ultCine) { setKb(''); return; }
  let v = kb.value.replace(/[`~_]/g, '');
  const allowSpace = S.ultMode || candidates().some(w => w.text.includes(' '));
  v = allowSpace ? v.replace(/^\s+/, '').replace(/\s{2,}/g, ' ') : v.replace(/\s+/g, '');
  if (v === S.buf) { setKb(v); return; }
  // บอสสลับแป้น: แปลงเฉพาะตัวอักษรที่เพิ่งพิมพ์เพิ่มเข้ามา
  if (S.keySwap && !S.ultMode && v.startsWith(S.buf) && v.length > S.buf.length) {
    const tail = [...v.slice(S.buf.length)].map(ch => S.keySwap.map[ch] || ch).join('');
    v = S.buf + tail;
  }
  let ok = validFor(v);
  // กัน Gboard บน Android ส่งคำเก่าซ้ำหลังล้างช่อง: ถ้าเพิ่งเริ่มคำใหม่และตัวสุดท้ายตรงกับคำเป้าหมาย ให้รับตัวล่าสุดแทน
  if (!ok.length && composing && S.buf === '' && [...v].length > 1) {
    let last = [...v].at(-1);
    if (S.keySwap && !S.ultMode) last = S.keySwap.map[last] || last;
    const okLast = validFor(last);
    if (okLast.length) { v = last; ok = okLast; setKb(v); }
  }
  if (v === '' || ok.length) {
    const prevEmpty = S.buf === '';
    const added = [...v].length - [...S.buf].length;
    S.buf = v; setKb(v);
    if (v === '') { S.wordStartAt = null; S.wordMistake = false; }
    else if (prevEmpty && added > 0) { S.wordStartAt = S.activeTime; S.wordMistake = false; }
    if (S.def) {   // จับเวลาเริ่มพิมพ์คำกัน (ลบจนว่าง = เริ่มนับใหม่ได้)
      if (!v || !match(v, S.def).ok) S.defStart = null;
      else if (S.defStart == null) S.defStart = S.enemy.chargeMax - S.enemy.charge;
    }
    if (added > 0) {
      const feverStam = feverTier() >= 1 ? 0.7 : 1;
      S.stats.correct += added; S.stamina = Math.max(0, S.stamina - 1.1 * added * R.mod.stamCost * feverStam);
      const tKind = S.ultMode ? 'ult' : (S.def && match(v, S.def).ok ? 'def' : 'atk');
      SFX.tick(S.combo + [...v].length, tKind);
    }
    const done = ok.find(w => match(v, w).full);
    if (done) fire(done); else renderWords();
    return;
  }
  // ผิด: ปฏิเสธตัวที่พิมพ์ผิด
  const prevOk = validFor(S.buf);
  const added = v.startsWith(S.buf) ? [...v.slice(S.buf.length)] : [];
  setKb(S.buf);
  if (checkLayoutMismatch(v, S.buf, prevOk)) return;
  const ch = added[added.length - 1];
  if (ch) {
    const exp = prevOk.map(w => expectedNext(S.buf, w)).filter(Boolean);
    if (exp.length === 1 || (S.buf !== '' && exp.length)) S.stats.miss[exp[0]] = (S.stats.miss[exp[0]] || 0) + 1;
  }
  mistake();
  renderWords();
}

document.addEventListener('keydown', e => {
  if (isModalOpen()) {
    if (e.key === 'Escape') { e.preventDefault(); closeModals(); }
    return;
  }
  if (document.activeElement && document.activeElement !== kb && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
  if (ULT_CINE) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finishUltCine(); }
    return;
  }
  if (PAUSED) {
    if (e.key === 'Tab') { e.preventDefault(); return; }
    if (e.key === 'Escape') { e.preventDefault(); setPause(false); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); pauseSel(PAUSE_SEL + (e.key === 'ArrowUp' ? -1 : 1)); SFX.tick(); return; }
    if (e.key === 'Enter') { e.preventDefault(); pauseGo(); return; }
    return;
  }
  if (e.key === 'Tab') { e.preventDefault(); tryUlt(); return; }
  if (phase === 'story') {
    const curL = ST && ST.lines[ST.i];
    if (e.key === 'Escape') { e.preventDefault(); storySkip(); }
    else if (e.key === 'Enter' || (e.key === ' ' && curL && curL.t !== undefined)) { e.preventDefault(); storyAdvance(); }
    return;
  }
  if (phase === 'pvp') {
    if (e.key === 'Escape') { e.preventDefault(); pvBack(true); }
    else if (e.key === 'Backspace' && !kb.value) pvBack();
    return;
  }
  if (phase === 'menu' && HELP && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); showHelp(false); return; }
  if (phase === 'menu' && !HELP && !MENU_BUF && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    const keys = Object.keys(HEROES);
    const idx = keys.indexOf(cfg.hero);
    cfg.hero = keys[(idx + (e.key === 'ArrowRight' ? 1 : -1) + keys.length) % keys.length];
    saveCfg(); syncCfgUI();
    if (R) R.hero = cfg.hero;
    SFX.uiOk(); toast(currentHero().speaker);
    return;
  }
  if (phase === 'menu' && !HELP && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); menuSel(MSEL + (e.key === 'ArrowUp' ? -1 : 1)); SFX.tick(); return; }
  if (e.key === 'Escape') {
    if (canPause()) { e.preventDefault(); setPause(true); return; }
    if (phase === 'choice' && CH && CH.lobbyMenu) { e.preventDefault(); toMenu(); return; }
    if (phase === 'meta' && MT) { e.preventDefault(); metaDo(MT.exit); return; }
    if (phase === 'result') { e.preventDefault(); toMenu(); return; }
    return;
  }
  if (e.key === 'Enter') {
    if (phase === 'menu') { e.preventDefault(); menuGo(); return; }
    if (phase === 'result') { e.preventDefault(); again(); return; }
  }
});
document.addEventListener('mousedown', e => { if (!IS_TOUCH && !e.target.closest('button,input,textarea,select,label')) setTimeout(() => focusKB(), 0); });
// มือถือ: ปุ่มเปิด/ปิดแป้นพิมพ์ + แตะแผงคำสั่งเพื่อเปิดแป้นพิมพ์ทันทีในจังหวะแตะ (iOS ต้อง focus แบบ synchronous)
const kbBtn = $('#kbBtn');
if (kbBtn) {
  kbBtn.addEventListener('pointerdown', e => e.preventDefault());
  kbBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (document.activeElement === kb) kb.blur();
    else focusKB(true);
    syncKbBtn();
  });
}
$('#console').addEventListener('click', e => {
  if (e.target.closest('#kbBtn')) return;
  if ((phase === 'fight' && S && S.running && !PAUSED) || (phase === 'busy' && R && R.pvp && S && S.pvLive)) focusKB(true);
});
// มือถือ: iOS ไม่ย่อหน้าเว็บตอนคีย์บอร์ดเด้ง และอาจเลื่อนจอหนี → ล็อกความสูงตาม visualViewport + รีเซ็ต scroll
if (window.visualViewport) {
  let baseVH = visualViewport.height, lastW = visualViewport.width;
  const fitVV = () => {
    const vv = visualViewport;
    if (Math.abs(vv.width - lastW) > 40) { lastW = vv.width; baseVH = vv.height; }
    else if (vv.height > baseVH) baseVH = vv.height;
    document.documentElement.style.height = vv.height + 'px';
    document.body.style.height = vv.height + 'px';
    document.body.classList.toggle('kbd-open', IS_TOUCH && (baseVH - vv.height > 110));
    window.scrollTo(0, 0);
  };
  visualViewport.addEventListener('resize', fitVV);
  visualViewport.addEventListener('scroll', () => window.scrollTo(0, 0));
  window.addEventListener('orientationchange', () => setTimeout(fitVV, 200));
  fitVV();
}
// มือถือ (iOS): คีย์บอร์ดจะเด้งขึ้นก็ต่อเมื่อ focus ในจังหวะที่ผู้เล่นแตะจริง (เฉพาะตอนสู้หรือพิมพ์เนื้อเรื่อง ไม่เด้งกวนหน้าเมนู/ร้าน/แผนที่)
document.addEventListener('click', e => {
  if (e.target.closest('button,input,textarea,select,label,a')) return;
  focusKB();
});
window.addEventListener('blur', () => { if (phase === 'fight' && S && S.running && !PAUSED && !ULT_CINE && !S.tour && !R.pvp) setPause(true); });
if (IS_TOUCH) {
  const th = $('.ts-hint'); if (th) th.textContent = 'แตะเมนูเพื่อเลือก · หรือพิมพ์คำสีม่วง';
  const us = $('.uc-skip'); if (us) us.textContent = 'แตะเพื่อข้าม';
  const ph = $('#pvHint'); if (ph) ph.textContent = 'แตะการ์ดเพื่อเลือก · หรือพิมพ์คำในกรอบ';
}

/* ================= Pause + Save/Continue + Restart + Lobby ================= */
const SAVE_KEY = 'typegame.save.v1';
let PAUSED = false, PAUSE_SEL = 0, PAUSE_BUF = '', PAUSE_ARMED = 0;
const PAUSE_ITEMS = [
  { id: 'resume',  w: { th: 'ต่อ',    en: 'resume' }, fn: () => setPause(false) },
  { id: 'restart', w: { th: 'ใหม่',   en: 'again'  }, fn: () => restartGame() },
  { id: 'lobby',   w: { th: 'ล็อบบี้', en: 'lobby'  }, fn: () => goLobby() }
];
function canPause() {
  if (!R || R.pvp || ULT_CINE || (S && S.tour)) return false;
  if (phase === 'fight') return !!(S && S.running);
  if (phase === 'pick' || phase === 'shop') return true;
  if (phase === 'choice') return !(CH && CH.lobbyMenu);
  return false;
}
function updatePauseBtn() {
  const b = $('#pauseBtn');
  if (b) b.hidden = !canPause();
}
function pauseStatusText() {
  if (!R) return 'กด Esc เพื่อเล่นต่อ';
  if (R.practice) return '🎓 โหมดฝึกซ้อม';
  if (R.bossMode) return `👑 ท้าดวลบอส · ${FOE.icon} ${FOE.name}`;
  const hp = Math.ceil(phase === 'fight' && S ? S.php : R.php);
  if (R.endless) return `♾ Endless ด่าน ${R.wave} · HP ${hp}/${R.pmax} · 🪙 ${R.coins}`;
  return `🗺 ชั้น ${(R.at ? R.at.layer : 0) + 1} / ${MAP_LAYERS} · HP ${hp}/${R.pmax} · 🪙 ${R.coins}`;
}
function pauseWords() {
  const L = metaLang();
  return PAUSE_ITEMS.map(it => ({
    it,
    ws: Object.entries(it.w).map(([l, t]) => makeWord(t, l, 'open')),
    disp: makeWord(it.w[L], L, 'open')
  }));
}
function renderPause() {
  const items = pauseWords();
  items.forEach((p, i) => {
    const el = $(`#pauseBtns .pbtn[data-p=${p.it.id}]`);
    if (!el) return;
    const ok = p.ws.some(w => match(PAUSE_BUF, w).ok);
    const h = wordHTML(p.disp, match(PAUSE_BUF, p.disp).ok ? PAUSE_BUF : '');
    el.querySelector('.w').innerHTML = PAUSE_BUF ? h : h.replace('class="next"', 'class="rest"');
    el.classList.toggle('sel', !PAUSE_BUF && i === PAUSE_SEL);
    el.classList.toggle('lock', PAUSE_BUF !== '' && ok);
    el.classList.toggle('off', PAUSE_BUF !== '' && !ok);
  });
}
function pauseSel(i) {
  PAUSE_SEL = (i + PAUSE_ITEMS.length) % PAUSE_ITEMS.length;
  PAUSE_BUF = ''; kb.value = '';
  renderPause();
}
function pauseGo() {
  SFX.tick();
  PAUSE_ITEMS[PAUSE_SEL].fn();
}
function pauseInput() {
  const v = kb.value.replace(/[`~_\s]/g, ''), items = pauseWords();
  const done = v && items.find(p => p.ws.some(w => match(v, w).full));
  if (done) { kb.value = ''; PAUSE_BUF = ''; return done.it.fn(); }
  if (items.some(p => p.ws.some(w => match(v, w).ok))) {
    if ([...v].length > [...PAUSE_BUF].length) SFX.tick([...v].length);
    PAUSE_BUF = v; kb.value = v;
  } else {
    const prevWs = items.flatMap(p => p.ws).filter(w => match(PAUSE_BUF, w).ok);
    kb.value = ''; PAUSE_BUF = '';
    if (v && !checkLayoutMismatch(v, '', prevWs)) { SFX.err(); anim($('#pauseBtns'), 'err', 230); }
  }
  renderPause();
}
function setPause(p) {
  const was = PAUSED;
  PAUSED = !!p;
  PAUSE_ARMED = 0;
  if (S) S.paused = PAUSED;
  PAUSE_BUF = ''; kb.value = '';
  $('#pauseScr').hidden = !PAUSED;
  if (PAUSED) {
    PAUSE_SEL = 0;
    $('#pauseSub').textContent = pauseStatusText();
    renderPause();
    enterScr($('#pauseScr'));
    blurKB(); focusKB();
  } else {
    if (was && phase === 'fight' && S && S.running) {
      S.graceResume = 0.5;
      setKb(S.buf || '');
    }
    focusKB(phase === 'fight');
  }
}
function cleanupActiveState() {
  cancelUltCine();
  PAUSED = false; PAUSE_BUF = ''; PAUSE_ARMED = 0;
  if (S) {
    if (S.tour) endTour();
    if (S.tut) tutStop();
    S.running = false; S.paused = false; S.def = null; S.ultMode = false; S.burn = null; S.chillUntil = 0; S.fireInfuseUntil = 0; S.enemyFreezeUntil = 0; S.pvClash = null;
  }
  ST = null; SHOP = null; PK = null; CH = null; DRAFT = null;
  E.classList.remove('charging');
  $('#game').classList.remove('combat-active');
  arena.classList.remove('low-hp', 'fever1', 'fever2', 'fight-intro');
  if ($('#combo')) $('#combo').classList.remove('f1', 'f2');
  ['#pauseScr', '#pickScr', '#chScr', '#shopScr', '#resultScr', '#metaScr', '#pvpScr', '#draftBox', '#defBox', '#ultBox', '#mechBar', '#twinsHud', '#pvOppUlt', '#pvIncoming', '#pvClash', '#scrollBar'].forEach(q => { const el = $(q); if (el) el.hidden = true; });
  if ($('#pvClash')) $('#pvClash').classList.remove('show');
  clearStageFx();
  hideCineUI();
  updatePauseBtn();
}
function saveRunSnapshot(stageOverride) {
  if (!R || R.practice || R.bossMode || R.pvp) return;
  if (!R.endless && (!R.map || !R.at)) return;
  const stage = stageOverride || (phase === 'fight' ? 'fight' : phase === 'pick' ? 'pick' : phase === 'shop' ? 'shop'
    : phase === 'draft' ? 'draft'
    : phase === 'story' ? (ST && ST.kind === 'mid' ? 'midStory' : ST && ST.kind === 'finalIntro' ? 'finalIntro' : 'bossStory')
    : CH && CH.map ? 'map' : (R.at && R.at.t === 'rest' ? 'rest' : R.at && R.at.t === 'event' ? 'event' : 'map'));
  const snap = {
    v: 1, kind: R.endless ? 'endless' : 'story', stage,
    mode: cfg.mode, diff: cfg.diff, hero: R.hero || cfg.hero,
    R: {
      php: Math.ceil(phase === 'fight' && S ? S.php : R.php),
      pmax: R.pmax, coins: R.coins, earned: R.earned,
      shields: phase === 'fight' && S ? S.shields : R.shields,
      revive: R.revive, revived: !!R.revived, cleared: R.cleared, time: R.time,
      maxCombo: R.maxCombo, ups: R.ups, bought: R.bought, taken: R.taken,
      mod: R.mod, stats: R.stats, storyBonus: R.storyBonus || null,
      endless: !!R.endless, wave: R.wave || 0, shopped: R.shopped || 0, draftedWave: R.draftedWave || 0, bossOrder: R.bossOrder || null,
      endlessMod: R.endlessMod || null, mutators: R.mutators || [], scrolls: R.scrolls || [], midStorySeen: !!R.midStorySeen, finalBoss: !!R.finalBoss,
      map: R.map ? R.map.map(row => row.map(n => ({ layer: n.layer, col: n.col, t: n.t, foe: n.foe || null, y: n.y, next: n.next }))) : null,
      atIdx: R.map && R.at ? [R.at.layer, R.at.col] : null,
      trailIdx: R.map ? R.trail.filter(n => n.col != null).map(n => [n.layer, n.col]) : null,
      at: R.endless ? R.at : null,
      trail: R.endless ? R.trail : null
    },
    fight: stage === 'fight' && S ? {
      foe: { id: FOE.id, name: FOE.name, hp: FOE.hp, dmg: FOE.dmg, idle: FOE.idle, charge: FOE.charge, elite: !!FOE.elite, affix: FOE.affix ? FOE.affix.id : null },
      php: Math.ceil(S.php), ehp: Math.ceil(S.ehp), emax: S.emax, elem: S.elem || null,
      ult: Math.round(S.ult), shields: S.shields, enraged: !!S.enraged,
      twins: S.twins ? S.twins.map(t => ({ ...t })) : null,
      activeTime: S.activeTime || 0,
      stats: { correct: S.stats.correct, errors: S.stats.errors, words: S.stats.words, blocks: S.stats.blocks, counters: S.stats.counters, miss: { ...S.stats.miss } }
    } : null,
    pick: stage === 'pick' && PK ? {
      training: !!PK.training, elite: !!PK.elite,
      cards: PK.cards.map(c => ({ id: c.up.id, ch: c.up.ch || null }))
    } : null,
    shop: stage === 'shop' && SHOP ? {
      rollCost: SHOP.rollCost,
      items: SHOP.items.map(it => ({ id: it.up.id, ch: it.up.ch || null, price: it.price, sold: !!it.sold }))
    } : null,
    eventIdx: stage === 'event' && CH && CH.eventIdx != null ? CH.eventIdx : null
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snap)); } catch (e) {}
}
function loadRunSnapshot() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY));
    return d && d.v === 1 && d.R ? d : null;
  } catch (e) { return null; }
}
function clearSavedRun() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}
function updateContinueBtn() {
  const snap = loadRunSnapshot(), btn = $('#continueBtn'), scr = $('#startScr');
  if (!btn) return;
  if (snap) {
    btn.hidden = false;
    scr.classList.add('hasSave');
    $('#contTag').textContent = snap.kind === 'endless'
      ? `♾ ด่าน ${snap.R.wave || 1} · HP ${snap.R.php}`
      : `ชั้น ${((snap.R.atIdx && snap.R.atIdx[0]) || 0) + 1}/${MAP_LAYERS} · HP ${snap.R.php}`;
  } else {
    btn.hidden = true;
    scr.classList.remove('hasSave');
  }
}
function continueRun() {
  const snap = loadRunSnapshot();
  if (!snap) return startGame();
  if (HELP) showHelp(false);
  cleanupActiveState();
  cfg.mode = snap.mode || cfg.mode;
  cfg.diff = DIFF[snap.diff] ? snap.diff : cfg.diff;
  if (HEROES[snap.hero]) cfg.hero = snap.hero;
  syncCfgUI();
  const sr = snap.R;
  R = newRun();
  if (HEROES[snap.hero]) R.hero = snap.hero;
  applyHeroUI();
  Object.assign(R, {
    php: sr.php, pmax: sr.pmax, coins: sr.coins, earned: sr.earned, shields: sr.shields,
    revive: sr.revive, revived: !!sr.revived, cleared: sr.cleared, time: sr.time,
    maxCombo: sr.maxCombo, ups: sr.ups || [], bought: sr.bought || [], taken: sr.taken || {},
    mod: Object.assign(R.mod, sr.mod || {}), stats: Object.assign(R.stats, sr.stats || {}),
    storyBonus: sr.storyBonus || null,
    endlessMod: sr.endlessMod || null, mutators: Array.isArray(sr.mutators) ? sr.mutators : [], scrolls: Array.isArray(sr.scrolls) ? sr.scrolls : [], midStorySeen: !!sr.midStorySeen, finalBoss: !!sr.finalBoss
  });
  if (snap.kind === 'endless') {
    R.endless = true; R.wave = sr.wave || 1; R.shopped = sr.shopped || 0; R.draftedWave = sr.draftedWave || 0; R.bossOrder = sr.bossOrder || null;
    R.at = sr.at; R.trail = sr.trail || [];
  } else {
    R.map = sr.map;
    R.at = sr.atIdx && R.map[sr.atIdx[0]] && R.map[sr.atIdx[0]][sr.atIdx[1]] ? R.map[sr.atIdx[0]][sr.atIdx[1]] : R.map[0][0];
    R.trail = (sr.trailIdx || [[0, 0]]).filter(([l, c]) => R.map[l] && R.map[l][c]).map(([l, c]) => R.map[l][c]);
  }
  $('#startScr').hidden = true; $('#resultScr').hidden = true;
  if (snap.stage === 'fight' && snap.fight) {
    const base = findEnemy(snap.fight.foe.id) || ENEMIES[0];
    const savedFoe = snap.fight.foe;
    const affix = savedFoe.affix ? (typeof savedFoe.affix === 'string' ? ELITE_AFFIXES[savedFoe.affix] || null : savedFoe.affix) : null;
    FOE = { ...base, ...savedFoe, affix };
    startFight(snap.fight);
    toast('▶ กลับมาเล่นต่อ!');
  } else if (snap.stage === 'pick') showPick(!!(snap.pick && snap.pick.training), snap.pick || { restored: true });
  else if (snap.stage === 'shop') showShop(snap.shop || null);
  else if (snap.stage === 'draft') showEndlessDraft();
  else if (snap.stage === 'rest') showRest();
  else if (snap.stage === 'event') showEvent(snap.eventIdx);
  else if (snap.stage === 'midStory') showMidCutscene(R.at);
  else if (snap.stage === 'finalIntro') showFinalBossStory(false);
  else if (snap.stage === 'bossStory') showStory(R.at);
  else showMap();
}
function restartGame(force) {
  const pastFloor1 = R && !R.practice && !R.bossMode && !R.pvp && ((R.at && R.at.layer > 0) || (R.endless && R.wave > 1));
  if (!force && PAUSED && pastFloor1 && (!PAUSE_ARMED || performance.now() - PAUSE_ARMED > 4000)) {
    PAUSE_ARMED = performance.now();
    SFX.warn();
    $('#pauseSub').textContent = '⚠ กด/พิมพ์ "เริ่มใหม่" อีกครั้งภายใน 4 วิ เพื่อยืนยัน (จะล้างเซฟชั้นนี้)';
    anim($('#restartBtn'), 'err', 230);
    setTimeout(() => { if (PAUSED && PAUSE_ARMED && performance.now() - PAUSE_ARMED >= 3900) { PAUSE_ARMED = 0; $('#pauseSub').textContent = pauseStatusText(); } }, 4050);
    return;
  }
  PAUSE_ARMED = 0;
  const mode = R ? { practice: R.practice, adaptive: R.adaptive, bossMode: R.bossMode, bossId: R.bossId, endless: R.endless } : {};
  cleanupActiveState();
  clearSavedRun();
  if (mode.adaptive) return startAdaptiveTraining();
  if (mode.practice) return startPractice();
  if (mode.bossMode) return startBossChallenge(mode.bossId);
  if (mode.endless) return startEndless();
  return startRun(true);
}
function goLobby() {
  const hadSaveable = R && !R.practice && !R.bossMode && !R.pvp && (R.endless || (R.map && R.at));
  if (hadSaveable) saveRunSnapshot();
  cleanupActiveState();
  toMenu();
  if (hadSaveable) toast('💾 บันทึกความคืบหน้าแล้ว — กด "เล่นต่อ" ได้จาก Lobby');
}
$('#resumeBtn').onclick = () => setPause(false);
$('#restartBtn').onclick = () => restartGame();
$('#lobbyBtn').onclick = () => goLobby();
$('#pauseBtn').onclick = () => { if (PAUSED) setPause(false); else if (canPause()) setPause(true); };
$('#pauseScr').onclick = e => { if (e.target.id === 'pauseScr') setPause(false); };
document.querySelectorAll('#pauseBtns .pbtn').forEach((el, i) => el.addEventListener('mouseenter', () => pauseSel(i)));

/* ================= Rendering ================= */
function wordHTML(w, buf = S.buf) {
  const m = match(buf, w);
  const n = m.ok ? m.n : 0;
  const swapMap = (phase === 'fight' && S && S.running && S.keySwap && !S.ultMode) ? S.keySwap.map : null;
  const weakSet = (phase === 'fight' && R && R.adaptive && S && S.adaptive) ? S.adaptive.keySet : null;
  let items = w.raw.map((c, i) => ({ c, i }));
  if (w.mirror) items = mirrorItems(items);
  return items.map(({ c, i }) => {
    const txt = (c.b === ' ' ? ' ' : c.b) + c.m.join('');
    let cls = 'rest';
    if (i < n - 1 || (i === n - 1 && !m.partial)) cls = 'done';
    else if (i === n - 1 && m.partial) cls = 'part';
    else if (i === n && m.ok) cls = 'next';
    if (swapMap && swapMap[c.b] && cls !== 'done') cls += ' swapped';
    if (weakSet && cls !== 'done' && (weakSet.has(c.b) || weakSet.has(c.b.toLowerCase()) || c.m.some(mk => weakSet.has(mk)))) cls += ' weak-ch';
    return `<span class="${cls}">${esc(txt)}</span>`;
  }).join('');
}
// บอสกระจก: กลับด้านทีละ "พยางค์" ไม่ใช่ทีละตัว — ภาษาไทยถ้ากลับทีละตัว สระหน้า (เ แ โ ใ ไ) กับ ะ า ำ ๆ จะหลุดจากพยางค์จนอ่านไม่ออก
// (ภูเขาไฟระเบิด → ดเบิระไฟเขาภู แทน ดบิเะรฟไาขเภู) · อังกฤษไม่มีตัวเหล่านี้จึงกลับทีละตัวเหมือนเดิม
const TH_LEAD = 'เแโใไ', TH_TRAIL = 'ะาำๆ';
function mirrorItems(items) {
  const groups = []; let joinNext = false;
  for (const it of items) {
    const b = it.c.b;
    if (joinNext || (TH_TRAIL.includes(b) && groups.length)) groups[groups.length - 1].push(it);
    else groups.push([it]);
    joinNext = TH_LEAD.includes(b);
  }
  return groups.reverse().flat();
}
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TIER_LBL = ['⚡ เร็ว', '⚔ กลาง', '🔥 แรง'];
function renderWords() {
  S.slots.forEach((w, i) => {
    const el = $('#s' + i);
    if (!w) return;
    el.querySelector('.w').innerHTML = wordHTML(w);
    const elBadge = el.querySelector('.elem');
    const effElem = (!w.trap && S && S.fireInfuseUntil && gclock < S.fireInfuseUntil) ? 'fire' : w.elem;
    const em = (R && (R.practice || R.pvp)) || w.trap ? 1 : elemMult(effElem, targetElem(w));
    const tags = [];
    if (cfg.mode === 'bi') tags.push(w.lang === 'th' ? 'TH' : 'EN');
    if (S.twins && w.twin != null && S.twins[w.twin]) tags.push(S.twins[w.twin].icon + ' ' + S.twins[w.twin].name);
    if (!w.trap && letterMult(w) > 1) tags.push('🔠×' + letterMult(w).toFixed(1).replace(/\.0$/, ''));
    el.querySelector('.tag').textContent = tags.join(' ');
    el.querySelector('.tier').textContent = w.trap ? '☠️ คำหลอก! อย่าพิมพ์' : w.decree ? '👑 ประกาศิตต่อเนื่อง' : (w.mirror ? '🪞 ◀ กลับด้าน · ' : '') + TIER_LBL[i];
    if (elBadge) {
      elBadge.innerHTML = w.trap ? '<i>☠️</i><small>หลอก</small>' : (effElem && ELEMENTS[effElem] ? `<i>${ELEMENTS[effElem].icon}</i><small>${ELEMENTS[effElem].name}</small>` : '');
      elBadge.style.color = w.trap ? '#fca5a5' : (effElem && ELEMENTS[effElem] ? ELEMENTS[effElem].col : '');
    }
    const dmgEl = el.querySelector('.dmg');
    if (w.trap) {
      dmgEl.textContent = '⚠ พิมพ์แล้วโดนดาเมจเอง!';
      dmgEl.className = 'dmg';
    } else if (i === 2 && pvBusy()) {
      dmgEl.textContent = '⏳ รอท่าหนักลูกก่อน';
      dmgEl.className = 'dmg';
    } else {
      const dmg = atkDmg(w, i);
      const cm = hasMod('parry') ? 3 : (1 + (COUNTER_NEXT - 1) * R.mod.counterMult);
      dmgEl.textContent = '⚔ ' + dmg + (w.decree ? ' · 💥 ทลายผนึก ×1.65' : '') + (S.cBuff ? ` · ⚡สวน ×${cm}` : '') + (em > 1 ? ` · แพ้ทาง ×${em}` : em < 1 ? ' · ต้าน ×0.75' : '');
      dmgEl.className = 'dmg' + (em > 1 || S.cBuff || w.decree ? ' super' : em < 1 ? ' resist' : '');
    }
    const m = match(S.buf, w);
    el.classList.toggle('trap', !!w.trap);
    el.classList.toggle('decree', !!w.decree);
    el.classList.toggle('mirror', !!w.mirror);
    el.classList.toggle('stealth', !!w.stealth);
    el.classList.toggle('el-fire', !w.trap && effElem === 'fire');
    el.classList.toggle('el-water', !w.trap && effElem === 'water');
    el.classList.toggle('el-wind', !w.trap && effElem === 'wind');
    el.classList.toggle('super', !w.trap && (em > 1 || !!w.decree));
    el.classList.toggle('off', !!(S.ultMode || (S.buf !== '' && !m.ok) || (i === 2 && pvBusy())));
    el.classList.toggle('lock', !S.ultMode && S.buf !== '' && m.ok);
  });
  $('#words').classList.toggle('cbuff', !!S.cBuff);
  $('#defBox').hidden = !S.def;
  arena.classList.toggle('hasDef', !!S.def);
  if (S.def) $('#defWord').innerHTML = wordHTML(S.def);
  if (S.ultMode) $('#ultWord').innerHTML = wordHTML(S.ultWord);
  if (R && R.pvp && S.pvClash && $('#pvClash')) {
    const cw = $('#pvClash .w');
    if (cw) cw.innerHTML = wordHTML(S.pvClash);
  }
  renderScrolls();
  $('#buf').innerHTML = S.buf ? 'กำลังพิมพ์<b>' + esc(S.buf) + '</b>' : '';
}

$('#ultBtn').onclick = () => { if (S && S.running && S.ult >= 100 && !S.ultMode) { tryUlt(); focusKB(true); } };

// รูปหน้าศัตรูมุมขวาบน: art/portraits/<sprite>.png (เจนจาก AI Studio แล้ว snap ตารางพิกเซลจริง 149×149)
const PORTRAITS = new Set(['bandit', 'oni', 'ghost', 'queen', 'mirror', 'phantom', 'jester', 'twins', 'overlord', 'airin', 'phimphon']);
let portKey = null, lastPhp = null;
function setPortrait() {
  const pi = $('#ePort i'), key = (FOE && (FOE.sprite || FOE.id)) || '';
  if (key !== portKey) {
    portKey = key; const has = PORTRAITS.has(key);
    pi.style.backgroundImage = has ? `url(art/portraits/${key}.png)` : '';
    pi.classList.toggle('pimg', has);
    pi.textContent = has ? '' : (FOE && FOE.icon) || '👹';
  }
  if (lastPhp != null && S.php < lastPhp) { const pp = $('#pPort'); pp.classList.remove('hit'); void pp.offsetWidth; pp.classList.add('hit'); }
  lastPhp = S.php;
}
function renderHUD() {
  const dispEhp = (S.ehpVisAt && gclock < S.ehpVisAt) ? S.ehpVis : S.ehp;
  const pw = S.php / S.pmax * 100, ew = dispEhp / S.emax * 100;
  const pwS = pw.toFixed(2) + '%', ewS = ew.toFixed(2) + '%';
  setW($('#phpBar'), pwS); setW($('#phpLag'), pwS);
  setW($('#ehpBar'), ewS); setW($('#ehpLag'), ewS);
  const isLow = !!(S.running && pw <= 30);
  $('#hud .hpbox.p').classList.toggle('low', isLow);
  arena.classList.toggle('low-hp', isLow);
  const f1 = !!(S.running && S.combo >= 10 && S.combo < 20);
  const f2 = !!(S.running && S.combo >= 20);
  arena.classList.toggle('fever1', f1);
  arena.classList.toggle('fever2', f2);
  const cEl = $('#combo');
  if (cEl) { cEl.classList.toggle('f1', f1); cEl.classList.toggle('f2', f2); }
  $('#game').classList.toggle('combat-active', !!(phase === 'fight' && S.running && !S.tut && !(R && R.adaptive)));
  setPortrait();
  // v5: เพชรบอกความคืบหน้าชั้น + ความแม่น/WPM สด (ซ่อนไว้ใน v3/v4 ด้วย CSS)
  const pipKey = R && R.at && !R.endless && !R.pvp && !R.practice ? R.at.layer : -1;
  const fp = $('#floorPips');
  if (fp.dataset.k !== String(pipKey)) {
    fp.dataset.k = pipKey;
    fp.innerHTML = pipKey < 0 ? '' : Array.from({ length: MAP_LAYERS }, (_, i) => `<i class="${i < pipKey ? 'done' : i === pipKey ? 'on' : ''}"></i>`).join('');
  }
  const st = S.stats, mins = Math.max(1 / 60, (S.activeTime || 0) / 60);
  const lsTxt = `ACCURACY <b>${st.correct + st.errors ? Math.round(st.correct / (st.correct + st.errors) * 100) : 100}%</b><i>|</i>WPM <b>${S.running ? Math.round(st.correct / 5 / mins) : 0}</b>`;
  setHtml($('#liveStats'), lsTxt);
  setText($('#phpNum'), Math.ceil(S.php) + ' / ' + S.pmax);
  setText($('#ehpNum'), Math.ceil(dispEhp) + ' / ' + S.emax);
  setW($('#stBar'), S.stamina.toFixed(1) + '%');
  $('#stamBox').classList.toggle('tired', S.tired);
  setText($('#tired'), S.tired ? 'เหนื่อย! ดาเมจ ×0.5' : '');
  setW($('#ultBar'), S.ult.toFixed(1) + '%');
  setText($('#ultPct'), S.ult >= 100 ? 'พร้อม!' : Math.floor(S.ult) + '%');
  setText($('#pTag'), (S.shields ? '🛡️×' + S.shields : '') + (R.revive ? ' 🪽' : ''));
  $('#ultBtn').classList.toggle('ready', S.ult >= 100 && !S.ultMode);
  setHtml($('#combo'), S.combo >= 2 ? `COMBO ${S.combo}<small>ดาเมจ ×${comboMult().toFixed(1)}</small>` : '');
  // แสดงธาตุ + จุดอ่อนศัตรู (ปิดในฝึกซ้อมและ PvP)
  if (!R.pvp && !R.practice && S.running) {
    const baseTag = FOE.finalBoss ? 'FINAL' : FOE.boss ? 'BOSS' : FOE.elite ? 'ELITE' : 'Lv.' + ((R.at && R.at.layer || 0) + 1);
    const elInfo = S.twins ? '🔴 แพ้ 💧 · 🔵 แพ้ 🌪️' : (S.elem && ELEMENTS[S.elem] ? `${ELEMENTS[S.elem].icon} แพ้ ${ELEMENTS[ELEMENTS[S.elem].weak].icon}` : '');
    setText($('#eTag'), elInfo ? `${baseTag} · ${elInfo}` : baseTag);
  }
  // แถบเลือดแฝด 2 ตัว
  const th = $('#twinsHud');
  if (S.twins && S.running) {
    th.hidden = false;
    setHtml(th, S.twins.map((t, i) =>
      `<div class="tbar2${t.hp <= 0 ? ' dead' : ''}"><div class="tn"><span>${t.icon} ${t.name} (แพ้ ${ELEMENTS[ELEMENTS[t.elem].weak].icon})</span><span>${Math.ceil(t.hp)}/${t.max}</span></div>` +
      `<div class="bar"><i style="width:${(t.hp / t.max * 100).toFixed(1)}%;background:${i === 0 ? '#ef4444' : '#38bdf8'}"></i></div></div>`
    ).join(''));
  } else th.hidden = true;
  // แถบสถานะ: Adaptive Training / บอสพิเศษ & บอสสุดท้าย / กฎพิเศษ Endless / Key Hint ภูตตัวเลข
  const mb = $('#mechBar');
  const emod = activeEndlessMod();
  const affix = FOE && FOE.affix;
  const mutList = (!R.endless && !R.pvp && !R.practice && Array.isArray(R.mutators) && R.mutators.length) ? R.mutators : null;
  const numHint = !FOE.bossMech && !(R && R.adaptive) ? getThaiNumHint() : '';
  const hasMech = !!(S.running && ((R && R.adaptive && S.adaptive) || FOE.bossMech || affix || emod || mutList || numHint));
  arena.classList.toggle('hasMech', hasMech);
  if (hasMech) {
    mb.hidden = false;
    const mc = (R && R.adaptive && S.adaptive) ? 'adaptive'
      : FOE.bossMech ? (FOE.bossMech + (S.enraged ? ' rage' : ''))
      : affix ? 'endless'
      : numHint ? 'numhint'
      : 'endless';
    if (mb.className !== mc) mb.className = mc;
    // HUD v5: [ป้ายชื่อกลไก][ไอคอน][คำอธิบาย][ตัวนับ] — textContent ยังมีข้อความไทยเดิม (เทสต์เช็ก 'กระจก')
    const mset = (tag, ic, tx, ct) => {
      setHtml(mb, `<b class="tg">${tag}</b><span class="ic">${ic}</span><span class="tx">${tx}</span>${ct ? `<em class="ct">${ct}</em>` : ''}`);
    };
    if (R && R.adaptive && S.adaptive) {
      const A = S.adaptive;
      mset('ADAPTIVE', '🎯', `ฝึกแป้นพลาดบ่อย: ${A.keys.map(k => `<kbd>${esc(dispChar(k))}</kbd>`).join(' ')}`, `${A.done}/${A.goal}`);
    } else if (FOE.bossMech === 'final') {
      mset('OVERLORD', '👑', S.enraged ? 'ประกาศิตต่อเนื่อง! พิมพ์ผิดบอสฟื้น +8 HP · ทลายช่องขวาเพื่อโบนัส ×1.65' : 'จักรพรรดิไร้เสียง — พิมพ์ผิดบอสฟื้น +6 HP · เน้นความแม่นยำต่อเนื่อง!');
    } else if (FOE.bossMech === 'swap' && S.keySwap) {
      const rem = Math.max(0, Math.ceil(S.keySwap.nextAt - gclock));
      mset('KEY SWAP', '🔄', `สลับแป้น: ${S.keySwap.pairs.map(([a, b]) => `<kbd>${a}</kbd>⇄<kbd>${b}</kbd>`).join(' · ')}`, `${rem} วิ`);
    } else if (FOE.bossMech === 'mirror') mset('MIRROR', '🪞', S.enraged ? 'โหมดกระจกเต็มรูปแบบ — อ่านขวาไปซ้ายทุกช่อง!' : 'จอมกระจก — อ่านคำกลับด้านจากขวาไปซ้าย แล้วพิมพ์คำจริง');
    else if (FOE.bossMech === 'stealth') mset('STEALTH', '👁️', 'ภูตล่องหน — คำจะค่อยๆ จางหาย จำแล้วพิมพ์สัมผัส!');
    else if (FOE.bossMech === 'twins') mset('TWINS', '👯', 'บอสแฝด — ดูเป้าหมาย 🔴 อัคคี / 🔵 วารี ที่มุมขวาของแต่ละช่อง');
    else if (affix) mset('ELITE', affix.icon, `${affix.name} — ${affix.desc}`);
    else if (numHint) mset('KEY HINT', '⌨', numHint);
    else if (emod) mset(emod.name, emod.icon, emod.desc);
    else if (mutList) {
      const ms = mutList.map(id => ENDLESS_MODS.find(x => x.id === id)).filter(Boolean);
      mset('MUTATOR', '🔥', ms.map(x => `${x.icon} ${x.name}`).join(' · '), `+${ms.length * 15}% 💎`);
    }
  } else mb.hidden = true;

  if (S.def) {
    const e = S.enemy, rem = e.chargeMax - e.charge;
    setW($('#defBar'), Math.min(100, e.charge / e.chargeMax * 100).toFixed(2) + '%');
    setW($('#defWin'), Math.min(100, counterWin() / e.chargeMax * 100).toFixed(2) + '%');
    const gold = rem <= counterWin(), early = defEarly();
    if (gold && !early && !S.defGoldSeen && S.running) { S.defGoldSeen = true; SFX.parryGold(); }
    $('#defBox').classList.toggle('counter', gold && !early);
    $('#defBox').classList.toggle('early', gold && early);
    const px = hasMod('parry') ? '×3' : '×2';
    setText($('#defBox .lbl'), gold && early ? 'เริ่มพิมพ์ก่อนช่วงทอง = กันได้ แต่ไม่สวนกลับ' : gold ? `⚡ เริ่มพิมพ์ตอนนี้ให้จบทัน = สวนกลับ (คำต่อไป ${px})` : R.pvp ? `คู่แข่งปล่อยท่าหนัก ${S.pvDmg}! พิมพ์เพื่อกัน` : 'ศัตรูกำลังชาร์จ! พิมพ์เพื่อป้องกัน');
  }
  if (S.ultMode) {
    const f = S.ultTime / S.ultMax;
    setW($('#ultTimeBar'), (f * 100).toFixed(2) + '%');
    setText($('#ultSec'), Math.max(0, S.ultTime).toFixed(1) + 's');
    $('#ultBox').classList.toggle('low', f < 0.3);
  }
  arena.classList.toggle('frozen', S.freeze > 0);
  if (R.pvp && S.running) setText($('#eTag'), (S.pvOpp.combo >= 2 ? 'COMBO ' + S.pvOpp.combo : 'PvP') + (S.pvOpp.ult >= 100 ? ' · ⚡ท่าไม้ตายพร้อม' : ''));
  const oppUlt = $('#pvOppUlt');
  if (oppUlt) {
    const showPv = !!(R && R.pvp && S.running);
    oppUlt.hidden = !showPv;
    if (showPv) {
      const u = Math.min(100, Math.max(0, (S.pvOpp && S.pvOpp.ult) || 0));
      setW($('#pvOppUltFill'), u.toFixed(1) + '%');
      oppUlt.classList.toggle('ready', u >= 100);
    }
  }
  const pvInc = $('#pvIncoming');
  if (pvInc) {
    const qn = (R && R.pvp && S.running && S.pvQ) ? S.pvQ.length : 0;
    pvInc.hidden = qn <= 0;
    if (qn > 0) setText(pvInc, `⚡ INCOMING ×${qn}`);
  }
}

/* ================= Loop ================= */
function update(dt) {
  S.stamina = Math.min(100, S.stamina + 14 * dt);
  if (S.stamina <= 0 && !S.tired) { S.tired = true; SFX.tired(); fx('bad', '💨 เหนื่อย! ×0.5', P, 0, -45); renderWords(); }
  if (S.tired && S.stamina >= 40) { S.tired = false; renderWords(); }
  // ธาตุไฟ (Burn DoT): สร้างดาเมจเผาไหม้ต่อเนื่อง 2 ทิก (ทุก 1.2 วิ)
  if (S.burn && S.burn.ticks > 0 && gclock >= S.burn.nextAt) {
    const bd = S.burn.dmg, bt = S.burn.twin;
    S.burn.ticks--;
    S.burn.nextAt = gclock + 1.2;
    if (S.burn.ticks <= 0) S.burn = null;
    fx('dmg', `🔥 -${bd}`, E, rand(-25, 25), -20);
    dealDamage(bd, 'burn', 0.2, bt);
    if (!S.running) return;
  }
  // คำหลอกหมดอายุอัตโนมัติใน 6.5 วิ (ถ้าไม่ได้กำลังพิมพ์ค้างอยู่)
  let trapRefreshed = false;
  S.slots.forEach((w, i) => {
    if (w && w.trap && gclock - w.born >= 6.5 && (!S.buf || !match(S.buf, w).ok)) { newSlotWord(i, true); trapRefreshed = true; }
  });
  if (trapRefreshed) renderWords();
  // บอสล่องหน / PvP คำพรางตา: ค่อยๆ จางคำในช่องที่เป็น stealth
  if (FOE.bossMech === 'stealth' || S.slots.some(w => w && w.stealth)) {
    const vis = S.enraged ? 1.5 : 2.2, peek = gclock < S.stealthPeek || (gclock % 5.5) > 4.9;
    S.slots.forEach((w, i) => {
      const el = $('#s' + i);
      if (!el || !w || !w.stealth) return;
      const age = gclock - (w.born || 0);
      const fade = peek ? 0.65 : age < vis ? 1 : Math.max(0.05, 1 - (age - vis) / 1.4);
      el.style.setProperty('--fade', fade.toFixed(2));
    });
  }
  // บอสสลับแป้น: หมุนคู่ปุ่มใหม่เป็นระยะ
  if (FOE.bossMech === 'swap' && S.keySwap && !S.ultMode && gclock >= S.keySwap.nextAt) rollKeySwap();
  if (S.ultMode) {
    S.ultTime -= dt;
    if (S.ultTime <= 0) ultFail();
    return;
  }
  if ((S.tut && !S.tut.enemyOn) || (R && R.adaptive)) return;   // ตอนฝึก ศัตรูโจมตีเฉพาะขั้นป้องกัน / Adaptive ไม่ชาร์จตี
  if (S.introT > 0) { S.introT = Math.max(0, S.introT - dt); if (S.introT === 0) arena.classList.remove('fight-intro'); return; }
  if (S.graceResume > 0) { S.graceResume = Math.max(0, S.graceResume - dt); return; }
  if (S.enemyFreezeUntil && gclock < S.enemyFreezeUntil) return;
  const e = S.enemy;
  const chillMult = (S.chillUntil && gclock < S.chillUntil) ? 0.8 : 1;
  if (e.state === 'idle') { if (R.pvp ? S.pvQ.length : (e.t -= dt) <= 0) enemyStartCharge(); }
  else if (e.state === 'charge') { e.charge += dt * chillMult; if (e.charge >= e.chargeMax) enemyHit(); }
}
let last = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  const paused = PAUSED || (S && S.paused), frozen = S && S.freeze > 0;
  const activeFight = !!(S && S.running && !paused && !S.tour && !ULT_CINE);
  if (activeFight) S.activeTime += dt;
  if (frozen && !paused) S.freeze -= dt * 1000;
  else if (activeFight) update(dt);
  if (!paused && !frozen) stageTick(dt);
  if (SHOP && (phase === 'shop' || phase === 'shopExit')) drawShopCat(dt);
  if (ST && phase === 'story') storyTick(dt);
  if (phase === 'menu' && typeof tickHeroPreview === 'function') tickHeroPreview(ts);
  if (R && R.pvp) pvTick(ts);
  const onStage = phase === 'fight' || phase === 'story' || phase === 'busy';
  if (S && onStage) renderHUD();
  if (onStage && (!paused || lastStageF < 0)) drawStage();
  BGM.sync();
  requestAnimationFrame(loop);
}

/* ================= Run flow ================= */
const trait = f => f.trait[cfg.mode === 'en' ? 'en' : 'th'];

function banner(title, sub) {
  const b = $('#banner');
  b.querySelector('.bn').textContent = title; b.querySelector('.bt').textContent = sub;
  anim(b, 'show', 2500);
}

function startRun(opts) {
  clearSavedRun();
  R = newRun();
  if (HELP) showHelp(false);
  PAUSED = false; $('#pauseScr').hidden = true;
  $('#startScr').hidden = true; $('#resultScr').hidden = true; $('#shopScr').hidden = true; $('#chScr').hidden = true; SHOP = null;
  R.map = genMap();
  ST = null; R.ending = null; hideCineUI();
  if (opts && typeof opts === 'object' && opts.withIntro) return showOpeningCutscene(false);
  enterNode(R.map[0][0]);
}

/* ---------- เดินบนแผนที่ ---------- */
function enterNode(nd, skipMid) {
  R.at = nd;
  if (R.trail[R.trail.length - 1] !== nd) R.trail.push(nd);
  $('#chScr').hidden = true; $('#pickScr').hidden = true; $('#shopScr').hidden = true;
  if (!skipMid && !R.endless && !R.midStorySeen && nd.layer === 3) return showMidCutscene(nd, false);
  if (nd.t === 'boss') return showStory(nd);
  if (nd.foe) { FOE = makeFoe(nd); return startFight(); }
  if (nd.t === 'shop') return showShop();
  if (nd.t === 'rest') return showRest();
  if (nd.t === 'event') return showEvent();
}
function showMap() {
  if (R.endless) return endlessNext();
  const used = new Set();
  const opts = R.at.next.map(c => R.map[R.at.layer + 1][c]).map(nd => {
    const lang = pickLang(), word = shuffle(MAP_WORDS[lang]).find(t => !used.has(t[0])); used.add(word[0]);
    const f = nd.foe && makeFoe(nd);
    const hp = f ? Math.round(f.hp * DIFF[cfg.diff].hp * (f.boss && cfg.diff === 'hard' ? BOSS_HARD.hp : 1)) : 0;
    const tr = f ? trait(f) : NODE[nd.t].desc;
    return { nd, icon: nodeIcon(nd), name: nodeName(nd), word, lang, hp, elem: f && f.elem || null, traitText: tr,
      desc: f ? `${NODE[nd.t].desc} · HP ${hp} · ${tr}` : NODE[nd.t].desc, fn: () => enterNode(nd) };
  });
  showChoice({ title: 'เลือกเส้นทาง', sub: `ชั้น ${R.at.layer + 2} / ${MAP_LAYERS} · HP ${Math.ceil(R.php)} / ${R.pmax} · 🪙 ${R.coins}` + (R.shields ? ` · 🛡️×${R.shields}` : ''),
    map: true, opts, keepOpen: true });
  saveRunSnapshot('map');
}
function showRest() {
  const h = Math.min(R.pmax - R.php, Math.round(R.pmax * 0.35));
  showChoice({ title: '🔥 จุดพัก', sub: `กองไฟอุ่นๆ ใต้ประตูโทริอิ · HP ${Math.ceil(R.php)} / ${R.pmax}`, opts: [
    { icon: '😴', name: 'พักผ่อน', desc: h > 0 ? `ฟื้น HP 35% (+${h})` : 'HP เต็มอยู่แล้ว', word: { th: 'พัก', en: 'rest' }, fn: () => { R.php += h; toast(h > 0 ? `ฟื้น HP +${h}` : 'HP เต็มอยู่แล้ว 😴'); } },
    { icon: '🥋', name: 'ฝึกซ้อม', desc: 'เลือกอัปเกรด 1 ใน 3 (ไม่ฟื้นเลือด)', word: { th: 'ฝึก', en: 'train' }, fn: () => 'pick' }] });
  saveRunSnapshot('rest');
}
function showEvent(savedIdx) {
  const idx = savedIdx != null && EVENTS[savedIdx] ? savedIdx : Math.floor(Math.random() * EVENTS.length);
  const ev = EVENTS[idx]();
  ev.opts = ev.opts.map(o => ({ ...o, fn: () => { const msg = o.fn(); if (msg) toast(msg); } }));
  showChoice(ev);
  CH.eventIdx = idx;
  saveRunSnapshot('event');
}
// หน้าตัวเลือกกลาง: พิมพ์คำบนการ์ดเพื่อเลือก
let CH = null;
function mapCardHTML(o, i) {
  const nd = o.nd, typeLbl = nd.t === 'elite' ? 'ศัตรูเก่ง · เหรียญ ×2' : nd.t === 'fight' ? 'ไฟต์ปกติ' : NODE[nd.t].name;
  const el = o.elem && ELEMENTS[o.elem];
  const tags = `<span class="mc-tag t-${nd.t}">${esc(typeLbl)}</span>` +
    (o.hp ? `<span class="mc-tag hp">HP ${o.hp}</span>` : '') +
    (el ? `<span class="mc-tag elem" style="color:${el.col}">${el.icon} ${el.name}</span>` : '');
  return `<button class="upc t-${nd.t}${o.off ? ' sold' : ''}" data-i="${i}">` +
    `<div class="mc-body"><div class="mc-art">${cardArtHTML(nd)}</div>` +
    `<div class="mc-info"><div class="mc-tags">${tags}</div><div class="nm">${esc(o.name)}</div><div class="ds">${esc(o.traitText || o.desc)}</div></div></div>` +
    `<div class="mc-foot"><span class="mc-key">พิมพ์</span><div class="w"></div></div></button>`;
}
function setMapHover(idx, on) {
  if (!CH || !CH.map) return;
  const o = CH.opts[idx]; if (!o) return;
  const id = `${o.nd.layer}-${o.nd.col}`;
  const card = $(`#chCards .upc[data-i="${idx}"]`), node = $(`#chTop g[data-id="${id}"]`), edge = $(`#chTop path[data-to="${id}"]`);
  card && card.classList.toggle('hl', on);
  node && node.classList.toggle('hl', on);
  edge && edge.classList.toggle('hl', on);
}
function showChoice({ title, sub, opts, map, lobbyMenu }) {
  phase = 'choice';
  const used = new Set();
  CH = { buf: '', map, lobbyMenu: !!lobbyMenu, opts: opts.map(o => {
    let { word, lang } = o;
    if (typeof word === 'object') { lang = cfg.mode === 'en' ? 'en' : cfg.mode === 'bi' && Math.random() < .5 ? 'en' : 'th'; word = word[lang]; }
    used.add(word[0]);
    return { ...o, off: o.cond && !o.cond(), w: makeWord(word, lang, 'choice') };
  }) };
  $('#chScr').classList.toggle('map-mode', !!map);
  $('#chMapIc').hidden = !map;
  $('#chTitle').textContent = title;
  if (map) {
    const pct = Math.max(0, Math.min(100, Math.round(R.php / R.pmax * 100))), low = pct <= 35;
    $('#chSub').innerHTML =
      `<span class="ms-pill floor">ชั้น ${R.at.layer + 2} / ${MAP_LAYERS}</span>` +
      `<span class="ms-pill hp${low ? ' low' : ''}"><span class="ms-hpbar"><i style="width:${pct}%"></i></span>HP ${Math.ceil(R.php)} / ${R.pmax}</span>` +
      `<span class="ms-pill coin">🪙 ${R.coins}</span>` +
      (R.shields ? `<span class="ms-pill shield">🛡️ ×${R.shields}</span>` : '');
  } else {
    $('#chSub').textContent = sub;
  }
  $('#chHint').textContent = map ? 'พิมพ์คำในกรอบเพื่อเลือก · หรือคลิกการ์ด / จุดบนแผนที่' : 'พิมพ์คำในกรอบดำเพื่อเลือก (หรือคลิก)';
  $('#chTop').innerHTML = map ? mapSVG(CH.opts) : '';
  if (map) {
    $('#chTop').querySelectorAll('g.can[data-opt]').forEach(g => {
      const idx = +g.dataset.opt;
      g.onclick = () => chDo(CH.opts[idx]);
      g.onmouseenter = () => setMapHover(idx, true);
      g.onmouseleave = () => setMapHover(idx, false);
    });
  }
  $('#chCards').style.display = ''; $('#chCards').style.gridTemplateColumns = '';
  $('#chCards').innerHTML = CH.opts.map((o, i) => map ? mapCardHTML(o, i)
    : `<button class="upc${o.off ? ' sold' : ''}" data-i="${i}">${o.art ? `<div class="ic ic-art"><img src="${o.art}" alt=""></div>` : `<div class="ic">${o.icon}</div>`}<div class="nm">${esc(o.name)}</div><div class="ds">${esc(o.desc)}</div><div class="w"></div></button>`).join('');
  $('#chCards').querySelectorAll('.upc').forEach(b => {
    const idx = +b.dataset.i;
    b.onclick = () => chDo(CH.opts[idx]);
    if (map) {
      b.onmouseenter = () => setMapHover(idx, true);
      b.onmouseleave = () => setMapHover(idx, false);
    }
  });
  $('#pickScr').hidden = true; $('#shopScr').hidden = true; $('#chScr').hidden = false;
  enterScr($('#chScr'));
  updatePauseBtn();
  kb.value = ''; renderChoice(); blurKB(); focusKB();
}
function renderChoice() {
  if (CH.map) CH.opts.forEach(o => {
    const id = `${o.nd.layer}-${o.nd.col}`, m = match(CH.buf, o.w);
    const lock = CH.buf !== '' && m.ok, off = CH.buf !== '' && !m.ok;
    const g = $(`#chTop g[data-id="${id}"]`), ed = $(`#chTop path[data-to="${id}"]`);
    if (g) { g.classList.toggle('lock', lock); g.classList.toggle('off', off); }
    if (ed) { ed.classList.toggle('lock', lock); ed.classList.toggle('off', off); }
  });
  $('#chCards').querySelectorAll('.upc').forEach((el, i) => {
    const o = CH.opts[i], m = match(CH.buf, o.w);
    el.querySelector('.w').innerHTML = wordHTML(o.w, o.off ? '' : CH.buf);
    el.classList.toggle('off', CH.buf !== '' && !m.ok);
    el.classList.toggle('lock', CH.buf !== '' && m.ok && !o.off);
  });
  if (CH.extra) CH.extra.forEach(ex => {
    const el = $(ex.sel); if (!el) return;
    const m = match(CH.buf, ex.w);
    const wEl = el.querySelector('.w');
    if (wEl) wEl.innerHTML = wordHTML(ex.w, CH.buf);
    el.classList.toggle('off', CH.buf !== '' && !m.ok);
    el.classList.toggle('lock', CH.buf !== '' && m.ok);
  });
}
function chInput() {
  const v = kb.value.replace(/[`~_\s]/g, '');
  const all = CH.extra ? CH.opts.concat(CH.extra) : CH.opts;
  const ok = all.filter(o => !o.off && match(v, o.w).ok);
  if (v === '' || ok.length) {
    if ([...v].length > [...CH.buf].length) SFX.tick([...v].length);
    CH.buf = v; kb.value = v;
    const done = ok.find(o => match(v, o.w).full);
    if (done) chDo(done); else renderChoice();
    return;
  }
  const prevOk = all.filter(o => !o.off && match(CH.buf, o.w).ok).map(o => o.w);
  kb.value = CH.buf;
  if (checkLayoutMismatch(v, CH.buf, prevOk)) return;
  SFX.err(); anim($('#chCards'), 'err', 230);
}
function chDo(o) {
  if (phase !== 'choice' || o.off) return;
  phase = 'busy'; kb.value = ''; SFX.uiOk();
  $('#chScr').hidden = true;
  if (o.fn() === 'pick') return showPick(true);
  if (!o.nd && !o.end) showMap();
}

function triggerSlotPopIn() {
  [0, 1, 2].forEach(i => { const el = $('#s' + i); if (el) anim(el, 'pop-in', 420); });
}
function startFight(restore) {
  ST = null; hideCineUI(); PAUSED = false;
  S = freshState();
  applyHeroUI();
  FIG.P.id = heroId(); FIG.P.x = 96; FIG.E.id = FOE.sprite; FIG.E.x = 228; play(FIG.P, 'idle'); play(FIG.E, 'idle');
  if (restore) {
    S.php = Math.max(1, Math.min(S.pmax, restore.php));
    if (restore.emax) S.emax = restore.emax;
    S.ehp = Math.max(1, Math.min(S.emax, restore.ehp));
    if (restore.elem) S.elem = restore.elem;
    S.ult = Math.max(0, Math.min(100, restore.ult || 0));
    S.shields = restore.shields || 0;
    S.enraged = !!restore.enraged;
    if (restore.twins && S.twins) S.twins = restore.twins.map(t => ({ ...t }));
    S.activeTime = restore.activeTime || 0;
    if (restore.stats) {
      Object.assign(S.stats, restore.stats);
      S.stats.miss = { ...(restore.stats.miss || {}) };
    }
  } else {
    if (R.storyBonus === 'ult') S.ult = Math.min(100, S.ult + 50);
    if (R.storyBonus === 'shield') S.shields++;
    R.storyBonus = null;
  }
  $('#eName').textContent = FOE.name;
  setText($('#eTag'), FOE.finalBoss ? 'FINAL' : FOE.boss ? 'BOSS' : FOE.elite ? 'ELITE' : 'Lv.' + ((R.at && R.at.layer || 0) + 1));
  const emod = activeEndlessMod();
  const where = R.bossMode ? (FOE.finalBoss ? '👑 บอสสุดท้าย' : '👑 ท้าดวลบอส')
    : R.endless ? `♾ ด่าน ${R.wave}` + (emod ? ` · ${emod.icon} ${emod.name}` : (META.endless ? ` · สถิติ ${META.endless}` : ''))
    : FOE.finalBoss ? '👑 ยอดหอคอยต้องห้าม'
    : `ชั้น ${R.at.layer + 1} / ${MAP_LAYERS}`;
  $('#bottom .hint').innerHTML = '<kbd>Esc</kbd> หยุดเกม · พิมพ์คำไหนก็ได้ใน 3 ช่อง';
  $('#wave').textContent = (R.bossMode || FOE.finalBoss ? '' : FOE.boss ? 'บอส · ' : FOE.elite ? 'ศัตรูเก่ง · ' : '') + where;
  if (R.adaptive && R._adaptive) S.adaptive = R._adaptive;
  initFightScrolls();
  [0, 1, 2].forEach(i => { const el = $('#s' + i); if (el) el.style.removeProperty('--fade'); newSlotWord(i); });
  if (FOE.bossMech === 'swap') rollKeySwap(true);
  phase = 'fight'; loadUltFrames();
  if (FOE && (FOE.id === 'overlord' || FOE.finalBoss) && typeof BGM !== 'undefined') BGM.play?.('overlord');
  S.running = true; S.stats.start = performance.now();
  renderScrolls();
  P.className = 'fighter'; E.className = 'fighter';
  $('#pickScr').hidden = true; $('#ultBox').hidden = true; $('#pauseScr').hidden = true;
  updatePauseBtn();
  saveRunSnapshot('fight');
  kb.value = ''; focusKB(true); ac();
  renderWords();
  const bTitle = FOE.icon + ' ' + FOE.name, bSub = trait(FOE);
  const firstToast = (!restore && R.trail.length === 1) ? (cfg.mode === 'en' ? 'พร้อม! ตั้งแป้นเป็นภาษาอังกฤษ' : cfg.mode === 'th' ? 'พร้อม! ตั้งแป้นเป็นภาษาไทย' : IS_TOUCH ? 'พร้อม! สลับภาษาด้วยปุ่ม 🌐 บนแป้น' : 'พร้อม! สลับแป้นด้วย ~ หรือ Alt+Shift') : '';
  const willTour = !R.practice && !R.bossMode && !R.pvp && !navigator.webdriver && !lsGet(TOUR_KEY);
  if (!restore && !R.pvp) { S.introT = 0.7; arena.classList.add('fight-intro'); }
  if (willTour) {
    S.pendingBanner = [bTitle, bSub];
    S.pendingToast = firstToast;
    startTour();   // ไฟต์จริงครั้งแรก → แนะนำหน้าจอก่อน แล้วค่อยแสดง banner/toast
  } else {
    triggerSlotPopIn();
    banner(bTitle, bSub);
    if (firstToast) toast(firstToast);
  }
}

function endFight(win) {
  if (!S.running) return;
  S.running = false; S.stats.end = performance.now();
  S.def = null; S.burn = null; S.chillUntil = 0; S.fireInfuseUntil = 0; S.enemyFreezeUntil = 0; S.pvClash = null; E.classList.remove('charging'); $('#defBox').hidden = true; $('#ultBox').hidden = true; $('#mechBar').hidden = true; $('#twinsHud').hidden = true;
  if ($('#pvOppUlt')) $('#pvOppUlt').hidden = true;
  if ($('#pvIncoming')) $('#pvIncoming').hidden = true;
  if ($('#pvClash')) { $('#pvClash').hidden = true; $('#pvClash').classList.remove('show'); }
  if ($('#scrollBar')) $('#scrollBar').hidden = true;
  $('#game').classList.remove('combat-active');
  arena.classList.remove('low-hp', 'fever1', 'fever2', 'fight-intro');
  if ($('#combo')) $('#combo').classList.remove('f1', 'f2');
  if (R.pvp) return pvEnd(win);
  // รวมสถิติเข้ารัน + สะสมแป้นที่พลาดบ่อยลง META.miss เพื่อใช้ในโหมด Adaptive Training
  const st = S.stats, T = R.stats;
  for (const k of ['correct', 'errors', 'words', 'blocks', 'counters']) T[k] += st[k];
  for (const [c, n] of Object.entries(st.miss)) {
    T.miss[c] = (T.miss[c] || 0) + n;
    if (!R.practice) { META.miss = META.miss || {}; META.miss[c] = (META.miss[c] || 0) + n; }
  }
  if (!R.practice && Object.keys(st.miss).length) saveMeta();
  R.time += Math.round((S.activeTime || 0) * 1000) || (st.end - st.start); R.maxCombo = Math.max(R.maxCombo, S.maxCombo);
  R.php = S.php; R.shields = S.shields;
  let coins = 0;
  if (win) { R.cleared++; coins = R.bossMode ? 0 : fightCoins(st, S.maxCombo); R.coins += coins; R.earned += coins; }
  const standalone = !!R.bossMode;
  const last = !!FOE.boss && !R.endless && !standalone;
  phase = 'busy';   // ล็อกการพิมพ์/Enter จนกว่าหน้าเลือกอัปเกรดหรือหน้าสรุปจะขึ้น
  updatePauseBtn();
  if (win) { hitstop(180); flash('white'); shake(2); }
  setTimeout(() => {
    if (phase !== 'busy') return;
    play(win ? FIG.E : FIG.P, 'ko'); play(win ? FIG.P : FIG.E, 'win');
    fx(win ? 'big' : 'hurtp', win ? 'K.O.!' : 'แพ้...', win ? E : P, 0, -30);
    if (win) banner(FOE.boss ? '👑 BOSS CLEAR!' : '⚔ STAGE CLEAR!', 'K.O.!');
    if (coins) setTimeout(() => fx('gold', `+${coins} 🪙`, P, 0, -60), 350);
    win ? SFX.win() : SFX.lose();
  }, 380);   // หลังเฟรมโดนตีของทุกท่า (โจมตี 180ms, สวนกลับ 340ms)
  setTimeout(() => { if (phase !== 'busy') return; standalone ? showResult(win) : (win && !last) ? showPick() : (win && last) ? showEnding() : showResult(win); }, 1600);
}

/* ---------- upgrade pick (พิมพ์เพื่อเลือก) ---------- */
const upPool = () => UPGRADES.filter(u => !(u.once && R.taken[u.id]) && (!u.cond || u.cond(R))).concat(letterUpgrade());
const randomUp = () => pick(upPool().filter(u => u.id !== 'heal'));
function applyUp(up) {
  up.apply(R.mod, R);
  R.taken[up.id] = (R.taken[up.id] || 0) + 1;
  R.ups.push(up.icon + ' ' + up.name);
  R.php = Math.min(R.php, R.pmax);
}
function showPick(training, savedPick) {
  phase = 'pick';
  if (savedPick) training = !!savedPick.training;
  const isElite = savedPick && savedPick.cards ? !!savedPick.elite : (!training && !!(FOE && FOE.elite));
  const healed = (training || savedPick) ? 0 : Math.min(R.pmax - R.php, Math.round(R.pmax * (HEAL_BETWEEN + lv('heal') * 0.05)));
  R.php += healed;
  updatePauseBtn();
  const restoredUps = savedPick && Array.isArray(savedPick.cards) ? savedPick.cards.map(upgradeFromSnap).filter(Boolean) : [];
  const ups = restoredUps.length ? restoredUps : shuffle(upPool()).slice(0, 3 + lv('card') + (isElite ? 1 : 0));
  const used = new Set();
  PK = { buf: '', training: !!training, elite: !!isElite, cards: ups.map(up => {
    const lang = pickLang();
    const word = shuffle(PICK_WORDS[lang]).find(t => !used.has(t[0])) || shuffle(PICK_WORDS[lang]).find(t => !used.has(t));
    used.add(word[0]); used.add(word);
    return { up, w: makeWord(word, lang, 'pick') };
  }) };
  saveRunSnapshot('pick');
  $('#pickScr .title').textContent = training ? '🥋 ฝึกซ้อม: เลือกอัปเกรด' : 'ชนะ! เลือกอัปเกรด';
  $('#pickSub').textContent = (healed ? `พักหายใจ ฟื้น HP +${healed} · ` : '') + `HP ${Math.ceil(R.php)} / ${R.pmax} · 🪙 ${R.coins}` +
    (isElite ? ' · ชนะศัตรูเก่ง: การ์ด +1 ใบ' : '');
  $('#pickPath').innerHTML = trailHTML();
  $('#pickCards').innerHTML = PK.cards.map((c, i) => {
    const n = R.taken[c.up.id] || 0;
    return `<button class="upc" data-i="${i}"><div class="ic">${c.up.icon}</div><div class="nm">${esc(c.up.name)}</div>` +
      `<div class="st">${n ? 'มีแล้ว ×' + n : ''}</div><div class="ds">${esc(c.up.desc)}</div><div class="w"></div></button>`;
  }).join('');
  $('#pickCards').querySelectorAll('.upc').forEach(b => b.onclick = () => choose(PK.cards[+b.dataset.i]));
  $('#pickOwned').innerHTML = R.ups.length ? 'มีอยู่แล้ว: ' + R.ups.map(esc).join(' · ') : '';
  kb.value = ''; renderPick();
  $('#pickScr').hidden = false; enterScr($('#pickScr')); blurKB(); focusKB();
}
function renderPick() {
  $('#pickCards').querySelectorAll('.upc').forEach((el, i) => {
    const c = PK.cards[i], m = match(PK.buf, c.w);
    el.querySelector('.w').innerHTML = wordHTML(c.w, PK.buf);
    el.classList.toggle('off', PK.buf !== '' && !m.ok);
    el.classList.toggle('lock', PK.buf !== '' && m.ok);
  });
}
function pickInput() {
  const v = kb.value.replace(/[`~_\s]/g, '');
  const ok = PK.cards.filter(c => match(v, c.w).ok);
  if (v === '' || ok.length) {
    if ([...v].length > [...PK.buf].length) SFX.tick([...v].length);
    PK.buf = v; kb.value = v;
    const done = ok.find(c => match(v, c.w).full);
    if (done) choose(done); else renderPick();
    return;
  }
  const prevOk = PK.cards.filter(c => match(PK.buf, c.w).ok).map(c => c.w);
  kb.value = PK.buf;
  if (checkLayoutMismatch(v, PK.buf, prevOk)) return;
  SFX.err(); anim($('#pickCards'), 'err', 230);
}
function choose(c) {
  if (phase !== 'pick') return;
  applyUp(c.up);
  SFX.uiOk();
  $('#pickScr').hidden = true;
  showMap();
}

/* ---------- ร้านค้า (พิมพ์เพื่อซื้อ) ---------- */
const shopLang = () => cfg.mode === 'en' ? 'en' : 'th';
function assignShopWords(items) {
  const used = new Set(Object.values(SHOP_CMD[shopLang()]).map(w => w[0]));
  for (const it of items) {
    const lang = pickLang();
    const word = shuffle(SHOP_WORDS[lang]).find(t => !used.has(t[0])) || shuffle(SHOP_WORDS[lang])[0];
    used.add(word[0]);
    it.w = makeWord(word, lang, 'buy');
  }
  return items;
}
function shopStock() {
  const pool = UPGRADES.filter(u => u.id !== 'heal' && !(u.once && R.taken[u.id]) && (!u.cond || u.cond(R)));
  pool.push(letterUpgrade());
  const items = shuffle(pool).slice(0, 3).map(up => ({ up, price: upPrice(up) }));
  items.push({ up: POTION, price: POTION.price });
  const sc = pick(SCROLL_LIST);
  items.push({ up: sc, price: sc.price });
  return assignShopWords(items);
}
function showShop(savedShop) {
  phase = 'shop';
  const L = shopLang();
  const restored = savedShop && Array.isArray(savedShop.items) && savedShop.items.length
    ? savedShop.items.map(s => { const up = upgradeFromSnap(s); return up ? { up, price: s.price != null ? s.price : (up === POTION ? POTION.price : upPrice(up)), sold: !!s.sold } : null; }).filter(Boolean)
    : null;
  const items = restored && restored.length ? assignShopWords(restored) : shopStock();
  const rollCost = savedShop && savedShop.rollCost != null ? savedShop.rollCost : (lv('dice') ? 0 : 10);
  SHOP = { buf: '', items, rollCost, t: 0, st: 'wave', say: pick(SHOP_SAY.hi),
         roll: { w: makeWord(SHOP_CMD[L].roll, L, 'roll') }, leave: { w: makeWord(SHOP_CMD[L].leave, L, 'leave') } };
  $('#shopPath').innerHTML = trailHTML();
  $('#pickScr').hidden = true; $('#shopScr').hidden = false;
  enterScr($('#shopScr'));
  updatePauseBtn();
  saveRunSnapshot('shop');
  kb.value = ''; renderShop(true); blurKB(); focusKB();
}
const shopOpts = () => [...SHOP.items.filter(i => !i.sold), SHOP.roll, SHOP.leave];
function renderShop(rebuild) {
  $('#shopSub').textContent = `HP ${Math.ceil(R.php)} / ${R.pmax} · ` + (R.endless ? `♾ ผ่านด่าน ${R.wave} แล้ว · บอสถัดไปด่าน ${R.wave + ENDLESS_BOSS}` : `ชั้น ${R.at.layer + 1} / ${MAP_LAYERS}` + (R.at.layer === MAP_LAYERS - 2 ? ' · บอสอยู่ชั้นถัดไป!' : ''));
  $('#shopCoins').textContent = '🪙 ' + R.coins;
  $('#shopSay').textContent = SHOP.say;
  if (rebuild) {
    $('#shopCards').innerHTML = SHOP.items.map((it, i) => {
      const n = R.taken[it.up.id] || 0;
      return `<button class="sitem" data-i="${i}"><div class="obj">${PXI.html(it.up.icon)}</div><div class="plank"></div>` +
        `<div class="ptag"><div class="nm">${esc(it.up.name)}</div>${n ? `<div class="st">มีแล้ว ×${n}</div>` : ''}` +
        `<div class="ds">${esc(it.up.desc)}</div><div class="w"></div><div class="pr"></div></div></button>`;
    }).join('');
    $('#shopAct').innerHTML = `<button class="upc" data-a="roll"><div class="nm">🎲 สุ่มใหม่</div><div class="w"></div><div class="pr"></div></button>` +
      `<button class="upc" data-a="leave"><div class="nm">⛩ ออก</div><div class="w"></div></button>`;
    $('#shopCards').querySelectorAll('.sitem').forEach(b => b.onclick = () => shopDo(SHOP.items[+b.dataset.i]));
    $('#shopAct').querySelectorAll('.upc').forEach(b => b.onclick = () => shopDo(SHOP[b.dataset.a]));
  }
  const paint = (el, o, price) => {
    const m = match(SHOP.buf, o.w);
    el.querySelector('.w').innerHTML = wordHTML(o.w, o.sold ? '' : SHOP.buf);
    if (price != null) { el.querySelector('.pr').textContent = o.sold ? '—' : `🪙 ${price}`; el.classList.toggle('poor', !o.sold && R.coins < price); }
    el.classList.toggle('sold', !!o.sold);
    el.classList.toggle('off', SHOP.buf !== '' && !m.ok);
    el.classList.toggle('lock', SHOP.buf !== '' && m.ok);
  };
  $('#shopCards').querySelectorAll('.sitem').forEach((el, i) => paint(el, SHOP.items[i], SHOP.items[i].price));
  paint($('#shopAct [data-a="roll"]'), SHOP.roll, SHOP.rollCost);
  paint($('#shopAct [data-a="leave"]'), SHOP.leave, null);
}
function shopInput() {
  const v = kb.value.replace(/[`~_\s]/g, '');
  const ok = shopOpts().filter(o => match(v, o.w).ok);
  if (v === '' || ok.length) {
    if ([...v].length > [...SHOP.buf].length) SFX.tick([...v].length);
    SHOP.buf = v; kb.value = v;
    const done = ok.find(o => match(v, o.w).full);
    if (done) shopDo(done); else renderShop();
    return;
  }
  const prevOk = shopOpts().filter(o => match(SHOP.buf, o.w).ok).map(o => o.w);
  kb.value = SHOP.buf;
  if (checkLayoutMismatch(v, SHOP.buf, prevOk)) return;
  SFX.err(); anim($('#shopCards'), 'err', 230);
}
function catSay(kind, st) { SHOP.say = pick(SHOP_SAY[kind]); if (st) { SHOP.st = st; SHOP.t = 0; } }
function shopDo(o) {
  if (phase !== 'shop' || o.sold) return;
  SHOP.buf = ''; kb.value = '';
  if (o === SHOP.leave) {
    catSay('bye', 'wave'); renderShop(); SFX.uiOk();
    phase = 'shopExit';
    setTimeout(() => { $('#shopScr').hidden = true; showMap(); }, 700);
    return;
  }
  const price = o === SHOP.roll ? SHOP.rollCost : o.price;
  if (o.up && o.up.scrollId && (R.scrolls || []).length >= 2) {
    catSay('poor', 'poor'); SFX.err(); anim($('#shopCards'), 'err', 230); toast('พกยันต์ได้สูงสุด 2 ใบ'); renderShop(); return;
  }
  if (R.coins < price) { catSay('poor', 'poor'); SFX.err(); anim($('#shopCards'), 'err', 230); renderShop(); return; }
  R.coins -= price;
  if (o === SHOP.roll) {
    SHOP.items = shopStock(); SHOP.rollCost = SHOP.rollCost ? SHOP.rollCost + 5 : 10; catSay('roll', 'wave');
    saveRunSnapshot('shop');
    tone(700, 0.08, 'triangle', 0.1); renderShop(true); return;
  }
  if (o.up.scrollId) {
    R.scrolls = R.scrolls || [];
    R.scrolls.push(o.up.scrollId);
  } else {
    o.up.apply(R.mod, R);
    if (o.up !== POTION) { R.taken[o.up.id] = (R.taken[o.up.id] || 0) + 1; R.ups.push(o.up.icon + ' ' + o.up.name); }
  }
  R.bought.push(o.up.icon + ' ' + o.up.name);
  R.php = Math.min(R.php, R.pmax);
  o.sold = true; catSay('buy', 'wave');
  saveRunSnapshot('shop');
  [880, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.12), i * 70));
  renderShop();
}
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function setResHeroPose(win) {
  const el = $('#resHeroPose');
  if (!el) return;
  const h = currentHero();
  const pose = h.resPose || HEROES.airin.resPose;
  el.src = win ? pose.win : pose.lose;
  el.alt = h.name;
  el.hidden = false;
}
function setResRank(win, acc, wpm) {
  const el = $('#resRank');
  if (!el) return;
  const rk = win ? (acc >= 96 && wpm >= 35 ? 'S' : acc >= 90 ? 'A' : 'B') : (acc >= 92 ? 'B' : 'C');
  el.textContent = rk;
  el.dataset.rank = rk;
}
const RES_MENU_DEFS = [
  { id: 'again',  sel: '#againBtn', w: { th: 'ใหม่',   en: 'again'  }, fn: () => again() },
  { id: 'adapt',  sel: '#adaptBtn', w: { th: 'ฝึก',    en: 'drill'  }, fn: () => startAdaptiveTraining() },
  { id: 'shrine', sel: '#metaBtn2', w: META_OPEN,                      fn: () => showMeta() },
  { id: 'lobby',  sel: '#menuBtn',  w: { th: 'ล็อบบี้', en: 'lobby'  }, fn: () => toMenu() }
];
function resultMenuItems() {
  const L = metaLang();
  return RES_MENU_DEFS.map(it => ({
    it,
    ws: Object.entries(it.w).map(([l, t]) => makeWord(t, l, 'open')),
    disp: makeWord(it.w[L], L, 'open')
  }));
}
function renderResultMenu() {
  resultMenuItems().forEach(p => {
    const el = $(p.it.sel);
    if (!el) return;
    let wEl = el.querySelector('.w');
    if (!wEl) { wEl = document.createElement('span'); wEl.className = 'w'; el.appendChild(wEl); }
    const ok = p.ws.some(w => match(MENU_BUF, w).ok);
    const h = wordHTML(p.disp, match(MENU_BUF, p.disp).ok ? MENU_BUF : '');
    wEl.innerHTML = MENU_BUF ? h : h.replace('class="next"', 'class="rest"');
    el.classList.toggle('lock', MENU_BUF !== '' && ok);
    el.classList.toggle('off', MENU_BUF !== '' && !ok);
  });
}
function resultInput() {
  const v = kb.value.replace(/[`~_\s]/g, ''), its = resultMenuItems();
  const done = v && its.find(p => p.ws.some(w => match(v, w).full));
  if (done) { kb.value = ''; MENU_BUF = ''; renderResultMenu(); SFX.uiOk(); return done.it.fn(); }
  if (its.some(p => p.ws.some(w => match(v, w).ok))) {
    if ([...v].length > [...MENU_BUF].length) SFX.tick([...v].length);
    MENU_BUF = v; kb.value = v;
  } else {
    const prevWs = its.flatMap(p => p.ws).filter(w => match(MENU_BUF, w).ok);
    kb.value = ''; MENU_BUF = '';
    if (v && !checkLayoutMismatch(v, '', prevWs)) { SFX.err(); anim($('#resultScr .row2'), 'err', 230); }
  }
  renderResultMenu();
}
function setResTab(tab) {
  const btns = document.querySelectorAll('#resultScr [data-res-tab]');
  if (!btns.length) return;
  btns.forEach(b => {
    const on = b.dataset.resTab === tab;
    b.classList.toggle('sel', on);
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('#resultScr [data-res-pane], #resultScr [data-res-panel]').forEach(p => {
    const k = p.dataset.resPane || p.dataset.resPanel;
    p.hidden = k !== tab;
  });
}
function initResTabs() {
  const btns = document.querySelectorAll('#resultScr [data-res-tab]');
  if (!btns.length) return;
  btns.forEach(b => {
    if (!b._resTabBound) {
      b._resTabBound = true;
      b.addEventListener('click', () => { SFX.tick(); setResTab(b.dataset.resTab); focusKB(); });
    }
  });
  setResTab('summary');
}
/* ---------- result ---------- */
function showResult(win) {
  phase = 'result';
  clearSavedRun();
  updatePauseBtn();
  if (R.endless) return showEndlessResult();
  $('#resultScr').classList.toggle('win', !!win);
  $('#resultScr').classList.toggle('lose', !win);
  const st = R.stats, min = Math.max(1 / 60, R.time / 60000);
  const wpm = Math.round(st.correct / 5 / min);
  const acc = st.correct + st.errors ? (st.correct / (st.correct + st.errors) * 100) : 100;
  const secs = Math.round(R.time / 1000);
  const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  if (R.bossMode) {
    const baseReward = FOE.finalBoss ? 30 : 15;
    const mutN = Array.isArray(R.mutators) ? R.mutators.length : 0;
    const reward = mutN ? Math.round(baseReward * (1 + 0.15 * mutN)) : baseReward;
    $('#resTitle').textContent = win ? `👑 โค่น${FOE.name}!` : 'แพ้...';
    $('#resSub').textContent = `${FOE.finalBoss ? 'ท้าดวลบอสสุดท้าย' : 'ท้าดวลบอส'} ${FOE.icon} ${FOE.name} · ความยาก${DIFF[cfg.diff].label} · ${{ th: 'ไทยล้วน', en: 'อังกฤษล้วน', bi: 'สองภาษา' }[cfg.mode]}`;
    $('#resPath').innerHTML = '';
    $('#resStats').innerHTML =
      stat(wpm, 'WPM เฉลี่ย') + stat(acc.toFixed(1) + '%', 'ความแม่นยำ') + stat(R.maxCombo, 'คอมโบสูงสุด') +
      stat(st.words, 'คำที่โจมตี') + stat(`${st.blocks}/${st.counters}`, 'กัน / สวนกลับ') +
      stat(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'เวลาในไฟต์');
    let gainHtml = `ยังไม่ได้เศษคริสตัล — โค่นบอสให้ได้เพื่อรับ ${reward} 💎`;
    recordCareerStats(wpm, acc, st.words);
    if (win) {
      recordBossClear(FOE.id, cfg.diff, secs, wpm);
      META.shards += reward; META.total += reward;
      gainHtml = `<span class="shard">+${reward} 💎</span> โบนัสท้าดวลบอส · มีทั้งหมด <span class="shard">${META.shards} 💎</span>`;
    }
    saveMeta();
    const rg = $('#resGain'); rg.dataset.base = gainHtml; rg.innerHTML = gainHtml;
    $('#resUps').innerHTML = '—';
    $('#againBtn').innerHTML = '🔄 เล่นใหม่ <kbd>Enter</kbd>';
    const langs = cfg.mode === 'bi' ? ['th', 'en'] : [cfg.mode];
    $('#resKb').innerHTML = langs.map(l => heatmap(l === 'th' ? KB_TH : KB_EN, st.miss)).join('<div style="height:10px"></div>');
    const top = Object.entries(st.miss).sort((a, b) => b[1] - a[1]).slice(0, 6);
    $('#resTop').innerHTML = top.length ? 'พลาดบ่อยที่สุด: ' + top.map(([c, n]) => `<b>${esc(dispChar(c))}</b> (${n})`).join(' · ') : 'ไม่พลาดเลย เยี่ยมมาก! 🎉';
    $('#resultScr').hidden = false;
    kb.value = ''; MENU_BUF = '';
    setResHeroPose(win); setResRank(win, acc, wpm); initResTabs(); renderResultMenu(); enterScr($('#resultScr'));
    blurKB(); focusKB();
    return;
  }
  $('#resTitle').textContent = win ? (R.ending === 'true' ? '👑 ตำนานแห่งคีย์บอร์ด!' : 'พิชิตรัน!') : 'แพ้...';
  $('#againBtn').innerHTML = '🔄 เล่นใหม่ <kbd>Enter</kbd>';
  const endN = Object.keys(META.endings || {}).length, EN = win && R.ending && ENDINGS[R.ending];
  $('#resSub').textContent = (EN ? `ฉากจบ "${EN.icon} ${EN.name}" (ปลดล็อก ${endN}/${Object.keys(ENDINGS).length}) · ` : '') + (win ? `โค่น${FOE.name}ได้แล้ว` : `พ่ายให้${FOE.name} ที่ชั้น ${R.at.layer + 1} / ${MAP_LAYERS}`) +
    ` · ความยาก${DIFF[cfg.diff].label} · ${{ th: 'ไทยล้วน', en: 'อังกฤษล้วน', bi: 'สองภาษา' }[cfg.mode]}`;
  $('#resPath').innerHTML = trailHTML();
  $('#resStats').innerHTML =
    stat(`${R.at.layer + 1}/${MAP_LAYERS}`, 'ชั้นที่ไปถึง') + stat(R.cleared, 'ไฟต์ที่ชนะ') +
    stat(wpm, 'WPM เฉลี่ย') + stat(acc.toFixed(1) + '%', 'ความแม่นยำ') + stat(R.maxCombo, 'คอมโบสูงสุด') +
    stat(st.words, 'คำที่โจมตี') + stat(`${st.blocks}/${st.counters}`, 'กัน / สวนกลับ') +
    stat(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'เวลาในไฟต์') +
    stat(`${R.earned}`, 'เหรียญที่หาได้');
  const parts = runShards(win), gain = parts.reduce((a, p) => a + p[1], 0);
  const floorReached = win ? MAP_LAYERS : Math.min(MAP_LAYERS, ((R.at && R.at.layer) || 0) + 1);
  META.shards += gain; META.total += gain; META.runs++; if (win) META.wins++; META.best = Math.max(META.best, floorReached);
  recordCareerStats(wpm, acc, st.words);
  if (win && FOE && FOE.boss) recordBossClear(FOE.id, cfg.diff, secs, wpm);
  saveMeta();
  const rg = $('#resGain'), gainHtml = (gain ? `<span class="shard">+${gain} 💎</span> เศษคริสตัล (${parts.map(p => `${esc(p[0])} +${p[1]}`).join(' · ')})` : 'ยังไม่ได้เศษคริสตัล — ชนะสักไฟต์ก่อนนะ') +
    (R.ending === 'true' ? ' · <span class="shard">👑 โบนัสฉากจบแท้ +40 💎</span>' : '') + ` · มีทั้งหมด <span class="shard">${META.shards} 💎</span>` +
    (R.revived ? ' · 🪽 ใช้ขนนกฟีนิกซ์แล้ว' : '');
  rg.dataset.base = gainHtml; rg.innerHTML = gainHtml;
  $('#resUps').innerHTML = (R.ups.length ? R.ups.map(esc).join(' · ') : '—') +
    (R.bought.length ? `<br>ซื้อจากร้าน: ${R.bought.map(esc).join(' · ')}` : '');
  const langs = cfg.mode === 'bi' ? ['th', 'en'] : [cfg.mode];
  $('#resKb').innerHTML = langs.map(l => heatmap(l === 'th' ? KB_TH : KB_EN, st.miss)).join('<div style="height:10px"></div>');
  const top = Object.entries(st.miss).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('#resTop').innerHTML = top.length
    ? 'พลาดบ่อยที่สุด: ' + top.map(([c, n]) => `<b>${esc(dispChar(c))}</b> (${n})`).join(' · ')
    : 'ไม่พลาดเลย เยี่ยมมาก! 🎉';
  $('#resultScr').hidden = false;
  kb.value = ''; MENU_BUF = '';
  setResHeroPose(win); setResRank(win, acc, wpm); initResTabs(); renderResultMenu(); enterScr($('#resultScr'));
  blurKB(); focusKB();
}

/* ---------- ศาลเจ้า (พิมพ์เพื่ออัปเกรดถาวร) ---------- */
let MT = null, MENU_BUF = '';
const metaLang = () => cfg.mode === 'en' ? 'en' : 'th';
function renderMetaBar() {
  const n = Object.keys(META.endings || {}).length;
  const bcN = Object.keys(META.bossClears || {}).length;
  $('#startMeta').innerHTML = `<span class="shard">💎 <b>${META.shards}</b></span>` + (META.runs
    ? `<span>เล่น <b>${META.runs}</b> รัน</span><span>พิชิต <b>${META.wins}</b></span><span>ไกลสุด <b>${META.best}</b> ชั้น</span>` +
      (n ? `<span>ฉากจบ <b>${n}/${Object.keys(ENDINGS).length}</b></span>` : '')
    : META.endless ? '' : '<span>ยังไม่เคยเล่น — ลุยรันแรกเลย!</span>') + (META.endless ? `<span>♾ ไกลสุด <b>${META.endless}</b> ด่าน</span>` : '') +
    (META.bestWpm ? `<span>⚡ <b>${META.bestWpm}</b> WPM</span>` : '') +
    (bcN ? `<span>👑 บอส <b>${bcN}/${BOSS_IDS.length + 1}</b></span>` : '') +
    (META.pvp && META.pvp.played ? `<span>⚔ PvP <b>${META.pvp.wins}/${META.pvp.played}</b></span>` : '') +
    `<button type="button" class="ts-chip" id="storyChip" title="เปิดโรงฉายเนื้อเรื่อง 4 องก์">📖 เนื้อเรื่อง</button>`;
  const sc = $('#storyChip');
  if (sc) sc.onclick = showStoryTheater;
  updateContinueBtn();
  renderMenu();
}
function showMeta() {
  const back = phase;
  phase = 'meta';
  updatePauseBtn();
  const L = metaLang();
  const dual = (obj, kind) => ({ w: makeWord(obj[L], L, kind), ws: Object.entries(obj).map(([l, t]) => makeWord(t, l, kind)) });
  MT = { buf: '', back, opts: PERKS.map(p => ({ p, ...dual(p.w, 'perk') })), exit: dual(META_EXIT, 'exit'), reset: dual(META_RESET, 'exit'), adapt: null, armed: 0 };
  $('#metaSub').textContent = `เล่นมาแล้ว ${META.runs} รัน · พิชิต ${META.wins} · ได้เศษคริสตัลรวม ${META.total} 💎`;
  const mw = $('#metaWeak');
  if (mw) {
    const wk = topWeakKeys(cfg.mode, 6, true);
    if (wk.length) {
      mw.hidden = false;
      MT.adapt = dual({ th: 'ซ้อม', en: 'drill' }, 'exit');
      mw.innerHTML = `<span>🎯 แป้นที่พลาดสะสม: ${wk.map(([c, n]) => `<b>${esc(dispChar(c))}</b> (${n})`).join(' · ')}</span><button type="button" id="metaAdaptBtn">ฝึกเจาะจง <span class="w"></span></button>`;
      $('#metaAdaptBtn').onclick = () => { $('#metaScr').hidden = true; startAdaptiveTraining(); };
    } else mw.hidden = true;
  }
  $('#metaCards').innerHTML = MT.opts.map((o, i) => `<button class="upc" data-i="${i}"><div class="ic">${o.p.icon}</div><div class="nm">${esc(o.p.name)}</div>` +
    `<div class="lv"></div><div class="ds">${esc(o.p.desc)}</div><div class="pr"></div><div class="w"></div></button>`).join('');
  $('#metaAct').innerHTML = `<button class="upc" data-a="exit"><div class="nm">⛩ กลับ</div><div class="w"></div></button>` +
    `<button class="upc reset" data-a="reset"><div class="nm">🗑 ล้างข้อมูลทั้งหมด</div><div class="ds" id="metaResetTip">เศษคริสตัล อัปเกรด สถิติ และเซฟ</div><div class="w"></div></button>`;
  $('#metaCards').querySelectorAll('.upc').forEach(b => b.onclick = () => metaDo(MT.opts[+b.dataset.i]));
  $('#metaAct [data-a=exit]').onclick = () => metaDo(MT.exit);
  $('#metaAct [data-a=reset]').onclick = () => metaDo(MT.reset);
  $('#startScr').hidden = true; $('#resultScr').hidden = true; $('#metaScr').hidden = false;
  enterScr($('#metaScr'));
  kb.value = ''; renderMeta(); blurKB(); focusKB();
}
const metaOpen = () => MT.opts.filter(o => lv(o.p.id) < o.p.max).concat(MT.exit, MT.reset, MT.adapt ? [MT.adapt] : []);
function renderMeta() {
  $('#metaShards').textContent = `💎 ${META.shards}`;
  $('#metaCards').querySelectorAll('.upc').forEach((el, i) => {
    const o = MT.opts[i], l = lv(o.p.id), full = l >= o.p.max, c = perkCost(o.p, l);
    const mOk = o.ws.some(w => match(MT.buf, w).ok), dBuf = match(MT.buf, o.w).ok ? MT.buf : '';
    el.querySelector('.lv').innerHTML = Array.from({ length: o.p.max }, (_, k) => `<i class="${k < l ? 'on' : ''}"></i>`).join('');
    el.querySelector('.pr').textContent = full ? 'เต็มแล้ว ✓' : `💎 ${c}`;
    el.querySelector('.w').innerHTML = wordHTML(o.w, full ? '' : dBuf);
    el.classList.toggle('max', full); el.classList.toggle('poor', !full && META.shards < c);
    el.classList.toggle('off', (MT.buf !== '' && !mOk) || full);
    el.classList.toggle('lock', MT.buf !== '' && mOk && !full);
  });
  [['exit', MT.exit], ['reset', MT.reset]].forEach(([a, o]) => {
    const ex = $(`#metaAct [data-a=${a}]`), mOk = o.ws.some(w => match(MT.buf, w).ok);
    ex.querySelector('.w').innerHTML = wordHTML(o.w, match(MT.buf, o.w).ok ? MT.buf : '');
    ex.classList.toggle('off', MT.buf !== '' && !mOk); ex.classList.toggle('lock', MT.buf !== '' && mOk);
  });
  if (MT.adapt) {
    const ab = $('#metaAdaptBtn'), mOk = MT.adapt.ws.some(w => match(MT.buf, w).ok);
    if (ab) {
      const wEl = ab.querySelector('.w');
      if (wEl) wEl.innerHTML = wordHTML(MT.adapt.w, match(MT.buf, MT.adapt.w).ok ? MT.buf : '');
      ab.classList.toggle('off', MT.buf !== '' && !mOk);
      ab.classList.toggle('lock', MT.buf !== '' && mOk);
    }
  }
  const armed = MT.armed && performance.now() - MT.armed < 5000;
  $('#metaAct [data-a=reset]').classList.toggle('armed', !!armed);
  $('#metaResetTip').textContent = armed ? `⚠ ลบถาวร! พิมพ์ ${MT.reset.w.text} อีกครั้งภายใน 5 วิเพื่อยืนยัน` : 'เศษคริสตัล อัปเกรด สถิติ และเซฟ';
}
function metaInput() {
  const v = kb.value.replace(/[`~_\s]/g, '');
  const ok = metaOpen().filter(o => o.ws.some(w => match(v, w).ok));
  if (v === '' || ok.length) {
    if ([...v].length > [...MT.buf].length) SFX.tick([...v].length);
    MT.buf = v; kb.value = v;
    const done = ok.find(o => o.ws.some(w => match(v, w).full));
    if (done) metaDo(done); else renderMeta();
    return;
  }
  const prevWs = metaOpen().flatMap(o => o.ws).filter(w => match(MT.buf, w).ok);
  kb.value = MT.buf;
  if (checkLayoutMismatch(v, MT.buf, prevWs)) return;
  SFX.err(); anim($('#metaCards'), 'err', 230);
}
function metaDo(o) {
  if (phase !== 'meta') return;
  MT.buf = ''; kb.value = '';
  if (o === MT.exit) {
    $('#metaScr').hidden = true; phase = MT.back;
    (phase === 'result' ? $('#resultScr') : $('#startScr')).hidden = false;
    if (phase === 'result') { const rg = $('#resGain'); rg.innerHTML = (rg.dataset.base || rg.innerHTML) + ` → เหลือ <span class="shard">${META.shards} 💎</span>`; }
    renderMetaBar(); blurKB(); focusKB(); return;
  }
  if (o === MT.adapt) {
    $('#metaScr').hidden = true; SFX.uiOk(); startAdaptiveTraining(); return;
  }
  if (o === MT.reset) {
    if (!MT.armed || performance.now() - MT.armed > 5000) {
      MT.armed = performance.now(); SFX.err(); anim($('#metaAct [data-a=reset]'), 'err', 230);
      setTimeout(() => phase === 'meta' && renderMeta(), 5100);
      return renderMeta();
    }
    resetAllProgress(); return;
  }
  const l = lv(o.p.id);
  if (l >= o.p.max) return renderMeta();
  const c = perkCost(o.p, l);
  if (META.shards < c) { SFX.err(); anim($('#metaCards'), 'err', 230); toast('เศษคริสตัลไม่พอ'); return renderMeta(); }
  META.shards -= c; META.lv[o.p.id] = l + 1; saveMeta();
  [660, 990, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.12), i * 70));
  renderMeta();
}
// ล้างความคืบหน้าทั้งหมด (เศษคริสตัล/อัปเกรด/สถิติ/ฉากจบ/เซฟรัน/ฝึกซ้อม/ทัวร์) แต่ไม่แตะการตั้งค่าอื่น แล้วโหลดหน้าใหม่
function resetAllProgress() {
  try { [META_KEY, SAVE_KEY, TUT_KEY, TOUR_KEY, ASK_KEY].forEach(k => localStorage.removeItem(k)); } catch (e) {}
  location.reload();
}
// เมนู/หน้าสรุป: พิมพ์คำของเมนูเพื่อเลือก (ทั้งไทยและอังกฤษ แสดงตามภาษาที่เลือก)
let HELP = false;
const MENU = () => {
  const list = [
    { id: 'start', w: { th: 'เริ่ม', en: 'go' }, fn: startGame, in: ['menu'] },
    { id: 'practice', w: { th: 'ฝึก', en: 'train' }, fn: startPractice, in: ['menu'] },
    { id: 'endless', w: { th: 'ไม่จบ', en: 'endless' }, fn: startEndless, in: ['menu'] },
    { id: 'boss', w: { th: 'บอส', en: 'boss' }, fn: showBossSelect, in: ['menu'] },
    { id: 'shrine', w: META_OPEN, fn: showMeta, in: ['menu', 'result'] },
    { id: 'duel', w: PVP_OPEN, fn: () => showPvp(), in: ['menu', 'result'] },
    { id: 'help', w: { th: 'วิธีเล่น', en: 'help' }, fn: () => showHelp(true), in: ['menu'] },
  ];
  if (loadRunSnapshot()) list.unshift({ id: 'continue', w: { th: 'ต่อ', en: 'resume' }, fn: continueRun, in: ['menu'] });
  return list;
};
const MENU_BACK = { id: 'back', w: { th: 'กลับ', en: 'back' }, fn: () => showHelp(false) };
const visibleMenuEls = () => [...document.querySelectorAll('#menuList .mi:not([hidden])')];
function menuItems(all) {
  const L = metaLang();
  return (all ? MENU().concat(MENU_BACK) : HELP ? [MENU_BACK] : MENU().filter(m => m.in.includes(phase))).map(m => ({ m,
    ws: Object.entries(m.w).map(([l, t]) => makeWord(t, l, 'open')), disp: makeWord(m.w[L], L, 'open') }));
}
function renderMenu() {
  if (phase !== 'menu') return;
  const live = menuItems().map(i => i.m.id);
  menuItems(true).forEach(it => {   // every button gets its word in the current language; only live ones react to typing
    const el = $(`#startScr .mi[data-m=${it.m.id}]`); if (!el) return;
    const ok = live.includes(it.m.id) && it.ws.some(w => match(MENU_BUF, w).ok);
    const h = wordHTML(it.disp, match(MENU_BUF, it.disp).ok ? MENU_BUF : '');
    el.querySelector('.w').innerHTML = MENU_BUF ? h : h.replace('class="next"', 'class="rest"');   // no cursor until typing starts
    el.classList.toggle('off', MENU_BUF !== '' && live.includes(it.m.id) && !ok); el.classList.toggle('lock', MENU_BUF !== '' && ok);
  });
  menuSel(Math.min(MSEL, Math.max(0, visibleMenuEls().length - 1)));
}
function menuInput() {
  const v = kb.value.replace(/[`~_\s]/g, ''), its = menuItems();
  const done = v && its.find(i => i.ws.some(w => match(v, w).full));
  if (done) { kb.value = ''; MENU_BUF = ''; renderMenu(); return done.m.fn(); }
  if (its.some(i => i.ws.some(w => match(v, w).ok))) {
    if ([...v].length > [...MENU_BUF].length) SFX.tick([...v].length);
    MENU_BUF = v;
  } else {
    const prevWs = its.flatMap(i => i.ws).filter(w => match(MENU_BUF, w).ok);
    kb.value = ''; MENU_BUF = '';
    if (v && phase === 'menu' && !checkLayoutMismatch(v, '', prevWs)) { SFX.err(); anim($('#menuList'), 'err', 230); }
  }
  renderMenu();
}
let MSEL = 0;   // เมนูที่เลือกด้วยลูกศร
function menuSel(i) {
  const els = visibleMenuEls();
  if (!els.length) return;
  MSEL = (i + els.length) % els.length;
  document.querySelectorAll('#menuList .mi').forEach(el => el.classList.remove('sel'));
  els[MSEL].classList.add('sel');
}
function menuGo() {
  const els = visibleMenuEls(), cur = els[MSEL];
  if (!cur) return;
  const it = MENU().find(m => m.id === cur.dataset.m);
  if (it) { SFX.tick(); it.fn(); }
}
function showHelp(on) {
  HELP = on; MENU_BUF = ''; kb.value = '';
  $('#startScr').classList.toggle('helpOn', on); $('#helpBox').hidden = !on;
  renderMenu(); blurKB(); focusKB();
}
// ไอรินบนหน้าเมนู: ยืนหายใจ ฟันเป็นระยะ ทุกรอบที่ 3 โพสท่าชนะ (เรียกจาก main loop เฉพาะตอนอยู่หน้าเมนู)
const HERO = { id: 'airin', st: 'idle', t: 0, n: 0, last: 0, cv: $('#heroCv') };
function tickHeroPreview(now) {
  if ($('#startScr').hidden || $('#startScr').classList.contains('art') || HELP || now - HERO.last < 33) return;
  HERO.id = cfg.hero || 'airin';
  const hs = heroArtSet(HERO.id);
  if (!hs.on) return;
  const dt = Math.min(.1, (now - (HERO.last || now)) / 1000); HERO.last = now;
  HERO.t += dt;
  if (HERO.st === 'idle' && HERO.t > 3.4) { HERO.n++; HERO.st = HERO.n % 3 ? 'attack' : 'win'; HERO.t = 0; }
  else if (HERO.st === 'attack' && HERO.t > .6) { HERO.st = 'idle'; HERO.t = 0; }
  else if (HERO.st === 'win' && HERO.t > 2.4) { HERO.st = 'idle'; HERO.t = 0; }
  const im = hs.art[airinFrame(HERO)], c = HERO.cv, x = c.getContext('2d');
  if (!im || !im.naturalWidth) return;
  if (c.width !== im.naturalWidth) { c.width = im.naturalWidth; c.height = im.naturalHeight; }
  x.imageSmoothingEnabled = false; x.clearRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
}
document.querySelectorAll('#menuList .mi').forEach(el => el.addEventListener('mouseenter', () => {
  const idx = visibleMenuEls().indexOf(el);
  if (idx >= 0) menuSel(idx);
}));
(() => {   // ฉากหลังเมือง + ตัวอักษรนีออนลอยขึ้น
  const x = $('#titleBg').getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(BG, 0, 0);
  // AI-painted backdrop (art/title-bg.jpg, Nano Banana); the code-drawn city stays as the fallback
  const art = new Image();
  art.onload = () => { $('#titleArt').style.backgroundImage = `url(${art.src})`; $('#titleArt').classList.add('on'); };
  art.src = 'art/title-bg.jpg';
  // AI-painted hero key art (art/title-airin.png or art/title-phimphon.png); pixel frames stay as the fallback
  const hero = $('#heroArt');
  const h0 = HEROES[cfg.hero] || HEROES.airin;
  hero.onload = () => $('#startScr').classList.add('art');
  hero.dataset.hero = h0.id;
  hero.src = h0.titleArt;
  const G = 'กขคงจดตนบมยรลวศสหอฮAQWERTYZ'.match(/./gu);
  $('#tsFx').innerHTML = Array.from({ length: 14 }, (_, i) =>
    `<span style="left:${(i * 37 + 7) % 100}%;font-size:${14 + (i * 7) % 18}px;animation-duration:${9 + (i * 5) % 9}s;animation-delay:-${(i * 3.1) % 14}s">${G[(i * 5) % G.length]}</span>`).join('');
})();
const dispChar = c => c === ' ' ? 'Space' : (MARK_RE.test(c) ? '◌' + c : c);
function heatmap(L, miss) {
  const rows = L.u.map((r, i) => {
    const u = [...r], s = [...L.s[i]];
    return u.map((c, j) => ({ u: c, s: s[j], n: (miss[c] || 0) + (s[j] && s[j] !== c ? (miss[s[j]] || 0) : 0) }));
  });
  const max = Math.max(1, ...rows.flat().map(k => k.n));
  return '<div class="kb">' + rows.map((r, i) =>
    `<div class="kbrow" style="padding-left:${i * 14}px">` + r.map(k => {
      const a = k.n ? 0.25 + 0.7 * k.n / max : 0;
      return `<div class="key" style="${a ? `background:rgba(248,113,113,${a.toFixed(2)})` : ''}">` +
        `<small>${esc(dispChar(k.s || ''))}</small>${esc(dispChar(k.u))}${k.n ? `<i>${k.n}</i>` : ''}</div>`;
    }).join('') + '</div>').join('') + '</div>';
}

/* ================= โหมด Endless (เมนู "Endless" / พิมพ์ ไม่จบ หรือ endless) =================
   สู้ต่อกันไม่รู้จบ ศัตรูสุ่มและเก่งขึ้นทุกด่าน · ทุก 4 ด่าน = ศัตรูเก่ง · ทุก 5 ด่าน = บอส แล้วแวะร้านเหมียวมิ
   ชนะ = ฟื้นเลือดนิดหน่อย + เลือกอัปเกรด · ตาย = จบ บันทึกด่านไกลสุดใน META.endless */
const ENDLESS_BOSS = 5, ENDLESS_ELITE = 4;
function endlessFoe(w) {
  const sc = w - 1;
  if (w % ENDLESS_BOSS === 0) {
    const k = w / ENDLESS_BOSS - 1;
    // ด่าน 30, 60, ... ส่งบอสสุดท้าย "จักรพรรดิไร้เสียง" ลงมาทดสอบ (ด่าน 5..25 หมุนเวียน 5 บอสหลักครบทุกตัว)
    if (w % 30 === 0) {
      return { nd: { t: 'boss', foe: FINAL_BOSS.id, layer: sc }, foe: { ...FINAL_BOSS, hp: Math.round(FINAL_BOSS.hp * (1 + 0.35 * k)), dmg: FINAL_BOSS.dmg * (1 + 0.1 * k) } };
    }
    if (!R.bossOrder) R.bossOrder = shuffle(BOSS_IDS);
    const bid = R.bossOrder[k % R.bossOrder.length];
    const b = ENEMIES.find(e => e.id === bid);   // หมุนเวียนบอสทั้ง 5 ตัวทุกรอบ 5 ด่าน
    return { nd: { t: 'boss', foe: b.id, layer: sc }, foe: { ...b, hp: Math.round(b.hp * (1 + 0.35 * k)), dmg: b.dmg * (1 + 0.1 * k) } };
  }
  const prev = R.trail.length && R.trail[R.trail.length - 1].foe;
  const base = pick(ENEMIES.filter(e => !e.boss && e.id !== prev)), el = w % ENDLESS_ELITE === 0;
  const affix = el ? pick(Object.values(ELITE_AFFIXES)) : null;
  return { nd: { t: el ? 'elite' : 'fight', foe: base.id, layer: sc },
    foe: { ...base, hp: Math.round(base.hp * (1 + 0.1 * sc) * (el ? 1.25 : 1)), dmg: base.dmg * Math.min(2.2, 1 + 0.05 * sc) * (el ? 1.2 : 1),
      idle: base.idle * Math.max(0.6, 1 - 0.02 * sc) * (el ? 0.9 : 1), elite: el, affix, name: (el ? 'ยอด' : '') + base.name } };
}
let DRAFT = null;
function showEndlessDraft() {
  phase = 'draft';
  const pool = shuffle(ENDLESS_MODS.filter(m => m.id !== R.endlessMod));
  const picks = pool.slice(0, 2);
  DRAFT = {
    buf: '',
    opts: picks.map((m, i) => ({
      mod: m,
      ws: [makeWord(String(i + 1), 'en', 'draft'), makeWord(m.id, 'en', 'draft')],
      disp: makeWord(String(i + 1), 'en', 'draft')
    }))
  };
  $('#draftSub').textContent = `ด่าน ${R.wave + 1}–${R.wave + ENDLESS_BOSS} · พิมพ์ 1 / 2 หรือคลิกการ์ดเพื่อเลือกกฎ (+25 🪙)`;
  $('#draftCards').innerHTML = DRAFT.opts.map((o, i) =>
    `<button type="button" class="upc draft-card" data-i="${i}"><div class="ic">${o.mod.icon}</div><div class="nm">${esc(o.mod.name)}</div>` +
    `<div class="ds">${esc(o.mod.desc)}</div><div class="w"></div></button>`).join('');
  $('#draftCards').querySelectorAll('.draft-card').forEach(b => b.onclick = () => pickEndlessDraft(DRAFT.opts[+b.dataset.i]));
  $('#chScr').hidden = true; $('#pickScr').hidden = true; $('#shopScr').hidden = true;
  $('#draftBox').hidden = false; enterScr($('#draftBox'));
  updatePauseBtn(); saveRunSnapshot('draft'); kb.value = ''; renderDraft(); blurKB(); focusKB();
}
function renderDraft() {
  if (!DRAFT) return;
  $('#draftCards').querySelectorAll('.draft-card').forEach((el, i) => {
    const o = DRAFT.opts[i];
    const ok = o.ws.some(w => match(DRAFT.buf, w).ok);
    const wEl = el.querySelector('.w');
    if (wEl) wEl.innerHTML = wordHTML(o.disp, match(DRAFT.buf, o.disp).ok ? DRAFT.buf : '');
    el.classList.toggle('off', DRAFT.buf !== '' && !ok);
    el.classList.toggle('lock', DRAFT.buf !== '' && ok);
  });
}
function draftInput() {
  if (!DRAFT) return;
  const v = kb.value.replace(/[`~_\s]/g, '');
  const ok = DRAFT.opts.filter(o => o.ws.some(w => match(v, w).ok));
  if (v === '' || ok.length) {
    if ([...v].length > [...DRAFT.buf].length) SFX.tick([...v].length);
    DRAFT.buf = v; kb.value = v;
    const done = ok.find(o => o.ws.some(w => match(v, w).full));
    if (done) pickEndlessDraft(done); else renderDraft();
    return;
  }
  kb.value = DRAFT.buf; SFX.err(); anim($('#draftCards'), 'err', 230);
}
function pickEndlessDraft(o) {
  if (phase !== 'draft' || !o) return;
  DRAFT = null; kb.value = '';
  $('#draftBox').hidden = true;
  R.endlessMod = o.mod.id; R.draftedWave = R.wave + 1;
  R.coins += 25; R.earned += 25;
  SFX.uiOk();
  endlessNext(o.mod);
}
function startEndless() {
  clearSavedRun();
  if (HELP) showHelp(false);
  PAUSED = false; $('#pauseScr').hidden = true;
  R = newRun(); R.endless = true; R.wave = 0; R.shopped = 0; R.endlessMod = null; R.mutators = [];
  $('#startScr').hidden = true; $('#resultScr').hidden = true; $('#shopScr').hidden = true; $('#chScr').hidden = true; SHOP = null;
  ST = null; hideCineUI();
  endlessNext();
}
function endlessNext(pickedMod) {
  if (R.wave && R.wave % ENDLESS_BOSS === 0 && R.shopped !== R.wave) { R.shopped = R.wave; return showShop(); }
  if (!pickedMod && R.wave >= ENDLESS_BOSS && R.wave % ENDLESS_BOSS === 0 && R.draftedWave !== R.wave + 1) {
    return showEndlessDraft();
  }
  R.wave++;
  const newMod = pickedMod || null;
  const { nd, foe } = endlessFoe(R.wave);
  R.at = nd; R.trail.push(nd); FOE = foe;
  $('#chScr').hidden = true; $('#pickScr').hidden = true; $('#shopScr').hidden = true; $('#draftBox').hidden = true;
  startFight();
  if (newMod) banner(`♾ กฎพิเศษด่าน ${R.wave}–${R.wave + ENDLESS_BOSS - 1}`, `${newMod.icon} ${newMod.name} — ${newMod.desc} (+25 🪙)`);
  if (R.wave > 1 && R.wave === META.endless + 1) toast('🏆 ทำลายสถิติเดิมแล้ว!');
}
const again = () => (R && R.bossMode ? () => startBossChallenge(R.bossId) : R && R.endless ? startEndless : () => startRun(true))();
function showEndlessResult() {
  const st = R.stats, min = Math.max(1 / 60, R.time / 60000);
  const wpm = Math.round(st.correct / 5 / min);
  const acc = st.correct + st.errors ? (st.correct / (st.correct + st.errors) * 100) : 100;
  const secs = Math.round(R.time / 1000), prev = META.endless || 0, rec = R.cleared > prev;
  const emod = activeEndlessMod();
  $('#resultScr').classList.toggle('win', rec);
  $('#resultScr').classList.toggle('lose', !rec);
  $('#resTitle').textContent = rec ? '♾ สถิติใหม่!' : '♾ จบ Endless';
  $('#resSub').textContent = `พ่ายให้${FOE.name} ที่ด่าน ${R.wave}` + (emod ? ` (${emod.icon} ${emod.name})` : '') + (rec ? (prev ? ` · ทำลายสถิติเดิม ${prev} ด่าน` : '') : ` · สถิติ ${prev} ด่าน`) +
    ` · ความยาก${DIFF[cfg.diff].label} · ${{ th: 'ไทยล้วน', en: 'อังกฤษล้วน', bi: 'สองภาษา' }[cfg.mode]}`;
  $('#resPath').innerHTML = trailHTML();
  const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  $('#resStats').innerHTML =
    stat(R.cleared, 'ด่านที่ผ่าน') + stat(Math.max(prev, R.cleared), 'สถิติสูงสุด') +
    stat(wpm, 'WPM เฉลี่ย') + stat(acc.toFixed(1) + '%', 'ความแม่นยำ') + stat(R.maxCombo, 'คอมโบสูงสุด') +
    stat(st.words, 'คำที่โจมตี') + stat(`${st.blocks}/${st.counters}`, 'กัน / สวนกลับ') +
    stat(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 'เวลาในไฟต์') + stat(`${R.earned}`, 'เหรียญที่หาได้');
  const parts = runShards(false), gain = parts.reduce((a, p) => a + p[1], 0);
  META.shards += gain; META.total += gain; META.endless = Math.max(prev, R.cleared);
  META.endlessByDiff = META.endlessByDiff || {};
  META.endlessByDiff[cfg.diff] = Math.max(META.endlessByDiff[cfg.diff] || 0, R.cleared);
  recordCareerStats(wpm, acc, st.words);
  saveMeta();
  const rg = $('#resGain'), gainHtml = (gain ? `<span class="shard">+${gain} 💎</span> เศษคริสตัล (${parts.map(p => `${esc(p[0])} +${p[1]}`).join(' · ')})` : 'ยังไม่ได้เศษคริสตัล — ชนะสักด่านก่อนนะ') + ` · มีทั้งหมด <span class="shard">${META.shards} 💎</span>` +
    (R.revived ? ' · 🪽 ใช้ขนนกฟีนิกซ์แล้ว' : '');
  rg.dataset.base = gainHtml; rg.innerHTML = gainHtml;
  $('#resUps').innerHTML = (R.ups.length ? R.ups.map(esc).join(' · ') : '—') + (R.bought.length ? `<br>ซื้อจากร้าน: ${R.bought.map(esc).join(' · ')}` : '');
  const langs = cfg.mode === 'bi' ? ['th', 'en'] : [cfg.mode];
  $('#resKb').innerHTML = langs.map(l => heatmap(l === 'th' ? KB_TH : KB_EN, st.miss)).join('<div style="height:10px"></div>');
  const top = Object.entries(st.miss).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('#resTop').innerHTML = top.length ? 'พลาดบ่อยที่สุด: ' + top.map(([c, n]) => `<b>${esc(dispChar(c))}</b> (${n})`).join(' · ') : 'ไม่พลาดเลย เยี่ยมมาก! 🎉';
  $('#againBtn').innerHTML = '🔄 เล่น Endless ใหม่ <kbd>Enter</kbd>';
  $('#resultScr').hidden = false;
  kb.value = ''; MENU_BUF = '';
  setResHeroPose(rec || R.cleared >= 5); setResRank(rec || R.cleared >= 5, acc, wpm); initResTabs(); renderResultMenu(); enterScr($('#resultScr'));
  blurKB(); focusKB();
}
$('#endlessBtn').onclick = startEndless;

/* ================= โหมดฝึกเจาะจงแป้นพลาดบ่อย (Adaptive Training จาก META.miss) ================= */
const ADAPT_FALLBACK = { th: ['ฆ', 'ธ', 'ศ', 'ฐ', '่', '้'], en: ['q', 'z', 'x', 'p', 'v', 'b'] };
function topWeakKeys(mode = cfg.mode, limit = 6, realOnly = false) {
  const src = META.miss || {};
  const entries = Object.entries(src).filter(([c, n]) => {
    if (n <= 0 || !c || c === ' ') return false;
    if (mode === 'th') return isThai(c);
    if (mode === 'en') return !isThai(c) && /^[a-zA-Z0-9.,!?'";:\-()]$/.test(c);
    return isThai(c) || /^[a-zA-Z0-9.,!?'";:\-()]$/.test(c);
  }).sort((a, b) => b[1] - a[1]).slice(0, limit);
  if (entries.length || realOnly) return entries;
  const fb = mode === 'en' ? ADAPT_FALLBACK.en : mode === 'bi' ? ADAPT_FALLBACK.th.slice(0, 3).concat(ADAPT_FALLBACK.en.slice(0, 3)) : ADAPT_FALLBACK.th;
  return fb.map(c => [c, 0]);
}
function buildAdaptivePool(keys, lang) {
  const keySet = new Set(keys.map(k => lang === 'en' ? k.toLowerCase() : k));
  const out = { s: [], m: [], l: [] };
  const all = { s: new Set(), m: new Set(), l: new Set() };
  for (const cat of Object.values(WORD_BANK[lang])) for (const t of TIERS) cat[t].forEach(w => all[t].add(w));
  for (const b of Object.values(BOSS_WORDS)) for (const t of TIERS) b[lang][t].forEach(w => all[t].add(w));
  for (const t of TIERS) {
    const scored = [...all[t]].map(w => {
      const s = lang === 'en' ? w.toLowerCase() : w;
      let sc = 0;
      for (const ch of s) if (keySet.has(ch)) sc++;
      return { w, sc };
    }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
    const picked = scored.slice(0, 48).map(x => x.w);
    out[t] = picked.length >= 4 ? picked : [...picked, ...WORDS[lang][t].slice(0, 12)];
  }
  return out;
}
function renderAdaptiveCoach() {
  const A = S && S.adaptive;
  if (!A) return;
  const acc = S.stats.correct + S.stats.errors ? Math.round(S.stats.correct / (S.stats.correct + S.stats.errors) * 100) : 100;
  $('#coachStep').textContent = `🎯 ฝึกแป้นที่พลาด ${A.done}/${A.goal}`;
  $('#coachText').innerHTML = (A.fromMeta ? 'คัดคำจากแป้นที่คุณพิมพ์พลาดสะสม: ' : 'ยังไม่พบสถิติพลาด — ฝึกแป้นปราบเซียน: ') +
    A.keys.map(k => `<kbd>${esc(dispChar(k))}</kbd>`).join(' ') + '<br><small>ตัวอักษรสีทองคือแป้นเป้าหมาย · พิมพ์ครบ 12 คำเพื่อลดแต้มพลาดและรับ +5 💎</small>';
  coach(`ทำได้ ${A.done} / ${A.goal} คำ · ความแม่นยำ ${acc}% · โดนแป้นเป้า ${A.targetHits} ครั้ง`, A.done >= A.goal);
}
function startAdaptiveTraining(customKeys) {
  if (HELP) showHelp(false);
  cleanupActiveState();
  PAUSED = false; $('#pauseScr').hidden = true;
  const raw = Array.isArray(customKeys) && customKeys.length
    ? customKeys.map(k => [k, META.miss[k] || 1])
    : topWeakKeys(cfg.mode, 6, false);
  const keys = raw.map(x => x[0]);
  const fromMeta = raw.some(x => x[1] > 0);
  const pool = { th: buildAdaptivePool(keys, 'th'), en: buildAdaptivePool(keys, 'en') };
  const keySet = new Set(keys.flatMap(k => isThai(k) ? [k] : [k.toLowerCase(), k.toUpperCase()]));
  R = newRun(); R.practice = true; R.adaptive = true; R.at = { layer: 0 }; R.trail = [R.at];
  R._adaptive = { keys, keySet, fromMeta, pool, goal: 12, done: 0, miss: 0, targetHits: 0 };
  $('#startScr').hidden = true; $('#resultScr').hidden = true; $('#shopScr').hidden = true; $('#chScr').hidden = true; $('#metaScr').hidden = true;
  SHOP = null; ST = null; hideCineUI();
  FOE = ENEMIES[0];
  startFight();
  S.ult = 0; S.shields = 0;
  $('#wave').textContent = '🎯 ฝึกแป้นที่พลาด'; setText($('#eTag'), 'ADAPTIVE');
  $('#legend').hidden = true; $('#coach').hidden = false;
  const ca = $('#coachAdapt'); if (ca) { ca.textContent = '← ฝึกพื้นฐาน 4 ขั้น'; ca.onclick = startPractice; }
  renderAdaptiveCoach();
}
function adaptiveOnAttack(w) {
  const A = S && S.adaptive;
  if (!A || !S.running) return;
  A.done++;
  for (const ch of w.text) if (A.keySet.has(ch) || A.keySet.has(ch.toLowerCase())) A.targetHits++;
  renderAdaptiveCoach();
  if (A.done >= A.goal) adaptiveFinish();
}
function adaptiveFinish() {
  const A = S && S.adaptive;
  const st = S ? S.stats : { correct: 0, errors: 0 };
  const acc = st.correct + st.errors ? Math.round(st.correct / (st.correct + st.errors) * 100) : 100;
  const mins = Math.max(1 / 60, (S && S.activeTime || 1) / 60);
  const wpm = Math.round(st.correct / 5 / mins);
  // ลดแต้มความผิดพลาดสะสมของแป้นที่เพิ่งฝึกสำเร็จ (ถ้าแม่น ≥ 85%)
  if (A && META.miss && acc >= 85) {
    for (const k of A.keys) {
      if (!META.miss[k]) continue;
      const next = Math.floor(META.miss[k] * 0.5);
      if (next <= 0) delete META.miss[k]; else META.miss[k] = next;
    }
  }
  META.shards += 5; META.total += 5; saveMeta();
  tutStop(); SFX.win();
  showChoice({
    title: '🎯 ฝึกแป้นที่พลาดครบแล้ว!',
    sub: `WPM ${wpm} · ความแม่นยำ ${acc}% · ฝึกแป้นเป้า ${A ? A.targetHits : 0} ครั้ง · รับ +5 💎` + (acc >= 85 ? ' · ลดแต้มพลาดสะสมแล้ว!' : ''),
    lobbyMenu: true,
    opts: [
      { icon: '🎯', name: 'ฝึกแป้นพลาดต่อ', desc: 'สุ่มชุดคำใหม่จากแป้นที่ยังพลาดบ่อย', word: { th: 'ซ้อม', en: 'drill' }, fn: () => startAdaptiveTraining(), end: 1 },
      { icon: '⚔', name: 'เริ่มเกมจริง', desc: 'ลุยแผนที่ 7 ชั้น จนถึงบอส', word: { th: 'เริ่ม', en: 'go' }, fn: () => startRun(false), end: 1 },
      { icon: '🏠', name: 'กลับ Lobby', desc: 'ไปหน้าแรก', word: { th: 'ล็อบบี้', en: 'lobby' }, fn: toMenu, end: 1 }
    ]
  });
}

/* ================= โหมดฝึกซ้อม (เมนู "ฝึกซ้อม" / พิมพ์ ฝึก หรือ train) =================
   ไฟต์จริงกับโจรค้อนคีย์ แต่ไม่มีใครตาย (R.practice) — สอนทีละขั้น: โจมตี → คอมโบ → ป้องกัน → ท่าไม้ตาย
   ศัตรูโจมตีเฉพาะขั้นป้องกัน (S.tut.enemyOn) ชาร์จช้า 4 วิ · ท่าไม้ตายให้เวลา ×2 พลาดคืนเกจ */
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const TUT_KEY = 'typegame.tutDone', TOUR_KEY = 'typegame.tourDone';
const TUT_STEPS = [
  { id: 'attack', focus: ['#words'],
    text: '<b>โจมตี:</b> พิมพ์คำใน <b>ช่องไหนก็ได้</b> จาก 3 ช่องด้านล่าง ไม่ต้องกด Enter — พิมพ์ครบคำ = ตีทันที<br>คำสั้นออกเร็ว คำยาวตีแรงกว่า' },
  { id: 'combo', focus: ['#words', '#combo'],
    text: '<b>คอมโบ:</b> พิมพ์ถูกต่อกันอีก <b>3 คำ</b> โดยไม่ผิดเลย ดาเมจจะคูณขึ้นเรื่อยๆ<br>พิมพ์ผิดตัวเดียว คอมโบหลุดนับใหม่' },
  { id: 'defend', focus: ['#words'],
    text: '<b>ป้องกัน:</b> เดี๋ยวศัตรูจะชาร์จ! พิมพ์คำใน <b>กล่องสีแดง</b> ให้ทันก่อนแถบเต็ม<br>ถ้า<b>เริ่มพิมพ์</b>ตอนแถบเป็น <b>สีทอง</b> แล้วพิมพ์จบทัน จะสวนกลับ — คำโจมตีถัดไปแรง ×2 (พิมพ์รอไว้ก่อน = แค่กัน)' },
  { id: 'ult', focus: ['#ultBtn'],
    text: '<b>ท่าไม้ตาย:</b> เกจเต็มแล้ว! กด <kbd>Tab</kbd> แล้วพิมพ์ประโยคให้จบก่อนหมดเวลา<br>(ตอนฝึกให้เวลาเพิ่ม 2 เท่า)' }
];
function clearFocus() { document.querySelectorAll('.tut-focus').forEach(el => el.classList.remove('tut-focus')); }
function setFocus(sels) { clearFocus(); sels.forEach(s => $(s) && $(s).classList.add('tut-focus')); }
function coach(prog, ok) { $('#coachProg').innerHTML = prog || ''; $('#coach').classList.toggle('ok', !!ok); }

function startPractice() {
  if (HELP) showHelp(false);
  PAUSED = false; $('#pauseScr').hidden = true;
  R = newRun(); R.practice = true; R.adaptive = false; R.mutators = []; R.at = { layer: 0 }; R.trail = [R.at];
  $('#startScr').hidden = true; $('#resultScr').hidden = true; $('#shopScr').hidden = true; $('#chScr').hidden = true; SHOP = null;
  ST = null; hideCineUI();
  FOE = ENEMIES[0];
  startFight();
  S.ult = 0; S.shields = 0;
  $('#wave').textContent = '🎓 โหมดฝึกซ้อม'; setText($('#eTag'), 'ฝึก');
  S.tut = { i: -1, id: '', n: 0, enemyOn: false, busy: false };
  $('#legend').hidden = true; $('#coach').hidden = false;
  const ca = $('#coachAdapt'); if (ca) { ca.textContent = '🎯 ฝึกแป้นที่พลาด'; ca.onclick = () => startAdaptiveTraining(); }
  tutNext();
}
function tutNext() {
  const T = S.tut; T.i++; T.n = 0; T.busy = false; T.enemyOn = false;
  if (T.i >= TUT_STEPS.length) return tutFinish();
  const st = TUT_STEPS[T.i]; T.id = st.id;
  S.ehp = S.emax;
  $('#coachStep').textContent = `ฝึกซ้อม ${T.i + 1}/${TUT_STEPS.length}`;
  $('#coachText').innerHTML = st.text;
  setFocus(st.focus); coach('');
  if (st.id === 'combo') coach('ทำได้ 0 / 3');
  if (st.id === 'defend') { coach('เตรียมตัว...'); tutCharge(2); }
  if (st.id === 'ult') { S.ult = 100; coach('กด <kbd>Tab</kbd> ได้เลย'); }
}
function tutCharge(delay) { const e = S.enemy; e.state = 'idle'; e.t = delay; S.tut.enemyOn = true; }
function tutPass(msg) {
  const T = S.tut; if (T.busy) return;
  T.busy = true; T.enemyOn = false; clearFocus(); coach('✓ ' + msg, true);
  setTimeout(() => { if (S.tut === T && S.running) tutNext(); }, 1500);
}
function tutEvent(ev) {
  const T = S && S.tut; if (!T || T.busy) return;
  if (T.id === 'attack' && ev === 'attack') tutPass('เยี่ยม! แค่นี้ก็ตีได้แล้ว');
  else if (T.id === 'combo') {
    if (ev === 'attack') { T.n++; coach(`ทำได้ ${T.n} / 3`); if (T.n >= 3) tutPass(`คอมโบ ${S.combo}! ดาเมจ ×${comboMult().toFixed(1)}`); }
    else if (ev === 'mistake' && T.n) { T.n = 0; coach('พิมพ์ผิด คอมโบหลุด — เริ่มนับใหม่ 0 / 3'); }
  }
  else if (T.id === 'defend') {
    if (ev === 'charge') { setFocus(['#defBox']); coach('พิมพ์คำในกล่องแดง!'); }
    else if (ev === 'block') tutPass('กันได้! (ครั้งหน้าลองรอแถบเป็นสีทองแล้วค่อยเริ่มพิมพ์ให้ไว จะสวนกลับ)');
    else if (ev === 'counter') tutPass('สวนกลับ! คำโจมตีต่อไปแรง ×2');
    else if (ev === 'hurt') { setFocus(['#words']); coach('ไม่ทัน! ลองอีกครั้ง — พิมพ์คำในกล่องแดงทันทีที่มันขึ้น'); tutCharge(1.5); }
  }
  else if (T.id === 'ult') {
    if (ev === 'ultStart') { setFocus(['#ultBox']); coach('พิมพ์ประโยคให้จบ' + (S.ultWord && S.ultWord.text.includes(' ') ? ' (มีเว้นวรรคด้วย)' : '')); }
    else if (ev === 'ultFail') { S.ult = 100; setFocus(['#ultBtn']); coach('หมดเวลา! เกจคืนให้แล้ว กด <kbd>Tab</kbd> ลองใหม่'); }
    else if (ev === 'ult') tutPass('ท่าไม้ตายเข้าเต็มๆ!');
  }
}
function tutStop() {
  if (S) { S.running = false; S.tut = null; S.adaptive = null; S.def = null; }
  if (R) R.adaptive = false;
  clearFocus(); E.classList.remove('charging'); play(FIG.E, 'idle');
  $('#coach').hidden = true; $('#defBox').hidden = true; $('#ultBox').hidden = true; $('#mechBar').hidden = true; $('#legend').hidden = false;
}
function toMenu() {
  if (HELP) showHelp(false);
  cleanupActiveState();
  phase = 'menu'; MENU_BUF = ''; kb.value = '';
  if (R) R.hero = cfg.hero;
  applyHeroUI();
  $('#startScr').hidden = false;
  enterScr($('#startScr'));
  MSEL = 0;
  renderMetaBar(); renderMenu(); updatePauseBtn(); blurKB(); focusKB();
}
function tutFinish() {
  tutStop(); lsSet(TUT_KEY, '1'); $('#practiceNew').hidden = true; SFX.win();
  showChoice({ title: '🎓 ฝึกครบแล้ว!', sub: 'พิมพ์คำ = ตี · กล่องแดง = กัน · Tab = ท่าไม้ตาย · Esc = หยุด — พิมพ์คำใต้การ์ดเพื่อเลือก', lobbyMenu: true, opts: [
    { icon: '⚔', name: 'เริ่มเกมจริง', desc: 'ลุยแผนที่ 7 ชั้น จนถึงบอส', word: { th: 'เริ่ม', en: 'go' }, fn: () => startRun(false), end: 1 },
    { icon: '🎯', name: 'ฝึกแป้นที่พลาด', desc: 'คัดคำเฉพาะแป้นที่คุณพลาดบ่อย', word: { th: 'แป้น', en: 'drill' }, fn: () => startAdaptiveTraining(), end: 1 },
    { icon: '🔁', name: 'ฝึกอีกรอบ', desc: 'ทวนทั้ง 4 ขั้นอีกครั้ง', word: { th: 'ซ้อม', en: 'again' }, fn: startPractice, end: 1 },
    { icon: '🏠', name: 'กลับ Lobby', desc: 'ไปหน้าแรก', word: { th: 'ล็อบบี้', en: 'lobby' }, fn: toMenu, end: 1 }] });
}
function tutQuit() { if (S && (S.tut || S.adaptive)) { tutStop(); toMenu(); } }
// กด "เริ่มเกม" ครั้งแรก (ยังไม่เคยฝึกครบ) → ถามก่อนว่าจะฝึกซ้อมไหม · เลือก "ไม่ต้องถามอีก" ได้
const ASK_KEY = 'typegame.askPractice';
function startGame() {
  if (lsGet(TUT_KEY) || lsGet(ASK_KEY) || navigator.webdriver) return startRun();
  if (HELP) showHelp(false);
  $('#startScr').hidden = true; $('#resultScr').hidden = true;
  showChoice({ title: '🎓 ฝึกซ้อมก่อนไหม?', sub: 'มือใหม่แนะนำให้ฝึก 4 ขั้นสั้นๆ ก่อน (ไม่มีใครตาย) — พิมพ์คำใต้การ์ดเพื่อเลือก', lobbyMenu: true, opts: [
    { icon: '🥋', name: 'ฝึกซ้อมก่อน', desc: 'โจมตี → คอมโบ → ป้องกัน → ท่าไม้ตาย แล้วค่อยเข้าเกมจริง', word: { th: 'ฝึก', en: 'train' }, fn: startPractice, end: 1 },
    { icon: '⚔', name: 'เล่นเลย', desc: 'ลุยแผนที่ 7 ชั้นทันที (ครั้งหน้าจะถามอีก)', word: { th: 'เริ่ม', en: 'go' }, fn: startRun, end: 1 },
    { icon: '🚫', name: 'เล่นเลย ไม่ต้องถามอีก', desc: 'ยังเข้าฝึกซ้อมได้จากเมนูหน้าแรก', word: { th: 'ลุย', en: 'skip' }, fn: () => { lsSet(ASK_KEY, '1'); startRun(); }, end: 1 }] });
}
$('#skipTut').onclick = tutQuit;
$('#practiceBtn').onclick = startPractice;
if (lsGet(TUT_KEY)) $('#practiceNew').hidden = true;

/* ================= แนะนำหน้าจอ (ไฟต์จริงครั้งแรก หรือกด ? ระหว่างไฟต์) =================
   หยุดเกมไว้ (S.tour) แล้วไฮไลต์ทีละจุด · กล่องกัน/คอมโบ/เกจไม้ตายแสดงตัวอย่างชั่วคราวแล้วคืนค่าเดิม
   Enter/→ ถัดไป · ← ย้อน · Esc ข้าม · ไม่เปิดเองเมื่อรันผ่านเครื่องมือทดสอบ (navigator.webdriver) */
const TOUR = [  // สั้นไว้ 5 ขั้น: คนลองเล่นมีเวลาไม่กี่นาที (คอมโบ/Stamina มีป้ายในไฟต์อยู่แล้ว)
  { sel: '#hud', title: 'เลือดเรา vs ศัตรู', text: '<b>เขียวซ้าย</b> = เลือดเรา ถ้าหมดคือแพ้ (ต่อเนื่องทั้งรัน) · <b>แดงขวา</b> = ศัตรู ตีให้หมดเพื่อชนะ · ตรงกลางคือชั้น (7 ชั้น ชั้นสุดท้ายคือบอส)' },
  { sel: '#words', title: 'พิมพ์คำ = โจมตี', text: 'มี 3 ช่อง <b>พิมพ์คำในช่องไหนก็ได้</b> ไม่ต้องกด Enter พิมพ์ครบคำ = ตีทันที<br>⚡ คำสั้นตีเร็ว · 🔥 คำยาวตีแรง · พิมพ์ถูกต่อกันได้คอมโบ' },
  { sel: '#defBox', title: 'กล่องป้องกัน', text: 'เมื่อศัตรูชาร์จ กล่องแดงจะเด้งขึ้น <b>รีบพิมพ์คำในกล่องนี้</b> ก่อนแถบเต็ม<br><b>เริ่มพิมพ์</b>ตอนแถบถึงช่วง <b>สีทอง</b> แล้วจบทัน = สวนกลับ คำโจมตีถัดไปแรง ×2',
    demo() { const l = cfg.mode === 'en' ? 'en' : 'th'; S.def = makeWord(DEF[l][0], l, 'def'); S.enemy.charge = S.enemy.chargeMax * .62; E.classList.add('charging'); } },
  { sel: '#ultBtn', title: 'ท่าไม้ตาย', text: () => IS_TOUCH ? 'เกจเต็มเมื่อตีและกันได้ พอเรืองแสงให้ <b>แตะแถบท่าไม้ตาย</b> แล้วพิมพ์ประโยคให้จบทันเวลา' : 'เกจเต็มเมื่อตีและกันได้ พอเรืองแสงให้กด <kbd>Tab</kbd> แล้วพิมพ์ประโยคให้จบทันเวลา', demo() { S.ult = 100; } },
  { sel: null, title: 'พร้อมแล้ว!', text: () => (cfg.mode === 'en' ? 'ตั้งแป้นพิมพ์เป็น <b>ภาษาอังกฤษ</b>' : cfg.mode === 'th' ? 'ตั้งแป้นพิมพ์เป็น <b>ภาษาไทย</b>' : IS_TOUCH ? 'โหมดสองภาษา: สลับภาษาด้วยปุ่ม <b>🌐</b> บนแป้นพิมพ์' : 'โหมดสองภาษา: สลับแป้นด้วย <kbd>~</kbd> หรือ <kbd>Alt+Shift</kbd>') + ' แล้วกด <b>เริ่ม</b> ได้เลย<br>' + (IS_TOUCH ? 'ปุ่ม <b>⏸</b> หยุดเกม · ปุ่ม <b>⌨</b> เปิด/ปิดแป้นพิมพ์' : '<kbd>Esc</kbd> หยุดเกม · ปุ่ม <b>?</b> มุมขวาบนเปิดคำแนะนำนี้อีกครั้ง') }
];
let tourI = 0, tourSnap = null;
function startTour() {
  if (phase !== 'fight' || !S || !S.running || S.tour || S.tut || S.adaptive || R.pvp) return;
  if (PAUSED) setPause(false);
  S.tour = true; tourI = 0;
  tourSnap = { def: S.def, combo: S.combo, ult: S.ult, charge: S.enemy.charge, charging: E.classList.contains('charging') };
  S.buf = ''; kb.value = ''; blurKB();
  $('#tourBlock').hidden = $('#tourHole').hidden = $('#tourTip').hidden = false;
  $('#tourDots').innerHTML = TOUR.map(() => '<i></i>').join('');
  showTourStep();
}
function tourRestore() {
  const t = tourSnap; S.def = t.def; S.combo = t.combo; S.ult = t.ult; S.enemy.charge = t.charge;
  E.classList.toggle('charging', !!t.charging);
}
function showTourStep() {
  tourRestore();
  const st = TOUR[tourI];
  if (st.demo) st.demo();
  renderWords(); renderHUD();
  $('#tourNum').textContent = `แนะนำหน้าจอ ${tourI + 1}/${TOUR.length}`;
  $('#tourTitle').textContent = st.title;
  $('#tourText').innerHTML = typeof st.text === 'function' ? st.text() : st.text;
  $('#tourBack').style.visibility = tourI ? 'visible' : 'hidden';
  $('#tourNext').innerHTML = tourI === TOUR.length - 1 ? 'เริ่ม! <kbd>Enter</kbd>' : 'ถัดไป <kbd>Enter</kbd>';
  $('#tourDots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === tourI));
  placeTour();
}
function placeTour() {
  if (!S || !S.tour) return;
  const st = TOUR[tourI], hole = $('#tourHole'), tip = $('#tourTip');
  const el = st.sel && $(st.sel), r = el && el.getBoundingClientRect();
  const W = innerWidth, H = innerHeight, pad = 8;
  if (!r || !r.width) {   // ไม่มีเป้า (หรือถูกซ่อนบนจอเล็ก) → กล่องกลางจอ
    Object.assign(hole.style, { left: W / 2 + 'px', top: H / 2 + 'px', width: '0px', height: '0px' });
    tip.style.left = (W - tip.offsetWidth) / 2 + 'px'; tip.style.top = (H - tip.offsetHeight) / 2 + 'px';
    return;
  }
  Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
  const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 18;
  let top = r.bottom + pad + gap;
  if (top + th > H - 10) top = r.top - pad - gap - th;   // ข้างล่างไม่พอ → ไว้ข้างบน
  top = Math.max(10, Math.min(H - th - 10, top));
  tip.style.top = top + 'px'; tip.style.left = Math.max(16, Math.min(W - tw - 16, r.left + r.width / 2 - tw / 2)) + 'px';
}
function tourGo(d) {
  const n = tourI + d;
  if (n < 0) return;
  if (n >= TOUR.length) return endTour();
  tourI = n; showTourStep();
}
function endTour() {
  if (!S || !S.tour) return;
  tourRestore(); S.tour = false; tourSnap = null;
  $('#tourBlock').hidden = $('#tourHole').hidden = $('#tourTip').hidden = true;
  lsSet(TOUR_KEY, '1');
  if (!S.stats.correct && !S.stats.words && !S.stats.errors) { S.activeTime = 0; S.stats.start = performance.now(); }   // ไม่นับเวลาที่อ่านคำแนะนำ
  if (S.introT > 0) triggerSlotPopIn();
  if (S.pendingBanner) { const [bt, bs] = S.pendingBanner; S.pendingBanner = null; banner(bt, bs); }
  if (S.pendingToast) { const pt = S.pendingToast; S.pendingToast = null; toast(pt); }
  renderWords(); focusKB(true);
}
$('#tourNext').onclick = () => tourGo(1);
$('#tourBack').onclick = () => tourGo(-1);
$('#tourSkip').onclick = endTour;
$('#tourBtn').onclick = startTour;
addEventListener('resize', placeTour);
// ผูกที่ window แบบ capture ให้ทำงานก่อน handler ของเกม (Enter ที่กดเริ่มจะไม่ไปข้ามขั้นแรก, Tab ไม่ร่ายท่าไม้ตาย)
window.addEventListener('keydown', e => {
  if (!S || !S.tour) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ') tourGo(1);
  else if (e.key === 'ArrowLeft') tourGo(-1);
  else if (e.key === 'Escape') endTour();
}, true);

/* ================= ท้าดวลบอส (5 บอสหลัก + แบนเนอร์ท้าดวลบอสสุดท้าย) ================= */
const BOSS_PICK_W = {
  queen:   { th: 'ราชินี', en: 'queen' },
  mirror:  { th: 'กระจก', en: 'mirror' },
  phantom: { th: 'ล่องหน', en: 'phantom' },
  jester:  { th: 'ตลก', en: 'jester' },
  twins:   { th: 'แฝด', en: 'twins' }
};
function showBossSelect() {
  if (HELP) showHelp(false);
  $('#startScr').hidden = true; $('#resultScr').hidden = true;
  const bossClearTag = id => {
    const c = META.bossClears && META.bossClears[id];
    if (!c || !c.count) return '';
    const dl = c.diff && DIFF[c.diff] ? DIFF[c.diff].label : '';
    return ` · ✓ ชนะ ×${c.count}${dl ? ` (${dl})` : ''}`;
  };
  const opts = BOSS_IDS.map(id => {
    const b = ENEMIES.find(e => e.id === id);
    const el = b.bossMech === 'twins' ? '🔴 แพ้ 💧 · 🔵 แพ้ 🌪️' : `${ELEMENTS[b.elem].icon} แพ้ ${ELEMENTS[ELEMENTS[b.elem].weak].icon}`;
    return { icon: b.icon, art: `art/portraits/${id}.png`, name: b.name, desc: `${el}${bossClearTag(id)} · ${trait(b)}`, word: BOSS_PICK_W[id], fn: () => startBossChallenge(id), end: 1 };
  });
  opts.push({ icon: '🏠', name: 'กลับ Lobby', desc: 'กลับหน้าแรก', word: { th: 'ออก', en: 'back' }, fn: toMenu, end: 1 });
  showChoice({ title: '👑 ท้าดวลบอส', sub: 'เลือกบอสที่อยากสู้ได้เลย (ชนะรับ +15 💎 · บอสสุดท้าย +30 💎) — พิมพ์คำใต้การ์ดเพื่อเลือก', lobbyMenu: true, opts });
  $('#chTop').innerHTML = `<button type="button" class="fb-banner" id="finalBossBtn">` +
    `<img src="${OVERLORD_PORT}" alt="${esc(FINAL_BOSS.name)}">` +
    `<div class="fb-info"><div class="fb-tag">FINAL BOSS · +30 💎${esc(bossClearTag('overlord'))}</div><div class="fb-nm">👑 ${esc(FINAL_BOSS.name)}</div><div class="fb-ds">${esc(trait(FINAL_BOSS))}</div></div>` +
    `<span class="fb-cta">⚔ ท้าดวลเลย <span class="w"></span></span></button>`;
  $('#finalBossBtn').onclick = () => startBossChallenge('overlord');
  const fbLang = metaLang();
  CH.extra = [{ sel: '#finalBossBtn', w: makeWord(fbLang === 'en' ? 'final' : 'สุดท้าย', fbLang, 'choice'), fn: () => startBossChallenge('overlord'), end: 1 }];
  renderChoice();
  $('#chCards').style.display = 'grid';
  $('#chCards').style.gridTemplateColumns = 'repeat(auto-fit,minmax(220px,1fr))';
}
function startBossChallenge(id) {
  $('#chCards').style.display = ''; $('#chCards').style.gridTemplateColumns = '';
  const b = findEnemy(id) || ENEMIES.find(e => e.boss);
  R = newRun(); R.bossMode = true; R.bossId = b.id; R.at = { t: 'boss', foe: b.id, layer: MAP_LAYERS - 1 }; R.trail = [R.at];
  $('#startScr').hidden = true; $('#resultScr').hidden = true; $('#shopScr').hidden = true; $('#chScr').hidden = true; SHOP = null;
  ST = null; hideCineUI();
  FOE = { ...b };
  startFight();
}

/* ================= Menu ================= */
document.querySelectorAll('.opts').forEach(g => g.addEventListener('click', e => {
  const b = e.target.closest('.opt'); if (!b) return;
  g.querySelectorAll('.opt').forEach(o => o.classList.toggle('sel', o === b));
  cfg[g.dataset.group] = b.dataset.v;
  saveCfg();
  if (g.dataset.group === 'hero') {
    if (R && phase === 'menu') R.hero = cfg.hero;
    applyHeroUI();
  }
}));
$('#continueBtn').onclick = continueRun;
$('#startBtn').onclick = startGame;
$('#bossBtn').onclick = showBossSelect;
$('#againBtn').onclick = again;
$('#adaptBtn').onclick = () => startAdaptiveTraining();
$('#menuBtn').onclick = toMenu;
$('#helpStoryBtn').onclick = showStoryTheater;
$('#helpAdaptBtn').onclick = () => startAdaptiveTraining();
$('#story').onclick = () => {
  if (phase !== 'story') return;
  const L = ST && ST.lines[ST.i];
  if (L && L.say) focusKB(true);
  else storyAdvance();
};
$('#ultCine').onclick = () => finishUltCine();
$('#ultModeBtn').onclick = toggleUltCine;
$('#pauseUltBtn').onclick = toggleUltCine;
$('#pvpBtn').onclick = () => showPvp();
$('#helpBtn').onclick = () => showHelp(true); $('#helpClose').onclick = () => showHelp(false);
$('#metaBtn1').onclick = showMeta; $('#metaBtn2').onclick = showMeta;
document.querySelector('[data-group=mode]').addEventListener('click', () => { MENU_BUF = ''; kb.value = ''; renderMetaBar(); syncPatchUI(); });
/* ================= Combat Scrolls, Settings Modal & Custom Word Pack ================= */
function initFightScrolls() {
  if (!S) return;
  const list = (R && !R.pvp && !R.practice && Array.isArray(R.scrolls)) ? R.scrolls : [];
  const L = metaLang();
  S.scrollWords = list.map((sid, idx) => {
    const def = SCROLLS[sid];
    if (!def) return null;
    const w = makeWord(def.w[L], L, 'scroll');
    w.scrollId = sid; w.scrollIdx = idx;
    return w;
  }).filter(Boolean);
  renderScrolls();
}
function renderScrolls() {
  const bar = $('#scrollBar');
  if (!bar) return;
  const list = (S && S.running && R && !R.pvp && Array.isArray(S.scrollWords)) ? S.scrollWords : [];
  if (!list.length) { bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = list.map((w, idx) => {
    const def = SCROLLS[w.scrollId];
    const m = match(S.buf, w);
    const lock = S.buf !== '' && m.ok;
    return `<button type="button" class="scroll-pill ready${lock ? ' lock' : ''}" data-si="${idx}" title="${esc(def.desc)}">` +
      `<span class="ic">${def.icon}</span><span class="nm">${esc(def.name)}</span><span class="w">${wordHTML(w)}</span></button>`;
  }).join('');
  bar.querySelectorAll('.scroll-pill').forEach(b => b.onclick = () => {
    if (!S || !S.running || PAUSED || S.paused || S.ultMode || S.ultCine || S.tour) return;
    useScroll(+b.dataset.si);
    focusKB(true);
  });
}
function useScroll(idx) {
  if (!S || !S.running || PAUSED || S.paused || S.ultMode || S.ultCine || !R || !Array.isArray(R.scrolls)) return;
  const sw = S.scrollWords && S.scrollWords[idx];
  if (!sw) return;
  const sid = sw.scrollId;
  const rIdx = R.scrolls.indexOf(sid);
  if (rIdx >= 0) R.scrolls.splice(rIdx, 1);
  if (sid === 'ice') {
    S.enemyFreezeUntil = Math.max(S.enemyFreezeUntil || 0, gclock + 4.0);
    fx('gold', '❄️ แช่แข็ง 4 วิ!', E, 0, -45);
    SFX.parryGold();
  } else if (sid === 'clean') {
    S.slots.forEach((o, j) => { if (o && o.trap) { newSlotWord(j, true); anim($('#s' + j), 'pop', 260); } });
    S.stamina = Math.min(100, S.stamina + 25); S.tired = false;
    fx('gold', '🧹 ล้างกับดัก +25 SP!', P, 0, -45);
    SFX.uiOk();
  } else if (sid === 'surge') {
    addUlt(40);
    fx('gold', '⚡ +40% ULT!', P, 0, -45);
    SFX.ultReady();
  }
  initFightScrolls();
  revalidate();
}

const PACK_KEY = 'typegame.pack.v1';
const CUSTOM_PACK = { raw: '', pool: null };
function setCustomPack(raw, save = true) {
  const txt = String(raw || '').trim();
  const pool = typeof buildCustomPool === 'function' ? buildCustomPool(txt) : null;
  CUSTOM_PACK.raw = pool ? txt : '';
  CUSTOM_PACK.pool = pool;
  if (save) {
    try { if (pool) localStorage.setItem(PACK_KEY, txt); else localStorage.removeItem(PACK_KEY); } catch (e) {}
  }
  syncPackUI();
}
function syncPackUI() {
  const btn = $('#packBtn'), st = $('#packStatus'), inp = $('#packInput');
  if (btn) btn.textContent = CUSTOM_PACK.pool ? `📝 ชุดคำเอง (${CUSTOM_PACK.pool.count})` : '📝 ชุดคำเอง';
  if (st) st.textContent = CUSTOM_PACK.pool
    ? `✓ กำลังใช้ชุดคำเอง ${CUSTOM_PACK.pool.count} คำ (สั้น ${CUSTOM_PACK.pool.s.length} · กลาง ${CUSTOM_PACK.pool.m.length} · ยาว ${CUSTOM_PACK.pool.l.length})`
    : 'ยังไม่ได้ตั้งค่า — ใช้คลังคำปกติของเกม';
  if (inp && document.activeElement !== inp) inp.value = CUSTOM_PACK.raw;
}
try {
  const hm = location.hash.match(/^#pack=(.+)$/);
  if (hm) {
    setCustomPack(decodeURIComponent(hm[1]), true);
    history.replaceState(null, '', location.href.split('#')[0]);
  } else {
    const sp = localStorage.getItem(PACK_KEY);
    if (sp) setCustomPack(sp, false);
  }
} catch (e) {}

function isModalOpen() {
  const sm = $('#settingsModal'), pm = $('#packModal'), pnm = $('#patchModal');
  return (sm && !sm.hidden) || (pm && !pm.hidden) || (pnm && !pnm.hidden);
}
function closeModals() {
  if ($('#settingsModal')) $('#settingsModal').hidden = true;
  if ($('#packModal')) $('#packModal').hidden = true;
  if ($('#patchModal')) $('#patchModal').hidden = true;
  focusKB();
}
function syncSettingsUI() {
  const bv = $('#setBgmVol'), sv = $('#setSfxVol');
  if (bv) bv.value = cfg.bgmVol;
  if (sv) sv.value = cfg.sfxVol;
  if ($('#setBgmVal')) $('#setBgmVal').textContent = cfg.bgmVol + '%';
  if ($('#setSfxVal')) $('#setSfxVal').textContent = cfg.sfxVol + '%';
  const mapVal = {
    tickMode: cfg.tickMode, fxLevel: cfg.fxLevel, shake: cfg.shake,
    fontLg: cfg.fontLg ? 'large' : 'normal', haptics: cfg.haptics ? 'on' : 'off',
    decoys: cfg.decoys ? 'on' : 'off', parryAssist: cfg.parryAssist ? 'on' : 'off'
  };
  document.querySelectorAll('#settingsModal .set-seg').forEach(g => {
    const val = mapVal[g.dataset.set];
    g.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === val));
  });
  const mg = $('#mutGrid');
  if (mg) {
    mg.innerHTML = ENDLESS_MODS.map(m => {
      const on = cfg.mutators.includes(m.id);
      return `<button type="button" class="mut-chip${on ? ' on' : ''}" data-mid="${m.id}" title="${esc(m.desc)}">${m.icon} ${esc(m.name)}</button>`;
    }).join('');
    mg.querySelectorAll('.mut-chip').forEach(b => b.onclick = () => {
      const id = b.dataset.mid, idx = cfg.mutators.indexOf(id);
      if (idx >= 0) cfg.mutators.splice(idx, 1); else cfg.mutators.push(id);
      saveCfg(); syncSettingsUI();
    });
  }
  if ($('#mutBonus')) $('#mutBonus').textContent = `+${cfg.mutators.length * 15}% 💎`;
  const sb = $('#settingsBtn');
  if (sb) sb.textContent = cfg.mutators.length ? `⚙️ ตั้งค่า (${cfg.mutators.length}🔥)` : '⚙️ ตั้งค่า';
}
function openSettings() {
  if ($('#packModal')) $('#packModal').hidden = true;
  if ($('#patchModal')) $('#patchModal').hidden = true;
  syncSettingsUI();
  if ($('#settingsModal')) $('#settingsModal').hidden = false;
  blurKB();
}
function openPackModal() {
  if ($('#settingsModal')) $('#settingsModal').hidden = true;
  if ($('#patchModal')) $('#patchModal').hidden = true;
  syncPackUI();
  if ($('#packModal')) $('#packModal').hidden = false;
  blurKB();
  if ($('#packInput')) $('#packInput').focus();
}
const SEEN_VER_KEY = 'typegame.seenVer';
const PN_TAG_LBL = {
  th: { feat: 'ใหม่', balance: 'สมดุล', polish: 'ปรับแต่ง', fix: 'แก้ไข' },
  en: { feat: 'NEW', balance: 'BALANCE', polish: 'POLISH', fix: 'FIX' }
};
function syncPatchUI() {
  if (typeof GAME_VERSION === 'undefined' || typeof PATCH_NOTES === 'undefined') return;
  const L = cfg.mode === 'en' ? 'en' : 'th';
  const btn = $('#patchBtn');
  if (btn) {
    let seen = '';
    try { seen = localStorage.getItem(SEEN_VER_KEY) || ''; } catch (e) {}
    btn.innerHTML = `📋 ${esc(GAME_VERSION)}<span class="new-dot"></span>`;
    btn.classList.toggle('has-new', seen !== GAME_VERSION);
  }
  const pt = $('#patchTitle');
  if (pt) pt.textContent = L === 'en' ? `📋 Patch Notes (${GAME_VERSION})` : `📋 บันทึกการอัปเดต (${GAME_VERSION})`;
  const list = $('#patchList');
  if (list) {
    const tags = PN_TAG_LBL[L];
    list.innerHTML = PATCH_NOTES.map(p => {
      const title = (p.title && (p.title[L] || p.title.th || p.title.en)) || '';
      const items = (p.items || []).map(it => {
        const t = it.type || 'feat';
        const txt = it[L] || it.th || it.en || '';
        return `<li><span class="pn-tag pn-tag-${esc(t)}">${esc(tags[t] || t)}</span><span>${esc(txt)}</span></li>`;
      }).join('');
      return `<div class="pn-entry"><div class="pn-head"><span class="pn-ver">${esc(p.ver)}</span><span class="pn-date">${esc(p.date)}</span></div>` +
        `<div class="pn-title">${esc(title)}</div><ul class="pn-items">${items}</ul></div>`;
    }).join('');
  }
}
function openPatchModal() {
  if ($('#settingsModal')) $('#settingsModal').hidden = true;
  if ($('#packModal')) $('#packModal').hidden = true;
  if (typeof GAME_VERSION !== 'undefined') {
    try { localStorage.setItem(SEEN_VER_KEY, GAME_VERSION); } catch (e) {}
  }
  syncPatchUI();
  if ($('#patchModal')) $('#patchModal').hidden = false;
  blurKB();
}
if ($('#patchBtn')) $('#patchBtn').onclick = openPatchModal;
if ($('#patchClose')) $('#patchClose').onclick = closeModals;
if ($('#patchModal')) $('#patchModal').onclick = e => { if (e.target.id === 'patchModal') closeModals(); };
if ($('#settingsBtn')) $('#settingsBtn').onclick = openSettings;
if ($('#pauseSettingsBtn')) $('#pauseSettingsBtn').onclick = openSettings;
if ($('#settingsClose')) $('#settingsClose').onclick = closeModals;
if ($('#settingsModal')) $('#settingsModal').onclick = e => { if (e.target.id === 'settingsModal') closeModals(); };
if ($('#setBgmVol')) $('#setBgmVol').oninput = e => { cfg.bgmVol = +e.target.value; saveCfg(); applySettings(); syncSettingsUI(); };
if ($('#setSfxVol')) $('#setSfxVol').oninput = e => { cfg.sfxVol = +e.target.value; saveCfg(); applySettings(); syncSettingsUI(); };
document.querySelectorAll('#settingsModal .set-seg').forEach(g => g.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = g.dataset.set, v = b.dataset.v;
  if (k === 'fontLg') cfg.fontLg = v === 'large';
  else if (k === 'haptics') cfg.haptics = v === 'on';
  else if (k === 'decoys') cfg.decoys = v === 'on';
  else if (k === 'parryAssist') cfg.parryAssist = v === 'on';
  else cfg[k] = v;
  saveCfg(); applySettings(); syncSettingsUI();
}));
if ($('#packBtn')) $('#packBtn').onclick = openPackModal;
if ($('#packClose')) $('#packClose').onclick = closeModals;
if ($('#packModal')) $('#packModal').onclick = e => { if (e.target.id === 'packModal') closeModals(); };
if ($('#packApply')) $('#packApply').onclick = () => {
  setCustomPack($('#packInput') ? $('#packInput').value : '', true);
  toast(CUSTOM_PACK.pool ? `📝 ใช้ชุดคำเอง ${CUSTOM_PACK.pool.count} คำแล้ว!` : 'ล้างชุดคำเอง — ใช้คลังปกติ');
  closeModals();
};
if ($('#packClear')) $('#packClear').onclick = () => {
  if ($('#packInput')) $('#packInput').value = '';
  setCustomPack('', true);
  toast('ล้างชุดคำเอง — ใช้คลังปกติ');
};

syncCfgUI(); applySettings(); syncSettingsUI(); syncPackUI(); syncPatchUI(); renderMetaBar(); focusKB();

R = newRun(); FOE = ENEMIES[0];
FIG.E.id = FOE.sprite;
$('#startPath').innerHTML = '<div class="legend" style="margin:0">🔨 👻 👹 ศัตรู · 💀 ศัตรูเก่ง · ❓ เหตุการณ์ · 🔥 จุดพัก · 🐱 ร้าน · 👸 🪞 👁️ 🤡 👯 บอส · 👑 บอสสุดท้าย — เลือกเส้นทางเองทุกชั้น</div>';
S = freshState(); [0, 1, 2].forEach(newSlotWord); renderWords();
updatePauseBtn();
requestAnimationFrame(loop);
