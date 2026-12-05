/* ================= words.js — คลังคำทั้งหมดของเกม =================
 * โหลดก่อนสคริปต์หลักใน index.html (สคริปต์คลาสสิกแชร์ scope เดียวกัน — ห้ามตั้งชื่อซ้ำ)
 *
 * โครงสร้าง: ทุกหมวดเป็น { s, m, l } = ช่องสั้น/กลาง/ยาว (ช่อง 1/2/3 ในไฟต์)
 *   ความยาว (นับตัวอักษร = จำนวนครั้งที่กดแป้น):
 *     ไทย  s ≤ 5 · m 4–9 · l ≥ 8        อังกฤษ  s ≤ 5 · m 4–8 · l ≥ 7
 * หมวด (WORD_BANK.th / WORD_BANK.en):
 *   fight  คำต่อสู้/แฟนตาซี (ชุดเดิมของเกม)
 *   daily  คำที่ใช้จริงในชีวิตประจำวัน: กิน เที่ยว เรียน ทำงาน เดินทาง มือถือ
 *   top    เน้นแถวบน    ไทย: แถว ๆไำพะัีรนยบล + แถวเลข ๅ/-ภถุึคตจขช · อังกฤษ: q–p
 *   home   เน้นแถวกลาง  ไทย: ฟหกดเ้่าสวง · อังกฤษ: a–l
 *   bottom เน้นแถวล่าง   ไทย: ผปแอิืทมใฝ · อังกฤษ: z–m
 *   shift  มีตัวที่ต้องกด Shift อย่างน้อย 1 ตัว (ไทย: ธ ศ ษ ณ ญ ฐ ฆ ซ ฮ ฉ โ ู ็ ์ ๊ ๋ … · อังกฤษ: ตัวใหญ่)
 *   tone   (ไทย) มีวรรณยุกต์ ่ ้ ๊ ๋ อย่างน้อย 1 ตัว
 *   punct  (อังกฤษ) มีเครื่องหมาย ' ! ? -
 *   num    ตัวเลข/สัญลักษณ์ (ภูตตัวเลข)
 *   "เน้นแถว" = อย่างน้อย 60% ของตัวอักษรอยู่ในแถวนั้น (แถวล่าง 50%) — tests/words.js ตรวจทุกคำ
 * BOSS_WORDS = คำธีมของบอสพิเศษ · WORDS = กองกลาง (รวมทุกหมวดยกเว้น num/punct, ตัดคำซ้ำ)
 * WORD_HIST = กันคำซ้ำ: คำที่ออกในไฟต์นี้ + 2 ไฟต์ก่อน จะไม่ถูกสุ่มซ้ำ (ถ้าคลังหมดจริงค่อยยอมซ้ำ)
 */
const KB_TH = {
  u: ['ๅ/-ภถุึคตจขช', 'ๆไำพะัีรนยบลฃ', 'ฟหกดเ้่าสวง', 'ผปแอิืทมใฝ'],
  s: ['+๑๒๓๔ู฿๕๖๗๘๙', '๐"ฎฑธํ๊ณฯญฐ,ฅ', 'ฤฆฏโฌ็๋ษศซ.', '()ฉฮฺ์?ฒฬฦ']
};
const KB_EN = {
  u: ['1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'],
  s: ['!@#$%^&*()_+', 'QWERTYUIOP{}|', 'ASDFGHJKL:"', 'ZXCVBNM<>?']
};

