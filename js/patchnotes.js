'use strict';
/* ================= Patch Notes / Version History ================= */
const GAME_VERSION = 'v1.5.0';

const PATCH_NOTES = [
  {
    ver: 'v1.5.0',
    date: '2026-12-05',
    title: {
      th: 'ยกเครื่องระบบต่อสู้, ตั้งค่า, กฎพิเศษ & PvP Clash',
      en: 'Combat Overhaul, Settings Drawer, Mutators & PvP Clash'
    },
    items: [
      { type: 'feat', th: 'Fever มีผลจริง: คอมโบ 10+ ลด Stamina -30% & เกจอัลติ +15% · คอมโบ 20+ ทะลวงต้านธาตุ & ดาเมจ +15%', en: 'Functional Fever: 10+ combo gives -30% stamina drain & +15% ult gain; 20+ ignores elemental resistance & adds +15% damage' },
      { type: 'feat', th: 'Speed-Crit (⚡): พิมพ์คำสะอาด 0 พลาดได้ไวพอ รับคริ ×1.25 (ไอริน ×1.35)', en: 'Speed-Crit (⚡): Fast zero-mistake word completions trigger ×1.25 crit (×1.35 for Airin)' },
      { type: 'feat', th: 'ผลข้างเคียงธาตุแพ้ทาง: 🔥 Burn 2 ทิก · 💧 Chill ชาร์จช้าลง 20% (4 วิ) · 🌪️ Gust +15 SP & +5% อัลติ', en: 'Elemental weakness side-effects: 🔥 2-tick Burn DoT, 💧 4s Chill (-20% charge), 🌪️ Gust (+15 SP & +5% ult)' },
      { type: 'feat', th: 'Elite Affixes 4 แบบ (🛡️ เกราะหนัก, 🌀 สลับธาตุ, ⚡ เร่งชาร์จ, 🪤 วางกับดัก) + ยันต์ใช้กลางไฟต์ 3 แบบจากร้านเหมียวมิ', en: '4 Elite Affixes (Armored, Shifter, Hasted, Trapper) + 3 typed mid-fight Scrolls from Miaomi\'s Shop' },
      { type: 'feat', th: 'หน้าต่างตั้งค่า (⚙️), กฎพิเศษ Story/Boss (+15% 💎/กฎ), ดราฟต์กฎ Endless 2 ใบ (+25 🪙) และชุดคำเอง (📝 / #pack=)', en: 'Settings Drawer (⚙️), Story/Boss Run Mutators (+15% 💎 each), Endless 2-card Modifier Draft (+25 🪙), and Custom Word Pack (📝 / #pack=)' },
      { type: 'feat', th: 'PvP Sabotage (ส่งคำหลอก/คำพรางตาเมื่อท่าหนักโดนหรือคอมโบ 10), คำแข่ง Clash ทุก 25 วิ (+45 ดาเมจ & ขโมย +20% อัลติ) และคะแนนซีรีส์', en: 'PvP Sabotage (Trap/Stealth on Heavy land or 10-combo), 25s Clash Word race (+45 dmg & steal +20% Ult), and rematch series score' },
      { type: 'balance', th: 'สกิลติดตัวไอริน (คำเร็ว +15%, Speed-Crit ×1.35), ท่าไม้ตายเฉพาะตัวละคร (ไอริน/โซล่า), คืนเกจบางส่วนเมื่ออัลติหมดเวลา และขยายคลังคำกันเป็น 14 คำ/ภาษา', en: 'Airin passive (+15% fast slot, ×1.35 Speed-Crit), hero-specific Ultimates, partial timeout ult refund, and expanded DEF pool to 14 words/lang' },
      { type: 'polish', th: 'PixelFX สองเลเยอร์หน้า/หลัง, วงแหวนจับจังหวะสวนกลับบนเวที, เพลงบอสสุดท้าย Overlord + แสงกระพริบตามจังหวะ, โหมดลดแสง/สั่น และบัสเสียงกันคลิป', en: 'Two-pass PixelFX layering, on-stage parry timing ring, Overlord BGM & beat-synced lighting, Reduced Motion mode, and compressed SFX bus' },
      { type: 'fix', th: 'แก้ META.best ให้บันทึกชั้นไกลสุดจริง, เพิ่มสถิติ WPM/บอส/PvP และรีเซ็ตค่าพลังฮีโร่ทั้งหมดใน PvP ให้แฟร์ 100%', en: 'Fixed META.best to record furthest floor, added career WPM/Boss/PvP stats, and strictly reset all hero mods in PvP' }
    ]
  },
  {
    ver: 'v1.4.0',
    date: '2026-12-05',
    title: {
      th: 'ฮีโร่ใหม่ โซล่า (Solar Overload) & ขัดเกลา HUD v5',
      en: 'New Hero Sola (Solar Overload) & HUD v5 Polish'
    },
    items: [
      { type: 'feat', th: 'เพิ่มฮีโร่ โซล่า (คำแรง +25%, เกจอัลติ +20%) พร้อมสไปรต์ ลูกแก้วสุริยัน และคัตซีนอัลติวิดีโอ', en: 'Added playable hero Sola (+25% Heavy, +20% Ult gain) with painted poses, solar orb companion, and video ult cutscene' },
      { type: 'polish', th: 'ขัดเกลาเลย์เอาต์หน้าจอ Title, HUD ต่อสู้, เสียงประกอบ และให้บทเนื้อเรื่องใช้ชื่อฮีโร่ที่เลือกจริง', en: 'Polished title screen grid alignment, combat HUD layout, audio cues, and dynamic hero names in story dialogue' }
    ]
  },
  {
    ver: 'v1.3.0',
    date: '2026-12-04',
    title: {
      th: 'เนื้อเรื่อง 4 องก์, บอสสุดท้าย & โหมดฝึกแป้นพลาด',
      en: '4-Act Story, True Final Boss & Adaptive Training'
    },
    items: [
      { type: 'feat', th: 'เพิ่มเนื้อเรื่อง 4 องก์ (โรงฉายย้อนหลัง), บอสสุดท้าย "จักรพรรดิไร้เสียง" และกฎพิเศษโหมด Endless', en: 'Added 4-Act Story Theater, True Final Boss (Silent Overlord), and Endless Modifiers' },
      { type: 'feat', th: 'โหมดฝึกเจาะจงแป้นที่พลาดบ่อย (Adaptive Training) จากสถิติสะสม พร้อมคำใบ้เลขไทยสำหรับภูตตัวเลข', en: 'Added Adaptive Training from persistent weak keys plus live Thai numeral key hints for Ghost' },
      { type: 'fix', th: 'ปรับโครงสร้าง CSS/JS แยกไฟล์, เซฟอัตโนมัติเล่นต่อได้ และแก้บั๊ก WPM/โฟกัสแป้นพิมพ์', en: 'Split CSS/JS modules, added auto-save Continue Run, and fixed WPM & keyboard focus issues' }
    ]
  }
];
