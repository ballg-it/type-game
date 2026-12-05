/* Pixel icons that stand in for emoji across the game.
   Every emoji the game prints (in HTML, innerHTML or textContent) is swapped for a small pixel-art span (.pxi)
   by a MutationObserver (PXI.scan / PXI.watch), so game code can keep writing '🪙 ' + coins.
   Enemy/boss emoji map to their real portraits in art/portraits/. Each drawn icon is a 12×12 grid (a few detailed ones are 16×16);
   one character = one pixel, colours from PAL ('.' = transparent). Rendered once to a data URL. */
(() => {
  const PAL = {
    k: '#1a1030', w: '#ffffff', W: '#dfe3ee', g: '#9aa3b5', G: '#4b5563',
    r: '#ef4444', R: '#991b1b', l: '#fca5a5', o: '#f97316', y: '#fde047', Y: '#eab308', O: '#a16207',
    b: '#38bdf8', B: '#1d4ed8', c: '#bae6fd', u: '#0c4a6e', n: '#4ade80', N: '#15803d', e: '#bbf7d0',
    p: '#a855f7', P: '#6b21a8', v: '#d8b4fe', m: '#f472b6', M: '#be185d',
    s: '#fcd9b6', S: '#d6a77a', t: '#a16a3a', T: '#5b3412', h: '#2b2140'
  };
  const D = {};
  const PALS = {};
  const def = (keys, rows, pal) => keys.split(' ').forEach(k => { D[k] = rows.trim().split(/\s+/); if (pal) PALS[k] = pal; });

  // element + trap icons (the word-slot badges use these too, via --ic-fire/water/wind/skull)
  def('🔥', `.....o...... ....oro..... ....orro.... ...orrro.o.. ..orryrooro. ..orryyrrro.
    .orryyyyrro. .orryywyyro. .oryywwyyro. .oryywwyyro. ..oryyyyro.. ...oooooo...`, { o: '#5c1a0a', r: '#e8432e', y: '#ffc23a', w: '#fff3c4' });
  def('💧', `.....oo..... ....obbo.... ....obbo.... ...obbbbo... ..obwbbbbo.. ..obwbbbbo..
    .obwbbbbbbo. .obwbbbbbdo. .obbbbbbbdo. ..obbbbbdo.. ...oddddo... ....oooo....`, { o: '#0b3554', b: '#3ab4f2', d: '#1574b8', w: '#e0f4ff' });
  def('🌪', `............ .ooooooo.... ogllllggo... .ooooooggo.. ........ogo. ..ooooooogo.
    .ogllllgggo. ..oooooooo.. ....ooooo... ...ollgggo.. ....ooooo... ............`, { o: '#0f3d22', g: '#45d16e', l: '#c8f7d6' });
  def('☠', `...oooooo... ..owwwwwwo.. .owwwwwwwwo. .owwwwwwwwo. .owrowworwo. .owoowwoowo.
    .owwwoowwwo. ..owwwwwwo.. ...owgwgwo.. ...owgwgwo.. ....ooooo... ............`, { o: '#1f0a0a', w: '#f5f5f4', g: '#a8a29e', r: '#ef4444' });

  def('🪙', `
    ...kkkkkk...
    ..kyyyyyyk..
    .kyyYYYYyOk.
    kyyYyyyyYyOk
    kyYyyOOyyYOk
    kyYyOyyOyYOk
    kyYyOyyOyYOk
    kyYyyOOyyYOk
    kyyYyyyyYyOk
    .kyOYYYYOOk.
    ..kOOOOOOk..
    ...kkkkkk...`);
  def('💎', `
    ............
    ...kkkkkk...
    ..kcwcbcck..
    .kcwccbbccB.
    kkkkkkkkkkkk
    kcwcbbbbcbBk
    .kcwbbbbbBk.
    ..kcbbbbBk..
    ...kcbbBk...
    ....kbBk....
    .....kk.....
    ............`);
  def('👑', `
    ............
    .k....k....k
    kyk..kyk..ky
    kyyk.kyk.kyy
    kyyykyyykyyy
    kyyyyyyyyyyy
    kyYryYbYyrYy
    kyyyyyyyyyyy
    kYYYYYYYYYYY
    kOOOOOOOOOOO
    .kkkkkkkkkkk
    ............`);
  def('⚔', `
    kW........Wk
    WWk......kWW
    .WWk....kWW.
    ..WWk..kWW..
    ...WWkkWW...
    ....WWWW....
    ....kWWk....
    ...kWWWWk...
    .ttWk..kWtt.
    ..tt....tt..
    .tOt....tOt.
    OO........OO`);
  def('⚡', `
    ......kkkk..
    .....kyyyk..
    ....kyyyk...
    ...kyyyk....
    ..kyyyykkk..
    .kyyyyyyyk..
    .kkkkyyyk...
    ....kyyk....
    ...kyyk.....
    ...kyk......
    ..kyk.......
    ..kk........`);
  def('♾', `
    ............
    ............
    ............
    .vvv....vvv.
    v...v..v...v
    v....vv....v
    v....vv....v
    v...v..v...v
    .vvv....vvv.
    ............
    ............
    ............`);
  def('⌨', `
    ............
    ............
    kkkkkkkkkkkk
    kWgWgWgWgWgk
    kWWWWWWWWWWk
    kgWgWgWgWgWk
    kWWWWWWWWWWk
    kWgWgggggWgk
    kWWWWWWWWWWk
    kkkkkkkkkkkk
    ............
    ............`);
  def('🛡', `
    kkkkkkkkkkkk
    kbbbbbyybbbk
    kbcbbbyybbBk
    kbcbbbyybbBk
    kyyyyyyyyyyk
    kyyyyyyyyyyk
    kbcbbbyybbBk
    .kbbbbyybBk.
    .kbbbbyybBk.
    ..kbbbyyBk..
    ...kbbyBk...
    ....kkkk....`);
  def('❤', `
    ............
    .kkk...kkk..
    krrlk.krrrk.
    krlrrkrrrrRk
    krrrrrrrrrRk
    krrrrrrrrrRk
    .krrrrrrrRk.
    ..krrrrrRk..
    ...krrrRk...
    ....krRk....
    .....kk.....
    ............`);
  def('🏠', `
    .....kk.....
    ....krrk....
    ...krrrrk...
    ..krrrrrrk..
    .krrrrrrrrk.
    kkkkkkkkkkkk
    .kWWWWWWWWk.
    .kWbbWWttWk.
    .kWbbWWttWk.
    .kWWWWWttWk.
    .kWWWWWttWk.
    .kkkkkkkkkk.`);
  def('🔴', `
    ............
    ....kkkk....
    ..kkrrrrkk..
    ..krlrrrrk..
    .krllrrrrRk.
    .krlrrrrrRk.
    .krrrrrrrRk.
    .krrrrrrRRk.
    ..krrrrRRk..
    ..kkRRRRkk..
    ....kkkk....
    ............`);
  def('🔵', `
    ............
    ....kkkk....
    ..kkbbbbkk..
    ..kbcbbbbk..
    .kbccbbbbBk.
    .kbcbbbbbBk.
    .kbbbbbbbBk.
    .kbbbbbbBBk.
    ..kbbbbBBk..
    ..kkBBBBkk..
    ....kkkk....
    ............`);
  def('🪽', `
    ..........kk
    ........kkWk
    ......kkWWWk
    ....kkWWWWk.
    ...kWWWWWgk.
    ..kWWWWWgk..
    .kWWWWWgWk..
    .kWWWgWWk...
    kWWgWWgk....
    kWgWWgk.....
    kgWgkk......
    .kkk........`);
  def('🎵', `
    ............
    .....kkkkkk.
    .....kppppk.
    .....kpkkkk.
    .....kpk..k.
    .....kpk..k.
    .....kpk..k.
    ..kkkkpk..k.
    .kpppppk.kk.
    .kpppppk.kk.
    ..kkkkk.....
    ............`);
  def('⏸', `
    ............
    ............
    ..kkk..kkk..
    ..kWk..kWk..
    ..kWk..kWk..
    ..kWk..kWk..
    ..kWk..kWk..
    ..kWk..kWk..
    ..kWk..kWk..
    ..kkk..kkk..
    ............
    ............`);
  def('🌐', `
    ....kkkk....
    ..kkbnnbkk..
    .kbbnnnbbbk.
    .knnnnbbbbk.
    knnnnnbbnnbk
    kbnnnbbbnnnk
    kbbnbbbbnnnk
    kbbbbbbnnnbk
    .kbbbbbnnbk.
    .kbbbbbbbbk.
    ..kkbbbbkk..
    ....kkkk....`);
  def('💀', `
    ...kkkkkk...
    ..kWWWWWWk..
    .kWWWWWWWWk.
    kWWWWWWWWWgk
    kWkkkWWkkkgk
    kWkrkWWkrkgk
    kWkkkWWkkkgk
    .kWWWkkWWgk.
    ..kWWWWWWk..
    ..kWkWkWgk..
    ..kWkWkWgk..
    ...kkkkkk...`);
  def('⚠', `
    .....kk.....
    ....kyyk....
    ....kyyk....
    ...kyyyyk...
    ...kykkyk...
    ..kyykkyyk..
    ..kyykkyyk..
    .kyyykkyyyk.
    .kyyyyyyyyk.
    kyyyykkyyyyk
    kyyyyyyyyyyk
    kkkkkkkkkkkk`);
  def('🎓', `
    ............
    .....kk.....
    ...kkhhkk...
    .kkhhhhhhkk.
    khhhhhhhhhhk
    .kkhhhhhhkky
    ...kkhhkk.ky
    ..khkkkkhkky
    ..khhhhhhk.y
    ..khhhhhhkyy
    ...kkkkkk.yy
    ............`);
  def('🐱 🐈', `
    .k........k.
    kok......kok
    kook....kook
    kooookkkoook
    kooooooooook
    kokkooookkok
    kokwooookwok
    kooooommoook
    kmmoookkoomm
    .koooooooook
    ..kkkkkkkkk.
    ............`);
  def('🐾', `
    ............
    ...kk..kk...
    ..kmmk.kmmk.
    k.kmmk.kmmk.
    mk.kk...kk.k
    mmk.......km
    kk..kkkk..km
    ...kmmmmk.kk
    ..kmmmmmmk..
    ..kmmmmmmk..
    ...kmkkmk...
    ....k..k....`);
  def('🤝', `
    ................
    ................
    ................
    kkkkk.......kkkk
    cbbbWkkkkkkkWvpk
    bbbbWssssssSWppk
    bbbbWsSkkkkSWppk
    BBBBWssssssskPPk
    kkkkkSsSsSssskkk
    ....ksSsSsSssk..
    ....ksSsSsSsk...
    .....kkSkSkk....
    .......k.k......
    ................
    ................
    ................`);
  def('🔒', `
    ....kkkk....
    ...kggggk...
    ..kgk..kgk..
    ..kgk..kgk..
    ..kgk..kgk..
    .kkkkkkkkkk.
    .kyyyyyyyOk.
    .kyyykkyyOk.
    .kyyykkyyOk.
    .kyyyykyyOk.
    .kOOOOOOOOk.
    .kkkkkkkkkk.`);
  def('⛩', `
    ............
    kkkkkkkkkkkk
    krrrrrrrrrrk
    .kkkkkkkkkk.
    ..kr..kr.kr.
    .kkkkkkkkkk.
    .krrrrrrrrk.
    ..kr....kr..
    ..kr....kr..
    ..kr....kr..
    ..kr....kr..
    .kkkk..kkkk.`);
  def('🏯', `
    .....kk.....
    ....kYYk....
    ..kkkkkkkk..
    .kPPPPPPPPk.
    ...kWWWWk...
    ...kWkkWk...
    .kkkkkkkkkk.
    kPPPPPPPPPPk
    ..kWWWWWWk..
    ..kWWkkWWk..
    ..kWWkkWWk..
    .kkkkkkkkkk.`);
  def('🥋', `
    .....kkkkkk.....
    ...kkWgkkgWkk...
    ..kWWWgkkgWWWk..
    .kWWWWWgkgWWWWk.
    kWWWWWWWgWWWWWWk
    kWWWkWWWWgWWkWWk
    kWWgkWWWWWgWkgWk
    kWgkkWWWWWWgkkgk
    kkk.kWWWWWWgk.kk
    ....khhhhhhhk...
    ....khhhkhhhk...
    ....kkkkhkhkk...
    .....kWkhkhkWk..
    .....kWkkkkkWk..
    .....kkk...kkk..
    ................`);
  def('🎉', `
    ......y..m..
    ..b......m..
    .........k..
    ....y...k...
    ......kk..b.
    ..m..kpkk...
    ....kppPk..y
    ...kpyppk...
    ..kppppk..m.
    .kpppmk.....
    kpPpPk...b..
    kkkkk.......`);
  def('🔊', `
    ............
    ....k.......
    ...kk....k..
    .kkWk..k..k.
    kWWWk...k.k.
    kWWWk.k.k.k.
    kWWWk.k.k.k.
    kWWWk...k.k.
    .kkWk..k..k.
    ...kk....k..
    ....k.......
    ............`);
  def('🔇', `
    ............
    ....k.......
    ...kk.......
    .kkWk.......
    kWWWk.r...r.
    kWWWk..r.r..
    kWWWk...r...
    kWWWk..r.r..
    .kkWk.r...r.
    ...kk.......
    ....k.......
    ............`);
  def('🇹🇭', `
    ............
    ............
    kkkkkkkkkkkk
    krrrrrrrrrrk
    kwwwwwwwwwwk
    kBBBBBBBBBBk
    kBBBBBBBBBBk
    kwwwwwwwwwwk
    krrrrrrrrrrk
    kkkkkkkkkkkk
    ............
    ............`);
  def('🇬🇧', `
    ............
    ............
    kkkkkkkkkkkk
    kwBBBrrBBBwk
    kBwBBrrBBwBk
    krrrrrrrrrrk
    krrrrrrrrrrk
    kBwBBrrBBwBk
    kwBBBrrBBBwk
    kkkkkkkkkkkk
    ............
    ............`);
  def('🔀', `
    ............
    .........k..
    kkk.....kbk.
    bbbk..kkbbbk
    kkkbkkbbbbk.
    ...kbbbk.k..
    ...kbbbk.k..
    kkkbkkbbbbk.
    bbbk..kkbbbk
    kkk.....kbk.
    .........k..
    ............`);
  def('🌈', `
    ............
    ...rrrrrr...
    ..rooooooor.
    .royyyyyyor.
    roynnnnnnyor
    roynbbbbnyor
    roynb..bnyor
    roynb..bnyor
    roynb..bnyor
    ............
    ............
    ............`);
  def('💨', `
    ............
    ......kkk...
    .....kWWWk..
    .kkkkkk.kWk.
    kWWWWWWWWk..
    .kkkkkkkk...
    kWWWWWWWWWk.
    .kkkkkkkkWk.
    .......kWk..
    ...kWWWk....
    ....kkk.....
    ............`);
  def('🗺', `
    ............
    kkkkkkkkkkkk
    kyyyykyyykyk
    kyyykyyyyykk
    kyyrkyyykyyk
    kyyykyykyyyk
    kyykyyykyyyk
    kykyyyrkyyyk
    kkyyyyykyyyk
    kyyyykyyyyyk
    kkkkkkkkkkkk
    ............`);
  def('💾', `
    kkkkkkkkkkk.
    kBBkWWWWkBBk
    kBBkWWkWkBBk
    kBBkWWkWkBBk
    kBBkkkkkkBBk
    kBBBBBBBBBBk
    kBkkkkkkkkBk
    kBkWWWWWWkBk
    kBkWggggWkBk
    kBkWWWWWWkBk
    kBkWggggWkBk
    kkkkkkkkkkkk`);
  def('🧘', `
    ....kkkk....
    ...kssssk...
    ...kskskk...
    ...kssssk...
    ....kkkk....
    ..kkppppkk..
    .kspppppppk.
    ksskpppkssk.
    kkkpppppkkk.
    .kppppppppk.
    kppkkkkkkppk
    kkk......kkk`);
  def('🍵', `
    ............
    ...k..k..k..
    ....k..k..k.
    ...k..k..k..
    ............
    kkkkkkkkkk..
    knnnnnnnnkkk
    kWWWWWWWWk.k
    kWWnWWWWWk.k
    kWWWWWWWWkkk
    .kWWWWWWk...
    ..kkkkkk....`);
  def('🧋', `
    .......kk...
    ......kk....
    ..kkkkkkkk..
    .kWWWWkWWWk.
    ..kooookok..
    ..kooookok..
    ..kooooook..
    ..kssssssk..
    ...kTsTsk...
    ...kTsTTk...
    ...ksTsTk...
    ....kkkk....`);
  def('🩸', `
    .....kk.....
    ....krrk....
    ....krrk....
    ...krrrrk...
    ..krlrrrrk..
    ..krlrrrrk..
    .krllrrrrRk.
    .krlrrrrrRk.
    .krrrrrrRRk.
    ..krrrrRRk..
    ...kRRRRk...
    ....kkkk....`);
  def('🔠', `
    kkkkkkkkkkkk
    koooooooooOk
    kokkkoooooOk
    kokokoooooOk
    kokkkokkkoOk
    kokokokoooOk
    kokokokkkoOk
    koooookookOk
    kooooookkkOk
    koooooooooOk
    kOOOOOOOOOOk
    kkkkkkkkkkkk`);
  def('❓', `
    ...kkkkk....
    ..kbbbbbk...
    .kbbkkkbbk..
    .kbk...kbk..
    ..k...kbbk..
    .....kbbk...
    ....kbbk....
    ....kbbk....
    .....kk.....
    ....kbbk....
    ....kbbk....
    .....kk.....`);
  def('🤖', `
    .....kk.....
    .....by.....
    ..kkkkkkkk..
    .kggggggggk.
    kgkkkggkkkgk
    kgkbkggkbkgk
    kgkkkggkkkgk
    kggggggggggk
    kgkkkkkkkkgk
    kggggggggggk
    .kkkkkkkkkk.
    ............`);
  def('🧊', `
    ..kkkkkkkk..
    .kcccccccck.
    kcwccccccbBk
    kkkkkkkkkkBk
    kcwbbbbbbkBk
    kcwbbbbbbkBk
    kcbbbbbbbkBk
    kcbbbbbbbkBk
    kcbbbbbbbkBk
    kbbbbbbbbkk.
    kkkkkkkkkk..
    ............`);
  def('⏭', `
    ............
    ............
    .kk...kk..kk
    .kWk..kWk.kW
    .kWWk.kWWkkW
    .kWWWkkWWWkW
    .kWWWkkWWWkW
    .kWWk.kWWkkW
    .kWk..kWk.kW
    .kk...kk..kk
    ............
    ............`);
  def('🐟', `
    ............
    ............
    ....kkkk..k.
    ..kkbbbbkkbk
    .kbbbbbbbkbk
    kwkbbbbbbbbk
    kbbbbbbbbkbk
    .kccccccckbk
    ..kkcccckk.k
    ....kkkk....
    ............
    ............`);
  def('♨', `
    ..m...m...m.
    ...m...m...m
    ..m...m...m.
    ...m...m...m
    ..m...m...m.
    ............
    .kkkkkkkkkk.
    kbbbbbbbbbbk
    kcbbbbbbbbBk
    .kbbbbbbbBk.
    ..kkkkkkkk..
    ............`);
  def('🎲', `
    ............
    .kkkkkkkkkk.
    .kWWWWWWWWk.
    .kWrWWWWWWk.
    .kWWWWWWWWk.
    .kWWWrrWWWk.
    .kWWWrrWWWk.
    .kWWWWWWWWk.
    .kWWWWWWrWk.
    .kWWWWWWWWk.
    .kgggggggggk
    ..kkkkkkkkk.`);
  def('😴', `
    ........kkkk
    ...kkkk...k.
    .kkyyyykkk..
    .kyyyyyyk.kk
    kyyyyyyyyk..
    kyykkyykkyk.
    kyyyyyyyyyk.
    kyyyyyyyyyk.
    kyyyykkyyyk.
    .kyyyyyyyk..
    ..kkyyyykk..
    ....kkkk....`);
  def('🔄 🔁', `
    ............
    ...kkkkk.k..
    ..knnnnnknk.
    .knkkkkknnk.
    .knk..knnnk.
    .knk...kkkk.
    .kkkk...knk.
    .knnnk..knk.
    .knnkkkkknk.
    .knknnnnnk..
    ..k.kkkkk...
    ............`);
  def('✨', `
    ....y.......
    ....y.......
    ..yywyy.....
    ....y.......
    ....y....y..
    ........yyy.
    .......yywyy
    ..y.....yyy.
    .yyy.....y..
    ..y.........
    ............
    ............`);
  def('🎮', `
    ............
    ............
    ..kkkkkkkk..
    .kppppppppk.
    kppwppppyppk
    kpwwwpppprpk
    kppwpppbppkk
    kpppppppgppk
    kppppkkpppkk
    kpppk..kpppk
    .kkk....kkk.
    ............`);
  def('👊', `
    ............
    ...kkkkkkk..
    ..ksksksksk.
    ..kssssssssk
    .kSkkkkkkssk
    .ksssssskssk
    .kssssssssk.
    .kSssssssk..
    ..kSSSSSk...
    ..kbbbbbk...
    ..kbbbbbk...
    ..kkkkkkk...`);
  def('💪', `
    ............
    ......kkk...
    .....kssk...
    ....kssk....
    ....kssk.kk.
    ...ksssskssk
    ..ksssssssSk
    .ksskksssssk
    kssk.kssssSk
    kSk...kSSSk.
    .k.....kkk..
    ............`);
  def('🔗', `
    ................
    .......kkkkk....
    ......kwwWWWk...
    .....kwWkkkWgk..
    .....kwk...kgk..
    ...kkkWk...kGk..
    ..kwwWWkk..kGk..
    .kwWkkkWkkkgGk..
    .kwk..kkgGGGk...
    .kWk...kGkkk....
    .kWk...kGk......
    .kWgkkkgGk......
    ..kgGGGGk.......
    ...kkkkk........
    ................
    ................`);
  def('📜', `
    ............
    .kkkkkkkkk..
    kyykyyyyyyk.
    kkykyyyyyyk.
    ..kykkkkyyk.
    ..kyyyyyyyk.
    ..kykkkkkyk.
    ..kyyyyyyyk.
    ..kykkkyyyk.
    ..kyyyyyyykk
    ..kyyyyyyyky
    ...kkkkkkkk.`);
  def('🚶', `
    .....kk.....
    ....kssk....
    ....kssk....
    .....kk.....
    ....kbbk....
    ...kbbbbk...
    ..kskbbksk..
    ....kbbk....
    ....kGGk....
    ...kGkkGk...
    ...kGk.kGk..
    ..kkk...kkk.`);
  def('📦', `
    ............
    ..kkkkkkkk..
    .ktttyyttTk.
    ktttttyyttTk
    kkkkkkkkkkkk
    kttttyytttTk
    kttttkkttttk
    kttttyytttTk
    kttttttttTTk
    kTTTTTTTTTTk
    kkkkkkkkkkkk
    ............`);
  def('🛁', `
    ..b..b......
    .b..b..kk...
    ..b..b.kW...
    .......kW...
    kkkkkkkkkkkk
    kWccbcbcccWk
    kWWWWWWWWWWk
    kWWWWWWWWWgk
    .kWWWWWWWgk.
    ..kkkkkkkk..
    ..k......k..
    ............`);
  def('🃏', `
    .kkkkkkkk...
    .kWWWWWWkk..
    .kWrWWWWkpk.
    .kWWWWWWkpk.
    .kWWrrWWkpk.
    .kWrrrrWkpk.
    .kWWrrWWkpk.
    .kWWWWWWkpk.
    .kWWWWrWkpk.
    .kWWWWWWkkk.
    .kkkkkkkk...
    ............`);
  def('💥', `
    y....k....y.
    .y..kyk..y..
    ...kyok.k...
    .kkyyoyky.k.
    kyyoowooyyk.
    .kyowwwwoyk.
    .kyowwwwoyyk
    kyyoowooyyk.
    .kkyyoyykkk.
    ...kyk.kk...
    .y..k....y..
    y.........y.`);
  def('⏳', `
    kkkkkkkkkkkk
    .kttttttttk.
    ..kyyyyyyk..
    ..kyyyyyyk..
    ...kyyyyk...
    ....kyyk....
    ....kWyk....
    ...kWWyWk...
    ..kWWWyWWk..
    ..kWWyyyWk..
    .kttttttttk.
    kkkkkkkkkkkk`);
  def('🗑', `
    ....kkkk....
    kkkkkkkkkkkk
    kgggggggggGk
    kkkkkkkkkkkk
    .kWgWgWgWgk.
    .kWgWgWgWgk.
    .kWgWgWgWgk.
    .kWgWgWgWgk.
    .kWgWgWgWgk.
    .kWgWgWgWgk.
    .kggggggggk.
    ..kkkkkkkk..`);
  def('🚪', `
    ..kkkkkkkk..
    ..kttttttk..
    ..ktTTTTtk..
    ..ktTttTtk..
    ..ktTTTTtk..
    ..kttttytk..
    ..ktTTTTtk..
    ..ktTttTtk..
    ..ktTttTtk..
    ..ktTTTTtk..
    ..kttttttk..
    kkkkkkkkkkkk`);
  def('📤', `
    .....kk.....
    ....knnk....
    ...knnnnk...
    ..kkknnkkk..
    ....knnk....
    ....knnk....
    kkk.kkkk.kkk
    kbk......kbk
    kbbbbbbbbbbk
    kbbBBBBBBbbk
    kBBBBBBBBBBk
    kkkkkkkkkkkk`);
  def('📋', `
    ....kkkk....
    .kkkkggkkkk.
    .kttkkkkttk.
    .ktWWWWWWtk.
    .ktWkkkkWtk.
    .ktWWWWWWtk.
    .ktWkkkkWtk.
    .ktWWWWWWtk.
    .ktWkkkWWtk.
    .ktWWWWWWtk.
    .kttttttttk.
    .kkkkkkkkkk.`);
  def('🏆', `
    .kkkkkkkkkk.
    kkyyyyyyyykk
    kykyyyyyYkyk
    kykyyyyyYkyk
    .kkyyyyyYkk.
    ...kyyyYk...
    ....kyYk....
    .....kk.....
    ....kYYk....
    ...kkkkkk...
    ..kttttttk..
    ..kkkkkkkk..`);
  def('🚫', `
    ...kkkkkk...
    ..krrrrrrk..
    .krrkkkkrrk.
    krrk...krrrk
    krk...krrrrk
    krk..krrk.rk
    kr.krrk..krk
    krrrrk...krk
    krrrk...krrk
    .krrkkkkrrk.
    ..krrrrrrk..
    ...kkkkkk...`);
  def('🔨', `
    ..kkkkkkk...
    .kggggggGk..
    kWggggggGGk.
    kgggggggGGk.
    .kkkktkkkk..
    ....ktk.....
    ....ktk.....
    ....ktk.....
    ....ktk.....
    ....ktk.....
    ....ktk.....
    ....kkk.....`);
  // PvP room-code animals
  def('🐘', `
    ............
    ...kkkkkk...
    ..kgggggggk.
    .kggggkggggk
    kgggggggggGk
    kggkggggggGk
    kgk.kggggggk
    kgk.kgGkkgGk
    kgk.kgk..kgk
    .k..kkk..kkk
    ............
    ............`);
  def('🐴', `
    ......kk....
    .....ktk....
    ....kttTk...
    ...kttktk...
    ..kttttTk...
    .kttktTTk...
    ktttkTTTk...
    kTTk.kTTTkk.
    .kk..kttttTk
    .....kttttTk
    .....ktk.ktk
    .....kkk.kkk`);
  def('🐦', `
    ............
    ....kkk.....
    ...kGGGk....
    ..kGkGGGk...
    kkGGGGGGGk..
    .kkGGGGGGGk.
    ...kGGGgGGGk
    ...kGGgGGGGk
    ....kGGGGGk.
    .....kykyk..
    .....kk.kk..
    ............`);
  def('🐻', `
    .kk......kk.
    kttk....kttk
    ktTkkkkkkTtk
    .kttttttttk.
    kttkttttkttk
    kttttttttttk
    kttttsssttTk
    kttttskstttk
    .kttsssssTk.
    ..kkTTTTkk..
    ....kkkk....
    ............`);
  def('🦉', `
    .k........k.
    .kk......kk.
    .kTkkkkkkTk.
    kTwwwTTwwwTk
    kTwkwTTwkwTk
    kTwwwyywwwTk
    .kTTTyyTTTk.
    .ktsttttstk.
    .kttsttsttk.
    .ktttsstttk.
    ..kkykkykk..
    ............`);
  def('🦁', `
    ..kOOOOOOk..
    .kOOyyyyOOk.
    kOOyyyyyyOOk
    kOykyyyykyOk
    kOyyyyyyyyOk
    kOyyykkyyyOk
    kOyyyyyyyyOk
    kOOyykkyyOOk
    .kOOyyyyOOk.
    ..kOOOOOOk..
    ...kkkkkk...
    ............`);
  def('🦒', `
    .k.k........
    .kkkk.......
    kyyykk......
    kyykyk......
    .kyyyk......
    ..kyOk......
    ..kyyk......
    ..kOyykkkkk.
    ..kyyyOyyOyk
    ..kyOyyyOyyk
    ..kyk.kyk.ky
    ..kkk.kkk.kk`);
  def('🐒', `
    ............
    ...kkkkkk...
    .kktttttttkk
    ktktssssktkt
    kttskssksttk
    .kssssssssk.
    .ksssTTsssk.
    ..ksskksssk.
    ...kssssk...
    ....kkkk....
    ............
    ............`);
  def('🐍', `
    ............
    ......kkkk..
    .....knnnnk.
    ....knkknnk.
    ....knnnnk.r
    ...knnnnk..r
    ..knnnk.....
    ..knnk......
    ..knnnkkkk..
    ...knnnnnnk.
    k...kkknnnk.
    kNNNNNNNNk..`);
  def('🐄', `
    ..k......k..
    .kWkkkkkkWk.
    ..kWWhWWWk..
    .kWhhWWWWWk.
    .kWkWWWWkWk.
    .kWWWWhWWWk.
    ..kmmmmmmk..
    ..kmkmmkmk..
    ..kmmmmmmk..
    ...kkkkkk...
    ............
    ............`);
  def('🦘', `
    .....kk.....
    ....ktk.....
    ...kttkk....
    ..kktttk....
    .....kttk...
    ....ktttk...
    ...kttttk...
    ...ksttttk..
    ...kssttttk.
    ....kktttTk.
    ...kkk.kTTk.
    ..kkkk..kk..`);
  def('🦈', `
    ............
    ......k.....
    .....kgk....
    ....kggk....
    ..kkggggkk.k
    .kggggggggkg
    kgkgggggggg.
    kWWWWWWggkgk
    .kWkWkWWk..k
    ..kkkkkk....
    ............
    ............`);
  def('🐢', `
    ............
    ....kkkk....
    ...kNnNnk...
    ..kNnNnNnk..
    .kNnNnNnNnk.
    .kNNNNNNNNkk
    knnnnnnnnnnk
    kk.knk.knkkk
    ...kk..kk...
    ............
    ............
    ............`);
  def('🦆', `
    ............
    ...kkk......
    ..knnnk.....
    ..knknkk....
    ..knnnooo...
    ...knnkkk...
    ...kWWk.....
    .kkWWWWkkk..
    kWWWWWWWWWk.
    kWWWWWWWWgk.
    .kWWWWWWgk..
    ..kkkkkkk...`);

  // enemy / boss emoji → their portraits (round crop)
  const PORT = { '🔨': 'bandit', '👻': 'ghost', '👹': 'oni', '👸': 'queen', '🪞': 'mirror', '👁': 'phantom', '🤡': 'jester', '👯': 'twins', '👑': 'overlord' };
  delete D['🔨'];
  delete D['👑'];

  const cache = {};
  function url(key) {
    if (cache[key]) return cache[key];
    const rows = D[key]; if (!rows) return null;
    const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => { const col = (PALS[key] || PAL)[ch]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }));
    return cache[key] = c.toDataURL();
  }
  const norm = s => s.replace(/️/g, '');
  const KEYS = [...Object.keys(D), ...Object.keys(PORT)].sort((a, b) => b.length - a.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RE = new RegExp('(' + KEYS.map(esc).join('|') + ')\\uFE0F?', 'gu');
  const TEST = new RegExp(RE.source, 'u');
  // <span class="pxi"><i>🪙</i></span>: the emoji stays in the DOM (textContent, copy, screen readers)
  // but is drawn at font-size 0; the span shows the pixel icon (or the portrait) as its background.
  const src = k => PORT[k] ? `art/portraits/${PORT[k]}.png` : url(k);
  function html(e, cls = '') {
    const k = norm(e), u = src(k);
    return u ? `<span class="pxi${PORT[k] ? ' pxp' : ''} ${cls}" style="background-image:url('${u}')"><i>${k}</i></span>` : e;
  }
  function el(k) {
    const sp = document.createElement('span'), i = document.createElement('i');
    sp.className = PORT[k] ? 'pxi pxp' : 'pxi'; sp.style.backgroundImage = `url('${src(k)}')`;
    i.textContent = k; sp.appendChild(i);
    return sp;
  }
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'TITLE', 'CANVAS']);
  function swapText(t) {
    const s = t.nodeValue; if (!s || !TEST.test(s)) return;
    const p = t.parentNode; if (!p || SKIP.has(p.nodeName) || p.closest && p.closest('svg, .pxi')) return;
    const f = document.createDocumentFragment(); let last = 0;
    s.replace(RE, (m, k, i) => { if (i > last) f.appendChild(document.createTextNode(s.slice(last, i))); f.appendChild(el(norm(k))); last = i + m.length; return m; });
    if (last < s.length) f.appendChild(document.createTextNode(s.slice(last)));
    p.replaceChild(f, t);
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) return swapText(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName) || root.nodeName === 'svg') return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (TEST.test(n.nodeValue)) list.push(n);
    list.forEach(swapText);
  }
  function watch(root = document.body) {
    scan(root);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') swapText(m.target); else m.addedNodes.forEach(scan); } })
      .observe(root, { childList: true, subtree: true, characterData: true });
  }
  window.PXI = { url, src, html, scan, watch, keys: KEYS, PORT };
})();