const WORD_BANK = {
  th: {
    fight: {
      s: ['ตี','ต่อย','เตะ','ฟัน','ศอก','เข่า','หมัด','ฟาด','ทุบ','ชก','แทง','ผลัก','ถีบ','ปัก','ตบ','จิก','ข่วน','กัด','หวด','ฉีก','บีบ','ทิ่ม','ดีด','สับ','ยิง','ง้าง',
          'ปัดป้อง','ล็อก','ทุ่ม','เหวี่ยง','กระโดด','พุ่ง','บุก','ล่า','ปล้ำ','ดาบ','หอก','ธนู','โล่','ค้อน','มีด','ขวาน','ศึก','ทัพ','ไฟ','ลม','ฟ้า','ภูต','ยักษ์','เสือ'],
      m: ['นักรบ','ดาบไฟ','ฟ้าผ่า','พายุ','มังกร','เสือดาว','ฟ้าร้อง','หมัดเหล็ก','น้ำแข็ง','ฉลาม','ฆ้องทอง','ภูผา','ใบมีด','เพลิงแค้น','กระแทก','ดาบเงิน','ลูกธนู','หอกทอง','สายลม','ม้าศึก','เหยี่ยว','อินทรี','ราชสีห์','กระบี่','โล่เหล็ก','ค้อนยักษ์','จระเข้','หมาป่า','งูเห่า','พญานาค',
          'ศอกกลับ','เข่าลอย','เตะก้านคอ','หมัดตรง','จระเข้ฟาดหาง','ไม้ตาย','อัศวิน','ซามูไร','นินจา','จอมเวท','ผู้กล้า','ทหารกล้า','กองทัพ','ป้อมปราการ','สนามรบ','เกราะทอง','หมวกเหล็ก','ธงรบ','กลองศึก','ม่านไฟ',
          'คลื่นยักษ์','ลูกเห็บ','แผ่นดินไหว','ภูเขาไฟ','ดาวตก','สายฟ้า','อสุรกาย','ปีศาจ','ครุฑ','หนุมาน','คชสาร','กระทิง','แรด','หมีควาย','อินทรีทอง'],
      l: ['สายฟ้าฟาด','หมัดมังกรไฟ','ภูเขาไฟระเบิด','ปฏิกิริยา','ระฆังทองคำ','พายุหมุนทลาย','ฐานทัพมืด','มวยไทยโบราณ','ดาบสองมือ','สายรุ้งพาดฟ้า','พญานาคราช','กระบี่กระบอง','ฝนดาวตก','ทะเลเพลิง','ลูกไฟยักษ์','อินทรีเหล็กกล้า','วายุภักษ์',
          'หนุมานถวายแหวน','จระเข้ฟาดหางคู่','เตะเข่าลอยฟ้า','ดาบแสงจันทร์','กองทัพมังกร','อัศวินเหล็กไหล','ป้อมปราการเหล็ก','เกราะทองคำแท้','คลื่นยักษ์สึนามิ','พายุทอร์นาโด','ฟ้าผ่ากลางวัน','สนามรบเดือด',
          'ศึกชิงบัลลังก์','ไม้ตายสุดท้าย','จอมเวทแห่งไฟ','หมัดเหล็กไหล','ดาบอาญาสิทธิ์','ครุฑยุดนาค','ปีศาจเงามืด','อสุรกายใต้ทะเล','เพลิงกัลป์ล้างโลก','หมาป่าแห่งทุ่งน้ำแข็ง']
    },
    daily: {
      s: ['ข้าว','น้ำ','บ้าน','รถ','แมว','หมา','ปลา','ไก่','หมู','ไข่','นม','ชา','ผัก','ส้ม','เงิน','งาน','ร้าน','ห้อง','โต๊ะ','เตียง','ยา','หมอ','ครู','พ่อ','แม่','พี่','น้อง','ลุง','ป้า','ยาย',
          'ตา','เพื่อน','หมอน','ผ้า','ร่ม','กิน','นอน','เดิน','วิ่ง','อ่าน','เขียน','ฟัง','พูด','ซื้อ','ขาย','จ่าย','ล้าง','ซัก','ตื่น','อาบ','เล่น','เรียน','สอน','ร้อง','เต้น','ขับ','จอด','ฝน','แดด','หนาว',
          'ร้อน','เย็น','หิว','อิ่ม','ง่วง','ยิ้ม','รัก','โทร','แชท','แอป','ทอง','วัด','ตลาด','ถนน','ซอย','สวน','ทะเล','ภูเขา','ป่า','เมือง','จาน','ชาม','แก้ว','ช้อน','ส้อม','หม้อ','กระทะ','เกลือ','น้ำตาล',
          'พริก','กุ้ง','ปู','หอย','เป็ด','วัว','ควาย','ม้า','นก','ผึ้ง','มด','ยุง','ต้นไม้','ดอกไม้','หญ้า','เสื้อ','กางเกง','หมวก','ถุง','กล่อง','ตังค์','บัตร','ตั๋ว','คิว','เวร','ลา'],
      m: ['กาแฟ','ประตู','รองเท้า','โรงเรียน','ตู้เย็น','พัดลม','แอร์เย็น','ทีวี','มือถือ','ชาร์จแบต','กระเป๋า','ปากกา','ดินสอ','ยางลบ','สมุด','หนังสือ','การบ้าน','สอบปลายภาค','ห้องน้ำ','ห้องครัว',
          'จานชาม','ช้อนส้อม','แก้วน้ำ','ข้าวมันไก่','ข้าวผัด','ผัดไทย','ไข่เจียว','หมูกระทะ','ชาเย็น','ชานม','น้ำแข็งใส','ขนมปัง','ผลไม้','มะม่วง','ทุเรียน','แตงโม','กล้วย','สับปะรด','มะพร้าว','ตลาดนัด',
          'ร้านกาแฟ','รถเมล์','รถไฟฟ้า','แท็กซี่','สนามบิน','ทางด่วน','รถติด','ฝนตก','น้ำท่วม','วันหยุด','เงินเดือน','ค่าไฟ','ค่าน้ำ','ค่าเช่า','โอนเงิน','สแกนจ่าย','พร้อมเพย์','ธนาคาร','ไปรษณีย์',
          'พัสดุ','สั่งของ','ส่งด่วน','ออนไลน์','ประชุม','ลางาน','เข้างาน','เลิกงาน','หัวหน้า','ลูกค้า','เจ้านาย','เพื่อนบ้าน','คุณครู','นักเรียน','พยาบาล','ตำรวจ','ชาวนา','แม่ค้า','คนขับรถ','ช่างไฟ',
          'อากาศดี','ร้อนมาก','หนาวจัง','ปวดหัว','เป็นหวัด','ไปหาหมอ','กินยา','นอนพัก','ออกกำลัง','วิ่งเช้า','ตื่นสาย','อาบน้ำ','แปรงฟัน','สระผม','ซักผ้า','ตากผ้า','รีดผ้า','กวาดบ้าน','ถูพื้น','ทิ้งขยะ',
          'ทำกับข้าว','ล้างจาน','รดน้ำต้นไม้','ให้อาหารแมว','พาหมาเดิน','ดูหนัง','ฟังเพลง','เล่นเกม','อ่านข่าว','ถ่ายรูป','โพสต์รูป','กดไลก์','แชร์ลิงก์','ไลฟ์สด','ดูซีรีส์','ปิกนิก','แคมปิ้ง','ตกปลา',
          'ปั่นจักรยาน','ว่ายน้ำ','ฟุตบอล','แบดมินตัน','ตะกร้อ','วอลเลย์บอล','ขอบคุณ','ขอโทษ','สวัสดี','ไม่เป็นไร','ยินดีด้วย','สู้ๆ','เดี๋ยวก่อน','รอแป๊บ','ใกล้ถึง','กลับบ้าน'],
      l: ['ร้านสะดวกซื้อ','โรงพยาบาล','มหาวิทยาลัย','รถไฟฟ้าใต้ดิน','ข้าวมันไก่ต้ม','ก๋วยเตี๋ยวเรือ','กะเพราไก่ไข่ดาว','ชาไทยเย็นหวานน้อย','ส้มตำไทยใส่ปู','ต้มข่าไก่','หมูปิ้งข้าวเหนียว','ข้าวขาหมู',
          'ผัดผักบุ้งไฟแดง','ปลาทอดน้ำปลา','น้ำพริกกะปิ','กล้วยบวชชี','ทองหยิบฝอยทอง','ลอดช่องน้ำกะทิ','ขนมครกร้อนๆ','โจ๊กหมูใส่ไข่','ข้าวต้มปลา','ประชุมออนไลน์','รายงานกลุ่ม','การบ้านคณิตศาสตร์',
          'เครื่องซักผ้า','ไมโครเวฟ','คอมพิวเตอร์','โทรศัพท์มือถือ','แบตเตอรี่หมด','สัญญาณไวไฟ','รหัสผ่านใหม่','อีเมลงานด่วน','วันเกิดเพื่อน','ปีใหม่ไทย','สงกรานต์','ลอยกระทง','ตักบาตรตอนเช้า','ไปเที่ยวทะเล',
          'ขึ้นดอยอินทนนท์','ตลาดน้ำอัมพวา','วัดพระแก้ว','กรุงเทพมหานคร','เชียงใหม่','ภูเก็ต','หาดใหญ่','ขอนแก่น','นครราชสีมา','อุบลราชธานี','สุราษฎร์ธานี','ป้ายรถเมล์','สถานีรถไฟ','ท่าอากาศยาน','ด่านเก็บเงิน',
          'ที่จอดรถเต็ม','รถติดหนักมาก','ฝนตกทั้งวัน','น้ำท่วมขังถนน','ค่าไฟเดือนนี้','เงินเดือนออก','จ่ายบัตรเครดิต','โอนเงินพร้อมเพย์','สั่งอาหารออนไลน์','ไรเดอร์มาส่ง','พัสดุถึงแล้ว','ส่งการบ้านทันเวลา',
          'สอบได้คะแนนเต็ม','เปิดเทอมใหม่','ปิดเทอมใหญ่','ทำงานที่บ้าน','ประชุมผู้ปกครอง','งานวันเด็ก','งานแต่งงาน','งานบวช','ทำบุญตักบาตร','ไหว้พระเก้าวัด','ออกกำลังกาย','วิ่งมาราธอน','นอนหลับฝันดี',
          'อาหารเช้า','อาหารกลางวัน','มื้อเย็นกับครอบครัว','ขนมจีนแกงเขียวหวาน','ข้าวเหนียวมะม่วง','แกงเขียวหวาน','ต้มยำกุ้ง','ผัดกะเพรา','ก๋วยเตี๋ยว','ส้มตำปูปลาร้า','ผู้ใหญ่บ้าน','ห้างสรรพสินค้า','ร้องคาราโอเกะ']
    },
    top: {
      s: ['ไร','นับ','รีบ','จับ','ขับ','ลุย','คุย','ถีบ','ตบ','ชน','ขัน','ตัน','ลับ','ภัย','ยัน','คับ','ยำ','ตำ','จำ','รุม','ชัย','นัย','บุญ','คุณ','ตับ','ตัว','ยุค','รับ','ลูบ',
          'บัว','รัว','คัน','ขำ','ชำ','ยุบ','ตุ๊บ','นำ','รำ','ลำ','บน','รัก','คน','ตน','จน','ยุง','ถุง','ภูต','ตุ๋น'],
      m: ['ระบำ','ตะลุย','ตะลึง','จำนำ','ระบบ','ขับรถ','นักรบ','คนขับ','ไพรี','ชัยชนะ','ขยัน','ระยะ','ลำไย','คำนับ','ตำบล','บำรุง','จำนน','ถลำ','ตำรับ',
          'จักรยาน','รถตู้','บุญคุณ','คนรัก','ตัวตน','นัยน์ตา','จับคู่','ขับขี่','บันได','ลำบาก','ตะไคร้','ระบาย','จุลินทรีย์','ตำนาน','ภาระ','ชีวิต',
          'นิยาย','ขนุน','จราจร','บุคคล','ภัยพิบัติ','รำคาญ','ระวัง','จับจ่าย','ขับไล่'],
      l: ['คนขับรถ','ตะลุยไพร','ขบวนรถไฟ','นักรบไพรี','จับขโมย','รถตุ๊กตุ๊ก','ตำรวจจับโจร','รถบรรทุก','คำนับครู','ระบำไพรี','บุคคลคนนี้','จราจรติดขัด','ตำนานรักคนจน','รถจักรยานยนต์',
          'ขยันจับจ่าย','นักบินรบ','บำรุงรักษา','คนรักตัวจริง']
    },
    home: {
      s: ['กา','หา','ดาว','สวด','เก่ง','ห้าง','เสา','ว่าง','สด','กด','หก','ก้าว','เดา','งา','หวาน','ห่าง','ส่ง','ฟ้า','ด่า','ว่า','สาว','หาก','กวาด','หาด','ฟาด','เกาะ','ดง','สง','วาง','กาว',
          'เห่า','เฝ้า','ห่วง','ด้าว','ก่อ','ส่วน','ด้วง','เก้า','สาด'],
      m: ['ก้าวหาด','สาวกาแฟ','ดาวหาง','ห้าวหาญ','กวาดห้อง','วางสาย','เก่งกาจ','เสากว้าง','ห่วงหา','ดาวเด่น','กางเกง','ฟ้าสว่าง','เก้าอี้','กาเหว่า',
          'สวนดอก','ก้าวหน้า','สาวสวย','ส่งเสียง','เสียงดัง','สง่างาม','ว่าวสวย','ห่านขาว','หาเงิน','ดอกฟ้า','กว้างขวาง','เดินหน้า','หวานซึ้ง','ดาวเหนือ','ส่งงาน'],
      l: ['ดาวหางสว่าง','ก้าวหน้ากว่า','สาวเก่งกาจ','กวาดเก้าอี้','ห้าวหาญกล้า','ส่งเสียงดังลั่น','กางเกงสีดำ','ก้าวหน้าเสมอ','ห่วงหาอาวรณ์','ดาวเด่นหาดสวรรค์','เก่งกาจสง่างาม']
    },
    bottom: {
      s: ['มือ','ปืน','ผม','ปิด','แม่','ผิว','มิ','ทิม','ฝืน','อิ่ม','ปม','แท้','ทิศ','ผี','แอ','ใบ','ใจ','แผล','ปิ้ง',
          'ปู','แมป','ทิป','ผลิ','อิฐ','ปิง','มิน','ทอ','ผอม','ทอง','ปอก','มืด','มิด','ผิด','ปิ่น','ฝืด','อื้อ','แผ่น'],
      m: ['มือถือ','แม่มด','อิ่มใจ','ทิศทาง','ฝีมือ','มืออาชีพ','ปมปริศนา','อิ่มแปล้','แม่ทัพ','ทิ้งปม','มิตรแท้','ผิวมัน','มืดมิด','ผิดแผน','ทองแท้','ปิดปาก','ผอมแห้ง','มือปืน','อิฐมอญ','ผมทอง'],
      l: ['ทิศทางใหม่','มืออาชีพแท้','ฝีมือแม่ทัพ','อิ่มใจทิ้งปม','ใบไม้ผลิแท้','แม่ทอผ้า','มืออิสระ','มือปืนผมทอง','ผิดแผนทองแท้']
    },
    shift: {
      s: ['ฆ่า','ธง','ศร','ธนู','ฮึด','ซัด','ศึก','ธาตุ','ฐาน','ฆาต','ฉาก','ซ่อน','ฌาน','ดู','รู','หู','งู','ปู่','ตู้','โต','โบ','โมง','โรง','เก็บ','เล็ก','เด็ก','เห็น','เป็น','เย็น','โซ',
          'ซอย','ซื้อ','ฉัน','ชู','ธรรม','ศาล','ญาติ','ฮา','ฮัก','ฉุก','ซึ้ง','ซ้าย','ขู่','ภู','ลูก','ทูต','ฟู','ซุป'],
      m: ['ฆ้อง','ศัตรู','ซามูไร','ฤทธิ์','ธนูไฟ','กฎเหล็ก','ธนบัตร','ฎีกา','ปฏิทิน','มณฑล','ฆาตกร','ศาสตรา','ธรณี','ฤดูกาล','ศิษย์เอก','เศรษฐี','ภูษา','โรงเรียน','โทรศัพท์','การ์ตูน',
          'คอมพิวเตอร์','ซูเปอร์','โรงหนัง','ซักผ้า','เก็บเงิน','เด็กเล็ก','โฆษณา','ประเทศ','ภาษาไทย','ธุรกิจ','ศิลปะ','ศุกร์','เสาร์','อาทิตย์','จันทร์','พุธ','พฤหัส','ซื้อของ',
          'ซีรีส์','โน้ตบุ๊ก','ไลก์','แชร์','ญี่ปุ่น','ฝรั่งเศส','อังกฤษ','ฮ่องกง','โซฟา','ธรรมดา','คุณภาพ','บัณฑิต','ศูนย์การค้า','ซ่อมรถ','ฉลาก','ฐานะ'],
      l: ['ปฏิกิริยา','พฤหัสบดี','ฐานทัพมืด','ศัตรูคู่แค้น','ธรรมชาติ','บัณฑิตใหม่','ภาษาศาสตร์','ฆาตกรเงา','ธรณีสูบ','กรุงศรีอยุธยา','สุวรรณภูมิ','เศรษฐศาสตร์','ปฏิบัติการลับ','ทศกัณฐ์','อัฒจันทร์',
          'โรงเรียนอนุบาล','คอมพิวเตอร์โน้ตบุ๊ก','ศูนย์การค้าใหญ่','ฟุตบอลโลก','การ์ตูนญี่ปุ่น','โทรศัพท์สาธารณะ','ซูเปอร์มาร์เก็ต','ประเทศไทย','ภาษาอังกฤษ','ธนาคารออมสิน','ศาลาประชาคม','เก็บเงินปลายทาง',
          'วิทยาศาสตร์','คณิตศาสตร์','ประวัติศาสตร์','ภูมิศาสตร์','สังคมศึกษา','ศิลปะการแสดง','โฆษณาชวนเชื่อ','ญาติพี่น้อง','ฤดูฝนปีนี้','ฮ่องกงดิสนีย์','ซื้อของออนไลน์','เด็กเล็กเล่นทราย','โรงหนังชั้นสาม']
    },
    tone: {
      s: ['น้ำ','ไม้','ผู้','ป้า','เสื้อ','ปู่','จ๋า','ไก่','แม่','พ่อ','ปี่','ฟ้า','ข้าว','ตู้','ดื้อ','จี๊ด','บ้าน','ร้าน','ห้อง','ร้อน','ไข่','ช้าง','ม้า','กุ้ง','ต้ม','ย่าง','นั่ง',
          'ยิ้ม','ร้อง','เต้น','อ่าน','ซื้อ','ขี่','เก่า','ใหม่','ใช่','ไม่','ค่ะ','จ้ะ','ป๊า','ม๊า','โต๊ะ','เก๊ก','ก๋ง','ตั๋ว','จ๊ะ'],
      m: ['ผู้ใหญ่','ก๋วย','เปี๊ยก','ตุ๊กตา','ปิ้งย่าง','เดี๋ยว','เปี่ยม','น้ำผึ้ง','เครื่องบิน','ทุ่งนา','ไม้กวาด','ผู้หญิง','กุ้งเต้น','ขี้เกียจ','สะดุ้ง','ปลื้มใจ','เบื่อหน่าย','ผู้ชาย','พี่น้อง','ลูกค้า',
          'น้ำแข็ง','ต้มยำ','ไก่ทอด','หมูย่าง','ข้าวผัด','ห้องน้ำ','ร้านค้า','บ้านเช่า','รองเท้า','เสื้อผ้า','ผ้าห่ม','ผ้าเช็ดตัว','เก๊กฮวย','ก๋วยจั๊บ','ป๊อปคอร์น','ไม่เป็นไร','เดี๋ยวนี้','แป๊บเดียว',
          'ข้างบ้าน','ใกล้ๆ','เก่งมาก','ร้อนจัง','หิวข้าว','ง่วงนอน','เมื่อย','ปวดท้อง','พี่เลี้ยง','ปู่ย่า','น้าสาว','ลุงป้า','ช่างตัดผม','ร้านตัดผม','ผัดซีอิ๊ว','ข้าวต้ม','น้ำเต้าหู้'],
      l: ['ก๋วยเตี๋ยว','ผู้ใหญ่บ้าน','น้ำพริกเผ็ด','ลูกชิ้นปิ้ง','เสื้อแขนยาว','ตุ๊กตาหมี','ไก่ย่างส้มตำ','ขนมจีนน้ำยา','ผัดซีอิ๊วหมู','ข้าวผัดกุ้ง','ปู่ย่าตายาย','น้ำตกเจ็ดชั้น','ผู้เชี่ยวชาญ','เสื้อชูชีพ','กล้วยปิ้ง',
          'ก๋วยเตี๋ยวต้มยำ','ข้าวเหนียวหมูปิ้ง','น้ำเต้าหู้ร้อนๆ','ตั๋วเครื่องบินถูก','ร้านก๋วยจั๊บ','เก๊กฮวยน้ำแข็ง','ไก่ทอดหาดใหญ่','หมูย่างเมืองตรัง','ผ้าห่มนวมหนา','รองเท้าผ้าใบ','ข้างบ้านเสียงดัง',
          'เดี๋ยวโทรกลับ','ไม่เป็นไรครับ','ขอบคุณมากค่ะ','ร้านตัดผมชาย','พี่น้องสองคน','ลูกค้าประจำ','บ้านเช่ารายเดือน','ห้องน้ำอยู่ไหน','ปวดท้องตอนเช้า','ง่วงนอนทั้งวัน','หิวข้าวมากเลย','ร้อนจนเหงื่อแตก','ตั๋วเครื่องบิน']
    },
    num: {
      s: ['๑','๒','๕๕','ปี๑','ข้อ๓','เลข๙','๗','๓','๔','๖','๘','๑๐','ที่๑','บท๒','๒๐','๙๙','ม.๓','ป.๖','๒คน','๓ตัว','๕บาท','๑วัน','๗วัน','ข้อ๕','บท๙'],
      m: ['๑๒๓','๓๐บาท','ห้อง๘','฿๕๐','๒๕๖๙','ชั้น๗','๑๐๐','๗๘๙','เบอร์๕','๔โมง','รอบ๒','ข้อ๑๐','๖๐วิ','ห้อง๕','๑๒นาฬิกา','๒๔ชั่วโมง','๗วันนี้','ม.๖/๒','สาย๘','๙๐องศา',
          '฿๒๐','๕๐หน้า','ปี๒๕๗๐','บท๑๒','๓๖๕วัน','ซอย๙','๑กิโล','๒ลิตร','๑๐โมง','๑๕นาที'],
      l: ['วันที่๑๙','ราคา๙๙บาท','บ้านเลขที่๗','พ.ศ.๒๕๖๙','โทร๐๘๑-๒๓๔','เวลา๑๘.๓๐','ชั้นที่๑๒','๑๐๐เปอร์เซ็นต์','ราคา๑๕๐บาท','หน้า๒๔๕','รถเมล์สาย๕๑๔','ลดราคา๕๐บาท','๑๒มกราคม','ทุก๒๔ชั่วโมง',
          'เลขที่๑๙/๓','ห้อง๓๐๒ชั้น๓','๕๐๐บาทถ้วน','เวลา๐๘.๑๕น.','รหัส๑๐๑๑๐','๗กิโลเมตร']
    }
  },
  en: {
    fight: {
      s: ['hit','jab','kick','punch','slam','bash','cut','claw','smash','stab','chop','zap','bite','grab','poke','whip','swat','rush','hook','dash','flip','thump','bonk',
          'block','dodge','parry','duck','spin','leap','lunge','sword','spear','axe','bow','mace','fist','fury','rage','raid','clash','brawl','smack','sock','pound','jolt','throw','tackle','ram'],
      m: ['strike','thunder','dragon','falcon','hammer','cyclone','blade','venom','tiger','frost','impact','combo','rumble','tornado','cobra','phoenix','raptor','storm','blaze','spear','arrow','comet','ember','glacier','jaguar','mantis',
          'warrior','knight','samurai','archer','battle','armor','shield','helmet','dagger','cannon','castle','fortress','quake','volcano','meteor','monster','demon','titan','golem','griffin','kraken','hydra','wyvern','wolfpack',
          'charge','assault','counter','finisher','breaker','crusher'],
      l: ['lightning','uppercut','hurricane','earthquake','thunderbolt','firestorm','avalanche','meteorite','shadowstep','whirlwind','roundhouse','supernova','dropkick','thunderclap','headbutt','shockwave','typhoon','bulldozer','juggernaut','blizzard','wildfire','powerhouse',
          'battleaxe','spinkick','flyingknee','backhand','crossbow','catapult','battlefield','warlord','champion','gladiator','berserker','dragonfire','stormbreaker','skyfall','sunstrike','moonblade','ironclad','firewall','groundpound',
          'knockout','takedown','haymaker','powerbomb']
    },
    daily: {
      s: ['rice','tea','milk','egg','fish','cat','dog','home','room','bed','desk','door','car','bus','bike','map','pen','book','bag','shoe','hat','coat','sock','cup','bowl','spoon','fork','plate','salt','soup',
          'bread','cake','fruit','apple','lime','mango','phone','text','call','email','app','wifi','game','song','film','work','job','boss','team','shop','buy','sell','pay','cash','card','bill','rent','sleep','wake','eat',
          'drink','cook','wash','clean','walk','run','swim','read','write','study','learn','teach','talk','smile','laugh','cry','hug','love','help','rest','rain','sun','wind','snow','cold','hot','warm','tired','happy','sad',
          'friend','mom','dad','aunt','uncle','baby','kid','teen','park','beach'],
      m: ['coffee','water','orange','banana','noodle','chicken','pork','beef','salad','sandwich','dinner','lunch','breakfast','kitchen','bedroom','bathroom','window','garden','school','office','market','hospital','doctor','nurse','teacher',
          'student','homework','exam','lesson','pencil','eraser','laptop','charger','battery','screen','keyboard','mouse','printer','camera','photo','video','music','movie','series','podcast','message','password','account','online',
          'meeting','deadline','project','report','client','manager','salary','payday','budget','discount','receipt','parcel','delivery','order','traffic','subway','train','taxi','airport','ticket','station','holiday','weekend','birthday',
          'party','picnic','camping','fishing','cycling','jogging','football','tennis','shower','laundry','dishes','grocery','weather','sunny','rainy','cloudy','windy','headache','fever','medicine','thanks','sorry','hello','goodbye','welcome'],
      l: ['supermarket','convenience','university','apartment','neighbor','restaurant','breakfast time','afternoon','tomorrow','yesterday','smartphone','headphones','notebook','microwave','refrigerator','washing machine','air conditioner',
          'motorcycle','skytrain','underground','passport','boarding pass','timetable','appointment','assignment','presentation','conference','classroom','playground','swimming pool','basketball','volleyball','badminton',
          'grandmother','grandfather','girlfriend','boyfriend','classmate','colleague','teammate','shopping list','bank transfer','credit card','online order','delivery rider','package arrived','work from home',
          'traffic jam','rainy season','summer holiday','new year party','family dinner','morning run','good morning','good night','see you soon','thank you','no problem','happy birthday','congratulations']
    },
    top: {
      s: ['type','rope','pity','tour','wipe','pure','riot','quit','tip','top','pet','pot','toe','rip','wit','yet','pie','tie','owe','wry','yep','pew',
          'tree','true','pour','your','port','tire','write','quote','wire','route','piety','put','rue','ewe','pert','trope','toy','try','pry','tot','tutu','ripe','weep'],
      m: ['power','write','tower','route','equity','pewter','report','pottery','quote','queue','equip','error','prior','trout','witty','rotor','tutor','puppy','poetry','pretty','rewrite','uproot',
          'outer','tripe','typo','proper','property','territory','reporter','popper','pepper','petite','quiet','quieter','require','pursuit','rupture','tweeter','trooper','repeat','retire','wiper','writer','teeter','totter'],
      l: ['typewriter','repertoire','proprietor','perpetuity','territory','prototype','etiquette','pirouette','potpourri','puppeteer','pepperpot','typewriters','properties','requirement','outpouring','preppier','tripwire',
          'rewritten','perpetuate','powerpoint']
    },
    home: {
      s: ['ask','add','all','sad','dad','lad','gas','has','had','fad','jag','lag','hag','sash','dash','flag','glad','half','hall','fall','lash','gash','salad','flask','flash','glass','shall','slash','ash','alas',
          'sake','lake','fake','hake','gale','sale','safe','deal','lead','dark','silk','skid','slid','fish','dish','kid','gaff','hash','lass'],
      m: ['salads','flasks','flashes','glasses','alfalfa','salsa','haggard','haggle','dahlias','falafel','shellfish','skillful','gaffes','saddles','ladder','asked','lashed','flagged','slashed','dashed','hashed',
          'jagged','kidded','faded','faked','sealed','leaked','haddock','hassled','gladdest'],
      l: ['flashlight','falafels','shellfish','skillfully','hassled','gladdened','saddlebags','dahlias','flagfall','slapdash','haggled']
    },
    bottom: {
      s: ['zinc','mix','van','cab','box','mob','nun','bun','men','zen','bomb','comb','numb','cub','nab','vex','bam','maxim'],
      m: ['bonbon','cavemen','zombie','vacuum','cabin','combine','nimbus','bunny','mimic','zinnia','summon','common','cannon','banana','venom','bunion','mamba','bambino'],
      l: ['minimum','mnemonic','cannonball','numbness','momentum','zucchini','cinnamon']
    },
    shift: {
      s: ['Oni','Cut','Red','Axe','Ow!','Ki','Zen','Ash','Fox','Hex','Rex','Jab','Bob','Ann','Tom','Sam','Max','Leo','Mia','Ava','Ben','Joe','Amy','Eve','Ivy','Kim','May','June','July','Lima',
          'Paris','Tokyo','Rome','Oslo','Cairo','Bali','Nepal','Japan','China','India','Thai','NASA','USA','UK','TV','DJ','OK','VIP','PC','FAQ'],
      m: ['Blade','Katana','Shogun','Tiger','Ronin','Ninja','Daimyo','Kendo','Sensei','Dojo','Kabuki','Tengu','Raiden','Kunai','Monday','Tuesday','Friday','Sunday','January','April','August','London','Berlin','Madrid','Seoul',
          'Bangkok','Phuket','Chiang Mai','Sydney','Canada','Brazil','Mexico','Egypt','Korea','France','Spain','YouTube','iPhone','Google','McQueen','PlayStation','LinkedIn','WiFi','GPS','HTML','JavaScript','PhD','CEO','HR'],
      l: ['RedBlade','ShadowStep','KatanaSlash','ThunderBolt','IronMask','BloodMoon','SteelFang','CrimsonEdge','DragonFist','IronWill','NightRaid','StormRider','FireLotus','NewYork','LosAngeles','SanFrancisco','HongKong',
          'Wednesday','Thursday','Saturday','September','November','December','February','Christmas','Halloween','Australia','Singapore','Indonesia','Philippines','Vietnam','MacBook','PowerPoint','TikTok','WhatsApp',
          'GitHub','OpenSource','DeepSea','GrandPrix','WorldCup']
    },
    punct: {
      s: ["I'm","it's",'no!','why?','oh!','ok!','hi!','yo!','ah?','oops!','eh?',"he's","we're","I'd","I'll","who?",'how?','wow!','yay!','ugh!','hey!','go!','run!','yes!','huh?','me?','now!','phew!','e-mail','x-ray'],
      m: ["can't","won't","you're","don't!",'what?',"isn't","aren't","we'll","she's","let's!",'huh?!',"ma'am","didn't","doesn't","hasn't","wasn't","weren't","there's","here's","where?",'really?','seriously?','wait!',
          'help!','stop!','watch out!','well-done','t-shirt','co-op','re-do','up-to-date','check-in','log-in','sign-up','no way!','come on!',"who's","that's","what's"],
      l: ["they'll","wouldn't","o'clock!","shouldn't","y'all!","couldn't","mustn't","rock'n'roll","jack-o'-lantern","you'd've","ne'er-do-well","haven't","they're","you'll","we've","should've","could've","would've",
          'mother-in-law','well-known','good-looking','check-out','merry-go-round','forget-me-not',"what's up?","how're you?","don't stop!","let's go!","isn't it?","are you sure?","I can't wait!"]
    },
    num: {
      s: ['7up','#1','42','99%','x2','$5','#2','8','x9','@5','3!','0%','$9','5k','10','24','4x','$1','#7','2am','9pm','1st','2nd','3rd','4th'],
      m: ['$100','24/7','@home','x2y3','3.14','#tag','$250','99.9','#hash','12:30','4x4','x100','No.7','v2.0','50/50','2-for-1','#trend','$19','100km','5:45','7-11','10am','$3.50','4.5/5','0.5kg'],
      l: ['2026-11-19','(3+4)*5','win@100%','#level99!','A1&B2','50%off!','12:45pm','#1winner','100%done','$9.99!','v3.14.15','24/7/365','a+b=c^2','08:30-17:30','Room#204','buy2get1','$1,299','10/10!','+66-81-234',
          'Gate#12','42.195km','Flight#TG102']
    }
  }
};

/* คำธีมของบอสพิเศษ (ใช้แทน words ของบอสตัวนั้น) */
const BOSS_WORDS = {
  mirror: {
    th: { s: ['เงาดำ','แก้ว','แสง','คม','ดาบ','ลม','กรอบ','ดาว','บาน','หักเห','มนต์','ภาพ','ส่อง','วาว','เพชร','จันทร์','ฉาย','เลนส์','ขอบ','กลับ','พราว','ใสวาว','รุ้ง','เงิน','แวว'],
          m: ['กระจก','สะท้อน','ผลึก','แสงจันทร์','เงามืด','มิติ','มายา','แก้วตา','ประกาย','ดาบเงิน','คริสตัล','ห้วงฝัน','เพชรพลอย','แสงรุ้ง','กลับด้าน','ซ้ายเป็นขวา','ส่องกระจก','ผิวน้ำ','แวววาว','ระยิบระยับ','ใสกระจ่าง','ภาพลวง','ฝาแฝดเงา','แสงเงิน','กระจกแตก'],
          l: ['กระจกเงา','ภาพสะท้อน','ประตูมิติ','ผลึกน้ำแข็ง','แสงสะท้อน','เงาในกระจก','มนต์มายา','ดาบผลึกแก้ว','วังกระจกเงิน','ภาพลวงตาซ้อนกัน','เงาสะท้อนผิวน้ำ','กระจกแตกเป็นเสี่ยง','แสงรุ้งหักเห','ห้องกระจกร้อยบาน','มิติคู่ขนาน','เพชรเม็ดงาม'] },
    en: { s: ['flip','echo','glow','twin','lens','ray','ice','dim','gem','beam','pure','mist','shine','gleam','glint','clear','pane','pool','sheen','flash','opal','pearl','rim','back','show'],
          m: ['mirror','prism','silver','shard','glass','shine','blink','frost','light','spark','crystal','glance','reverse','inverse','opposite','sparkle','diamond','glitter','rainbow','surface','facet','twinkle','glossy','shimmer','window'],
          l: ['reflect','phantom','shatter','illusion','symmetry','refract','glimmer','backward','kaleido','reflection','looking glass','hall of mirrors','mirror image','parallel world','shattered glass','refraction'] }
  },
  phantom: {
    th: { s: ['หมอก','ควัน','เงา','ลับ','หาย','แวบ','ซ่อน','นิ่ง','จาง','วูบ','มืด','ลวง','ผี','เย็น','เงียบ','กระซิบ','เลือน','พราง','หลอน','สลัว','ร่าง','ลอย','คืน','ดึก'],
          m: ['ล่องหน','สายหมอก','วิญญาณ','เงาพราย','หายตัว','ม่านหมอก','นิทรา','ความมืด','ไร้รอย','ดวงตา','พรางตัว','สุญญากาศ','กระซิบกระซาบ','เสียงหลอน','เงาจาง','ลมเย็น','ร่างโปร่ง','เที่ยงคืน','สลัวสลาง','บ้านร้าง','เดินลอย','ไร้เสียง','ดวงไฟผี','ค้างคาว','หมอกควัน'],
          l: ['เงาไร้ตัวตน','หมอกสีคราม','วิญญาณพเนจร','ดวงตาในเงา','หายลับในหมอก','นักฆ่าไร้เงา','ม่านรัตติกาล','เสียงในความมืด','บ้านร้างกลางป่า','เที่ยงคืนตรง','ร่างโปร่งแสง','เสียงกระซิบข้างหู','หมอกหนาทึบ','เงาที่ไม่มีเจ้าของ','ลมเย็นวูบหลัง','ดวงไฟลอยกลางบึง'] },
    en: { s: ['fade','mist','blur','veil','haze','hide','ghost','void','wisp','dark','dim','vanish','creep','spook','hush','shade','smoke','cloak','lurk','sneak','soul','chill','night','boo','grave'],
          m: ['shadow','stealth','unseen','mirage','shroud','silent','flicker','specter','whisper','eclipse','vanish','hollow','phantom','spirit','haunted','midnight','foggy','lantern','creaky','murmur','spectral','twilight','ghostly','cloaked','sneaky'],
          l: ['invisible','disappear','moonlight','nightfall','silhouette','afterimage','ethereal','oblivion','haunted house','midnight hour','translucent','apparition','fading away','without a trace','graveyard','will-o-wisp'] }
  },
  jester: {
    th: { s: ['กล','ล้อ','ป่วน','สับ','หมุน','ขำ','พลิก','หลอก','ซน','ตลก','กวน','ปั่น','แกล้ง','ฮา','ลิง','ยั่ว','สลับ','ตีลังกา','จั๊กจี้','โยน','รับ','ไพ่','ลูกเต๋า','หน้ากาก','กระดิ่ง'],
          m: ['สลับปุ่ม','กลมายา','ตัวตลก','ปั่นป่วน','กลับหัว','หมุนวน','สับสน','การ์ดกล','เวทีป่วน','ละครลิง','กลคีย์บอร์ด','ยิ้มกวน','โยนลูกบอล','ตีลังกา','หน้ากากยิ้ม','ลูกโป่ง','ละครสัตว์','มายากล','แกล้งเล่น','ไพ่โจ๊กเกอร์','ม้าหมุน','ชิงช้าสวรรค์','ป๊อปคอร์น','จมูกแดง'],
          l: ['สลับแป้นพิมพ์','กลตัวตลก','เวทีละครป่วน','หมุนสลับทิศ','สับขาหลอก','เสียงหัวเราะลั่น','ปุ่มคีย์ปั่นป่วน','กับดักตัวตลก','ละครสัตว์ยามค่ำ','ไพ่โจ๊กเกอร์ใบสุดท้าย','ม้าหมุนวนไม่หยุด','ลูกโป่งแตกโพละ','มายากลบนเวที','หน้ากากยิ้มกว้าง','กล่องของขวัญกล','ตัวตลกจมูกแดง','หัวเราะคิกคัก'] },
    en: { s: ['joke','spin','flip','swap','play','grin','mock','wild','wink','jest','zap','boop','prank','juggle','tease','giggle','honk','dice','card','mask','bell','toss','trick','silly','goofy'],
          m: ['jester','puzzle','switch','riddle','circus','tumble','zigzag','jumble','tricks','chaos','toggle','clown','juggler','balloon','popcorn','acrobat','magician','prankster','cartwheel','topsy','pie fight','red nose','joker card','funhouse','gimmick'],
          l: ['scramble','shuffle','mischief','confusion','backflip','labyrinth','trickster','carnival','wildcard','topsy-turvy','merry-go-round','jack-in-the-box','big top tent','whoopee cushion','rubber chicken','pie in the face'] }
  },
  twins: {
    th: { s: ['คู่','แฝด','ไฟ','น้ำ','คลื่น','เปลว','พร้อม','ประสาน','ซ้าย','ขวา','สอง','ร่วม','ร้อน','เย็น','ไอ','หมอก','ถ่าน','ธาร','ฝน','เถ้า','ไหม้','เดือด','ฉ่ำ','ทะเล','พี่'],
          m: ['เพลิงน้ำ','แฝดคู่','ดาบคู่','คลื่นไฟ','พายุคู่','ประสานใจ','สองขั้ว','อัคคี','วารี','สายธาร','เปลวไฟ','คู่หู','ไอน้ำ','ลาวา','น้ำตก','ถ่านแดง','ทะเลเดือด','สมดุล','หยินหยาง','พี่น้องแฝด','ร้อนเย็น','จับมือ','ขนานกัน','สะท้อนคู่','สองใจ'],
          l: ['ดาบคู่ประสาน','อัคคีและวารี','เปลวเพลิงคลื่นน้ำ','จังหวะสองขั้ว','ฝาแฝดคีย์บอร์ด','พายุเพลิงวารี','พลังสองเท่า','ผสานธาตุคู่','หยินหยางสมดุล','ลาวาไหลลงทะเล','ไอน้ำพวยพุ่ง','พี่น้องแฝดคนละขั้ว','ร้อนเย็นสลับกัน','จับมือสู้ไปด้วยกัน','ไฟกับน้ำคู่กัน','สองใจเป็นหนึ่ง'] },
    en: { s: ['twin','dual','pair','fire','wave','burn','flow','sync','two','echo','dash','join','steam','lava','ash','tide','heat','cool','spark','drip','link','team','both','bond','duet'],
          m: ['double','tandem','binary','flames','stream','united','mirror','rhythm','ignite','ripple','strike','partner','balance','yin yang','siblings','boiling','scorch','splash','torrent','inferno','monsoon','geyser','teamwork','in step','matched'],
          l: ['firestorm','waterwall','twinstrike','harmony','dualblade','tidalwave','backtoback','synchronize','fire and ice','steam engine','perfect balance','double trouble','side by side','hand in hand','lava meets sea','twin flames'] }
  },
  // บอสสุดท้าย: จักรพรรดิไร้เสียง — ผสมวรรณยุกต์ + Shift + ประโยคต่อเนื่อง (พิมพ์ผิดแล้วบอสฟื้นเลือด)
  overlord: {
    th: { s: ['เงียบ','ราชัน','ศาสตรา','อัสนี','มืดมิด','พิพากษา','ผนึกไว้','คทาคำ','เกราะดำ','อำนาจ','คำสาป','ข่มขวัญ','ฟ้าทมิฬ','ผู้คุม','แสงดับ','ดาบดำ','ยอดหอ','เงาหอ','ชะตา','มงกุฎ','วังวน','นิ่งงัน','คำสั่ง','ทลาย'],
          m: ['บัลลังก์ดำ','ประกาศิตเงา','คลื่นเงียบ','คำพิพากษา','เกราะอักษร','ดาบแม่นยำ','ผู้กลืนคำ','เสียงสูญหาย','ราชาเงามืด','สายฟ้าสีดำ','เปลวม่วงดำ','พายุไร้เสียง','ความแม่นยำ','ตั้งสติไว้','ทลายผนึกดำ','ปล่อยเสียง','หอคอยนีออน','แสงอรุณใหม่','นิรันดร์กาล','จังหวะนิ่ง','จักรพรรดิ','รัตติกาล','ตราประทับ','ผนึกสุดท้าย'],
          l: ['ความเงียบงันจะกลืนกินทุกถ้อยคำบนโลกใบนี้','นิ้วที่นิ่งและแม่นยำเท่านั้นที่จะผ่านด่านนี้ไปได้','บัลลังก์แห่งอักษรไม่เคยสั่นคลอนต่อหน้าผู้แพ้','ทุกตัวอักษรที่ผิดพลาดจะกลายเป็นพลังให้ข้า','ปลดปล่อยเสียงวรรณยุกต์คืนสู่นครนีออนอีกครั้ง','พายุอักษรสีม่วงโหมกระหน่ำเหนือยอดหอคอย','ไม่มีใครหนีพ้นคำพิพากษาแห่งจักรพรรดิไร้เสียง','จงพิมพ์ทุกตัวให้แม่นยำโดยไม่หวั่นไหวแม้แต่น้อย','แสงนีออนจะส่องสว่างอีกครั้งเมื่อผนึกแตกสลาย','เสียงแป้นพิมพ์แห่งความหวังจะทำลายความเงียบ','สิบนิ้วประสานใจหนึ่งเดียวฝ่าคลื่นพลังสุดท้าย','ความแม่นยำต่อเนื่องคือดาบที่คมที่สุดของนักพิมพ์','เงามืดบนยอดหอคอยกำลังสั่นสะเทือนด้วยคำพูดของเจ้า','คำสาปแห่งความเงียบจะจบลงในคืนนี้ด้วยมือของเจ้า','จงตั้งสมาธิและพิมพ์ประกาศิตให้ครบทุกตัวอักษร','ชัยชนะสุดท้ายเป็นของผู้ที่ไม่ยอมแพ้แม้เหลือเลือดหยดเดียว'] },
    en: { s: ['throne','silent','decree','crown','edict','reign','abyss','shroud','void','dread','oath','seal','wrath','judge','crest','omen','empire','doom','quiet','hush','mute','curse','fate','dawn'],
          m: ['silent king','dark decree','final trial','iron crown','neon tower','void pulse','shadow seal','last throne','pure focus','true strike','steady hand','sharp mind','end silence','final edict','royal guard','cosmic void','typing duel','calm rhythm','zero errors','perfect run','neon sunrise','final boss','crimson aura','eternal hush'],
          l: ['silence falls across the neon keyboard tower','every single mistake restores my dark power','only steady hands and pure focus can break this seal','type with precision and shatter the silent throne','the voices of the city wait for your final word','do not rush when accuracy is your sharpest blade','ten fingers united will end this eternal quiet','crimson lightning crackles around the highest spire','let every keystroke ring loud across the dark sky','no shadow can silence a fearless typist tonight','breathe deeply and finish the decree without error','one clean strike will shatter the royal barrier','the final trial tests your rhythm under pressure','dawn breaks over the neon skyline at last','precision conquers speed in the final battle','reclaim every lost voice with one flawless chain'] }
  }
};

const DEF = {
  th: ['กัน','ปัด','หลบ','รับ','ต้าน','ป้อง','บล็อก','ถอย','เบี่ยง','หยุด','สวน','เกราะ','โล่','ปัดป้อง'],
  en: ['block','dodge','parry','guard','evade','fend','ward','brace','duck','shift','deflect','shield','counter','halt']
};
const OVERLORD_DECREES = {
  th: [
    'เสียงแห่งนครนีออนจะไม่มีวันดับสูญไปกับความเงียบงัน',
    'จงพิมพ์ทุกถ้อยคำด้วยความแม่นยำเพื่อทลายบัลลังก์แห่งเงา',
    'ไม้เอกไม้โทไม้ตรีไม้จัตวาจะกลับคืนสู่ท้องฟ้าของเมืองนี้',
    'ทุกจังหวะบนแป้นพิมพ์คือประกายไฟที่ฉีกม่านความมืดให้แตกสลาย',
    'นิ้วที่สงบนิ่งและใจที่ไม่หวั่นไหวจะโค่นจักรพรรดิไร้เสียงลงได้',
    'แสงอรุณกำลังสาดส่องเหนือยอดหอคอยแป้นพิมพ์ในค่ำคืนสุดท้าย'
  ],
  en: [
    'The voices of the neon city will never fade into silence',
    'Type every single letter with calm focus to shatter the dark seal',
    'Steady hands and flawless rhythm will break the silent throne',
    'Every clean keystroke lights up the night above the highest tower',
    'No shadow decree can stop a typist who never loses composure',
    'Golden dawn rises across the skyline as the final curse falls'
  ]
};
const ULT = {
  th: ['พายุสายฟ้าฟาดลงกลางสนามรบ','หมัดมังกรเพลิงพุ่งทะยานสู่ท้องฟ้า','ดาบแห่งแสงจันทร์ตัดผ่านความมืด',
       'เปลวเพลิงแห่งนักรบไม่มีวันดับ','สายลมพัดพาคมดาบสู่ศัตรู','หมัดเหล็กทุบภูผาให้แหลกลาญ','แสงดาวนำทางสู่ชัยชนะ',
       'ทุกตัวอักษรคือคมดาบของข้า','นิ้วทั้งสิบร่ายรำบนแป้นพิมพ์','ฟ้าคำรามเมื่อข้าพิมพ์คำสุดท้าย','คลื่นยักษ์ถาโถมกลืนกินทุกสิ่ง',
       'ดาบนีออนผ่าฟ้าแยกเป็นสองซีก','ใจไม่สั่นมือไม่พลาดพิมพ์ให้สุด','เสียงแป้นพิมพ์ดังก้องทั่วเมือง','ไฟแห่งความมุ่งมั่นไม่มีวันมอด',
       'จงรับรู้พลังของผู้พิทักษ์อักษร','พายุหมุนแห่งคีย์บอร์ดทลายฟ้า','แสงตะวันส่องทะลุม่านหมอกมืด','จิตนิ่งดั่งน้ำมือไวดั่งลม',
       'อักษรไทยทุกตัวร่วมใจเป็นหนึ่ง','ฟันฝ่าทุกด่านจนถึงบัลลังก์บอส','หนึ่งคำสุดท้ายตัดสินชะตา'],
  en: ['Thunder breaks the silent night','The dragon rises from the burning sky','A blade of moonlight cuts the dark',
       'Steel and fire bend to my will','The storm answers my call','Every key strikes like lightning','Stars guide my final blow',
       'My fingers dance across the keys','Ten fingers one unstoppable will','The sky roars as I type my last word','A giant wave swallows the battlefield',
       'A neon blade splits the heavens','Calm mind and fearless hands','The sound of keys echoes through the city','The fire of my resolve never fades',
       'Witness the power of the keyboard guardian','A keyboard cyclone tears the sky apart','Sunlight breaks through the darkest fog','Still as water and swift as wind',
       'Every letter fights as one','No boss can stop this combo','One last word decides your fate']
};

/* ---------- รวมหมวดเป็นกองกลาง ---------- */
function mergeTiers(...cats) {
  const out = { s: [], m: [], l: [] };
  for (const t of ['s', 'm', 'l']) out[t] = [...new Set(cats.flatMap(c => c[t]))];
  return out;
}
const WORDS = {
  th: mergeTiers(...['fight', 'daily', 'top', 'home', 'bottom', 'shift', 'tone'].map(k => WORD_BANK.th[k])),
  en: mergeTiers(...['fight', 'daily', 'top', 'home', 'bottom'].map(k => WORD_BANK.en[k]))
};

/* ---------- กันคำซ้ำข้ามไฟต์ ----------
 * cur = คำที่ออกแล้วในไฟต์นี้, past = ชุดของไฟต์ก่อนหน้า (เก็บ WORD_HIST.keep ไฟต์)
 * fresh(list) คืนเฉพาะคำที่ยังไม่ออกในไฟต์นี้และ 2 ไฟต์ก่อน → ถ้าว่าง ลดเหลือ "ยังไม่ออกในไฟต์นี้" → ถ้ายังว่าง คืนทั้งหมด */
const WORD_HIST = {
  keep: 2, cur: new Set(), past: [],
  newFight() {
    if (!this.cur.size) return;
    this.past.unshift(this.cur); this.past.length = Math.min(this.past.length, this.keep);
    this.cur = new Set();
  },
  seen(t) { return this.cur.has(t) || this.past.some(s => s.has(t)); },
  mark(t) { this.cur.add(t); },
  fresh(list) {
    const a = list.filter(t => !this.seen(t));
    if (a.length) return a;
    const b = list.filter(t => !this.cur.has(t));
    return b.length ? b : list;
  },
  reset() { this.cur = new Set(); this.past = []; }
};

/* ---------- ชุดคำกำหนดเอง (Custom Word Pack) ---------- */
function buildCustomPool(rawText) {
  const tokens = String(rawText || '').split(/[\r\n,;\s]+/).map(s => s.trim()).filter(Boolean);
  const all = [...new Set(tokens)];
  if (!all.length) return null;
  const s = [], m = [], l = [];
  for (const w of all) {
    const n = [...w].length;
    if (n <= 4) s.push(w);
    else if (n <= 8) m.push(w);
    else l.push(w);
  }
  const byLen = [...all].sort((a, b) => [...a].length - [...b].length);
  return {
    s: s.length ? s : byLen.slice(0, Math.max(1, Math.ceil(byLen.length / 2))),
    m: m.length ? m : all,
    l: l.length ? l : byLen.slice(Math.floor(byLen.length / 2)),
    count: all.length
  };
}
