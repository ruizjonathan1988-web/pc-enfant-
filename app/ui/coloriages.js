'use strict';
// ======================================================================
// COLORIAGES : tout est fabriqué par Flocon (aucune image prise ailleurs).
// - Mandalas générés à l'infini (symétrie, nombre d'anneaux).
// - Pixel art à numéros (des dessins en pixels faits pour Flocon).
// - Coloriages magiques : chaque zone porte un calcul ou une forme verbale,
//   le résultat donne la couleur (tables, additions, conjugaison, nature des mots).
// D'abord : « Imprimer pour colorier aux feutres ». Colorier à l'écran est possible aussi.
// ======================================================================
/* global S, F, A, esc, entete, toast, render, pluieDeFlocons */

// ---------- Les dessins en pixels (faits pour Flocon) ----------
const SPRITES = {
  champignon: { nom: 'Le champignon', couleurs: { '.': '#CFEFFF', R: '#E53935', W: '#FFFFFF', B: '#F3D9B1', K: '#3B2A20' }, lignes: [
    '......RRRR......', '....RRRRRRRR....', '...RRWWRRRRRR...', '..RRWWWWRRWWRR..', '..RRWWWWRRWWWR..', '.RRRRWWRRRRWWRR.', '.RRRRRRRRRRRRRR.', '.RRWWRRRRRRRRRR.',
    '.RWWWWRRRWWRRRR.', '..RWWRRRRWWWRR..', '....BBBBBBBB....', '....BBKBBKBB....', '....BBKBBKBB....', '....BBBBBBBB....', '.....BBBBBB.....', '................'] },
  fusee: { nom: 'La fusée', couleurs: { '.': '#1B2559', R: '#E53935', W: '#ECEFF4', B: '#4FC3F7', O: '#FF9800', Y: '#FFEB3B' }, lignes: [
    '.......RR.......', '......RRRR......', '......WWWW......', '.....WWWWWW.....', '.....WWBBWW.....', '.....WBBBBW.....', '.....WWBBWW.....', '.....WWWWWW.....',
    '.....WWWWWW.....', '....RWWWWWWR....', '...RRWWWWWWRR...', '...RR.WWWW.RR...', '......OYYO......', '.......OO.......', '......O..O......', '................'] },
  chat: { nom: 'Le chat', couleurs: { '.': '#FFF3E0', K: '#3E2723', O: '#FF9F43', G: '#2ECC71', P: '#FF6B9D', W: '#FFFFFF' }, lignes: [
    '................', '..K.........K...', '..KK.......KK...', '..KOK.....KOK...', '..KOOKKKKKOOK...', '..KOOOOOOOOOK...', '.KOOGOOOOOGOOK..', '.KOOGOOOOOGOOK..',
    '.KOOOOOPPOOOOK..', '.KOWOOOOOOOWOK..', '..KOOOWWWOOOK...', '...KKOOOOOKK....', '.....KKKKK......', '................'] },
  poisson: { nom: 'Le poisson', couleurs: { '.': '#B3E5FC', B: '#1E88E5', O: '#FF7043', W: '#FFFFFF', K: '#111111', Y: '#FFD54F' }, lignes: [
    '................', '.......BBB......', '.....BBBBBB.....', '.O..BBWBBBBB....', '.OOBBBKWBBBBBB..', '.OOOBBBBBBYYBBB.', '.OOOBBBBBBYYBBB.', '.OOBBBBBBBBBBB..',
    '.O..BBBBBBBBB...', '.....BBBBBB.....', '.......BBB......', '................'] },
  glace: { nom: 'La glace', couleurs: { '.': '#E8F5E9', P: '#F48FB1', W: '#FFFFFF', R: '#C62828', C: '#D7A86E', Y: '#8D6E63' }, lignes: [
    '................', '.....PPPPP......', '....PPWPPPP.....', '...PPPPPPRPP....', '...PPRPPPPPP....', '....CCCCCCC.....', '....YCCYCCY.....', '.....CYCCYC.....',
    '.....CCYCC......', '......CYC.......', '......CCC.......', '.......C........', '................'] },
  maison: { nom: 'La maison', couleurs: { '.': '#BBDEFB', R: '#C0392B', W: '#FFF8E1', B: '#64B5F6', M: '#8D6E63', G: '#66BB6A' }, lignes: [
    '.......R........', '......RRR.......', '.....RRRRR......', '....RRRRRRR.....', '...RRRRRRRRR....', '..RRRRRRRRRRR...', '...WWWWWWWWW....', '...WBBWWWBBW....',
    '...WBBWWWBBW....', '...WWWWWWWWW....', '...WWWMMWWWW....', '...WWWMMWWWW....', 'GGGGGGMMGGGGGGGG', 'GGGGGGGGGGGGGGGG'] },
  arbre: { nom: 'L’arbre', couleurs: { '.': '#E3F2FD', V: '#43A047', L: '#81C784', R: '#E53935', M: '#6D4C41', G: '#9CCC65' }, lignes: [
    '.....VVVVV......', '...VVVLLVVVV....', '..VVLLVVVRVVV...', '.VVVVVVRVVLLVV..', '.VVRVVVVVVVVVV..', '.VVVVLLVVVRVVV..', '..VVVVVVVVVVV...', '...VVVVRVVVV....',
    '.....VMMMV......', '.......MM.......', '.......MM.......', '......MMMM......', 'GGGGGGGGGGGGGGGG'] },
  chouette: { nom: 'La chouette', couleurs: { '.': '#DCEBFF', M: '#8D6E63', L: '#E8CFA8', W: '#FFFFFF', K: '#2B2118', Y: '#FFB300' }, lignes: [
    '................', '...M........M...', '...MM......MM...', '...MMMMMMMMMM...', '..MMWWWMMWWWMM..', '..MWWKKWWKKWWM..', '..MWWKKWWKKWWM..', '..MMWWWYYWWWMM..',
    '..MMMMMYYMMMMM..', '..MMLLLLLLLLMM..', '..MLMLMLLMLMLM..', '..MLLMLMMLMLLM..', '..MMLLLLLLLLMM..', '...MMMMMMMMMM...', '....YY....YY....', '................'] },
  baleine: { nom: 'La baleine', couleurs: { '.': '#BFE9FF', B: '#3F7FD0', L: '#DDF1FF', W: '#FFFFFF', K: '#10233F', C: '#7FD4FF' }, lignes: [
    '.....C....C.....', '......C..C......', '.......CC...B..B', '.......CC...BBBB', '....BBBBBBB..BB.', '..BBBBBBBBBBBBB.', '.BBWKBBBBBBBBB..', 'BBBBBBBBBBBBBBB.',
    'BBLLLLLLLBBBBBB.', '.BLLLLLLLLBBBB..', '..LLLLLLLLLB....', '....BBBBBB......'] },
  cactus: { nom: 'Le cactus', couleurs: { '.': '#FFF3D6', G: '#43A047', L: '#9CCC65', P: '#FF6B9D', M: '#C1693C', S: '#E8C07D' }, lignes: [
    '................', '.......PP.......', '......PPPP......', '.......GG.......', '......GGLG......', '..GG..GGLG......', '..GL..GGLG..GG..', '..GL..GGLG..GL..',
    '..GGGGGGLG..GL..', '...GGGGGLGGGGG..', '......GGLGGGG...', '......GGLG......', '....MMMMMMMM....', '.....MMMMMM.....', '.....MMMMMM.....', 'SSSSSSSSSSSSSSSS'] },
  papillon: { nom: 'Le papillon', couleurs: { '.': '#E8F8E8', P: '#E040A0', O: '#FF9800', Y: '#FFEB3B', K: '#3B2A20', V: '#7E57C2' }, lignes: [
    '................', '......K..K......', '.PPP...KK...PPP.', 'PPOPP..KK..PPOPP', 'POYOPP.KK.PPOYOP', 'PPOPPP.KK.PPPOPP', 'PPPPPP.KK.PPPPPP', '.PPPPPPKKPPPPPP.',
    '..VVVV.KK.VVVV..', '.VVYVVVKKVVVYVV.', '.VVVVV.KK.VVVVV.', '..VVV..KK..VVV..', '.......KK.......', '................'] },
  robot: { nom: 'Le robot', couleurs: { '.': '#E3F2FD', S: '#B0BEC5', D: '#455A64', R: '#E53935', Y: '#FFD54F', B: '#4FC3F7' }, lignes: [
    '.......RR.......', '.......DD.......', '...SSSSSSSSSS...', '...SBBSSSSBBS...', '...SBBSSSSBBS...', '...SSSSSSSSSS...', '...SSDDDDDDSS...', '...SSSSSSSSSS...',
    '......DDDD......', '.DSSSSSSSSSSSSD.', '.DSSRRSSSSYYSSD.', '.DSSRRSSSSYYSSD.', '.DSSSSSSSSSSSSD.', '...SSSSSSSSSS...', '...DDD....DDD...', '..DDDD....DDDD..'] },
  voiture: { nom: 'La voiture', couleurs: { '.': '#DFF3FF', R: '#E53935', B: '#90CAF9', K: '#263238', G: '#CFD8DC', Y: '#FFD54F' }, lignes: [
    '................', '................', '.....RRRRRR.....', '....RBBRRBBR....', '...RBBBRRBBBR...', '.RRRRRRRRRRRRRR.', 'YRRRRRRRRRRRRRRY', 'RRRRRRRRRRRRRRRR',
    '.RKKKRRRRRRKKKR.', '..KGK......KGK..', '..KKK......KKK..', '................'] },
  pingouin: { nom: 'Le pingouin', couleurs: { '.': '#D6F0FF', K: '#263238', W: '#FFFFFF', Y: '#FF9800', C: '#9FD8F5', R: '#E53935' }, lignes: [
    '................', '......KKKK......', '.....KKKKKK.....', '....KKWKKWKK....', '....KKKYYKKK....', '....RRRRRRRR....', '...KKWWWWWWKK...', '..KKWWWWWWWWKK..',
    '..KKWWWWWWWWKK..', '..KKWWWWWWWWKK..', '...KWWWWWWWWK...', '...KKWWWWWWKK...', '....KKKKKKKK....', '....YYY..YYY....', 'CCCCCCCCCCCCCCCC'] },
  fraise: { nom: 'La fraise', couleurs: { '.': '#FFF0F5', R: '#E53935', D: '#B71C1C', Y: '#FFEB3B', G: '#43A047', L: '#8BC34A' }, lignes: [
    '.......GG.......', '....LGGGGGGL....', '...GGLGGGGLGG...', '..RRRRGGGGRRRR..', '.RRYRRRRRRRYRDD.', '.RRRRRYRRYRRRRD.', '.RYRRRRRRRRRRYD.', '.RRRRYRRRRYRRRD.',
    '..RRRRRRRRRRRD..', '..RYRRRYRRRYDD..', '...RRRRRRRRDD...', '....RRYRRYDD....', '.....RRRRDD.....', '......RRDD......'] },
  chateau: { nom: 'Le château', couleurs: { '.': '#CDEBFF', S: '#B0BEC5', B: '#6D4C41', R: '#E53935', Y: '#FFD54F', G: '#66BB6A' }, lignes: [
    '.......BRR......', '.......BRRR.....', '.......B........', '......SSSS......', '.S.S..SSSS..S.S.', '.SSSS.SYYS.SSSS.', '.SYSS.SSSS.SSYS.', '.SSSSSSSSSSSSSS.',
    '.SBSSSSSSSSSSBS.', '.SSSSSSBBSSSSSS.', '.SSSSSBBBBSSSSS.', '.SSSSSBBBBSSSSS.', '.SSSSSBBBBSSSSS.', 'GGGGGGGGGGGGGGGG'] }
};
const PALETTE_LIBRE = ['#E53935', '#FF7043', '#FFB300', '#FFEB3B', '#9CCC65', '#43A047', '#26A69A', '#4FC3F7', '#1E88E5', '#3949AB', '#8E24AA', '#F06292', '#8D6E63', '#FFFFFF', '#9E9E9E', '#212121'];

// ---------- Les étiquettes des coloriages magiques ----------
const MAGIE = {
  tables25: { nom: 'Tables de 2 à 5', valeurs: [8, 10, 12, 15, 16, 20, 18], etiquette: (v, h) => { const l = []; for (let a = 2; a <= 5; a++) if (v % a === 0 && v / a <= 10) l.push(a + ' × ' + v / a); return l[Math.floor(h() * l.length)] || String(v); } },
  tables69: { nom: 'Tables de 6 à 9', valeurs: [24, 36, 42, 48, 56, 63, 54], etiquette: (v, h) => { const l = []; for (let a = 6; a <= 9; a++) if (v % a === 0 && v / a <= 10) l.push(a + ' × ' + v / a); return l[Math.floor(h() * l.length)] || String(v); } },
  additions: { nom: 'Additions', valeurs: [25, 40, 50, 75, 100, 60, 90], etiquette: (v, h) => { const a = 5 + Math.floor(h() * (v - 9)); return a + ' + ' + (v - a); } },
  conjugaison: { nom: 'Présent, futur, imparfait', categories: true, valeurs: ['présent', 'futur', 'imparfait', 'passé composé', 'infinitif', 'impératif'], mots: {
    présent: ['je chante', 'tu finis', 'il va', 'nous sommes', 'vous faites', 'elles ont', 'je prends', 'tu dis', 'on peut', 'ils viennent'],
    futur: ['je chanterai', 'tu finiras', 'il ira', 'nous serons', 'vous ferez', 'elles auront', 'je prendrai', 'tu diras', 'on pourra', 'ils viendront'],
    imparfait: ['je chantais', 'tu finissais', 'il allait', 'nous étions', 'vous faisiez', 'elles avaient', 'je prenais', 'tu disais', 'on pouvait', 'ils venaient'],
    'passé composé': ['j’ai chanté', 'tu as fini', 'il est allé', 'nous avons été', 'vous avez fait', 'elles ont eu', 'j’ai pris', 'tu as dit', 'on a pu', 'ils sont venus'],
    infinitif: ['chanter', 'finir', 'aller', 'être', 'faire', 'avoir', 'prendre', 'dire', 'pouvoir', 'venir'],
    impératif: ['chante !', 'finis !', 'va !', 'sois sage !', 'faites vite !', 'prends !', 'dis-moi !', 'venez !', 'allons-y !', 'mangeons !'] } },
  natures: { nom: 'Nature des mots', categories: true, valeurs: ['nom', 'verbe', 'adjectif', 'déterminant', 'pronom', 'adverbe'], mots: {
    nom: ['château', 'lune', 'girafe', 'cahier', 'forêt', 'musique', 'pirate', 'nuage'],
    verbe: ['courir', 'dessine', 'chantons', 'mangeait', 'partir', 'rêvent', 'nage', 'construire'],
    adjectif: ['joyeux', 'immense', 'rouge', 'rapide', 'douce', 'étrange', 'minuscule', 'brillant'],
    déterminant: ['le', 'une', 'des', 'ces', 'mon', 'leurs', 'cette', 'un'],
    pronom: ['il', 'nous', 'elles', 'tu', 'je', 'vous', 'on', 'ils'],
    adverbe: ['vite', 'très', 'souvent', 'hier', 'loin', 'bien', 'toujours', 'demain'] } }
};
const COL = { pinceau: 0, peint: {}, verifie: false };
function hasardC(graine) { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Mandalas ----------
function mandala(graine, sym, anneaux) {
  const h = hasardC(graine); const R = 300, c = 310; const zones = []; let n = 0;
  const pt = (r, a) => [(c + r * Math.cos(a)).toFixed(1), (c + r * Math.sin(a)).toFixed(1)];
  const ajout = (d) => zones.push(`<path id="z${n++}" d="${d}"/>`);
  const bords = [0.14]; for (let i = 0; i < anneaux; i++) bords.push(0.14 + (0.86 * (i + 1)) / anneaux);
  ajout(`M${c - R * 0.14} ${c}a${R * 0.14} ${R * 0.14} 0 1 0 ${2 * R * 0.14} 0a${R * 0.14} ${R * 0.14} 0 1 0 ${-2 * R * 0.14} 0z`);
  for (let i = 0; i < anneaux; i++) {
    const r1 = R * bords[i], r2 = R * bords[i + 1]; const k = sym * (h() < 0.35 && i > 0 ? 2 : 1); const pas = (2 * Math.PI) / k; const dec = h() < 0.5 ? pas / 2 : 0;
    const type = ['secteurs', 'petales', 'gouttes', 'cercles', 'ecailles'][Math.floor(h() * 5)];
    // fond de l'anneau, découpé en secteurs (toujours coloriable)
    for (let j = 0; j < k; j++) { const a1 = j * pas + dec, a2 = a1 + pas; const [x1, y1] = pt(r1, a1), [x2, y2] = pt(r2, a1), [x3, y3] = pt(r2, a2), [x4, y4] = pt(r1, a2); ajout(`M${x1} ${y1}L${x2} ${y2}A${r2} ${r2} 0 0 1 ${x3} ${y3}L${x4} ${y4}A${r1} ${r1} 0 0 0 ${x1} ${y1}z`); }
    if (type === 'secteurs') continue;
    for (let j = 0; j < k; j++) {
      const a = j * pas + dec + pas / 2; const m = (r1 + r2) / 2; const w = pas * 0.42;
      if (type === 'petales') { const [ax, ay] = pt(r1, a - w), [bx, by] = pt(r2 * 0.98, a), [cx, cy] = pt(r1, a + w), [q1x, q1y] = pt(r2 * 0.9, a - w * 0.9), [q2x, q2y] = pt(r2 * 0.9, a + w * 0.9); ajout(`M${ax} ${ay}Q${q1x} ${q1y} ${bx} ${by}Q${q2x} ${q2y} ${cx} ${cy}z`); }
      else if (type === 'gouttes') { const [ax, ay] = pt(r2 * 0.95, a), [bx, by] = pt(r1 + (r2 - r1) * 0.15, a - w * 0.7), [cx, cy] = pt(r1 + (r2 - r1) * 0.15, a + w * 0.7), [qx, qy] = pt(r1 - (r2 - r1) * 0.1, a); ajout(`M${ax} ${ay}L${bx} ${by}Q${qx} ${qy} ${cx} ${cy}z`); }
      else if (type === 'cercles') { const rr = Math.min((r2 - r1) * 0.38, m * Math.sin(pas / 2) * 0.8); const [x, y] = pt(m, a); ajout(`M${(x - rr).toFixed(1)} ${y}a${rr.toFixed(1)} ${rr.toFixed(1)} 0 1 0 ${(2 * rr).toFixed(1)} 0a${rr.toFixed(1)} ${rr.toFixed(1)} 0 1 0 ${(-2 * rr).toFixed(1)} 0z`); }
      else { const [ax, ay] = pt(r1, a - pas / 2), [bx, by] = pt(r1, a + pas / 2), [cx, cy] = pt(r2 * 0.96, a); ajout(`M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}z`); }
    }
  }
  return { zones, n };
}

// ---------- Pixel art : zones (morceaux d'une même couleur qui se touchent) ----------
function grille(sprite) { const larg = Math.max(...sprite.lignes.map((l) => l.length)); return sprite.lignes.map((l) => l.padEnd(larg, '.').split('')); }
function regions(g) {
  const H = g.length, W = g[0].length; const id = g.map((r) => r.map(() => -1)); const liste = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (id[y][x] >= 0) continue; const ch = g[y][x]; const n = liste.length; const cases = []; const pile = [[x, y]]; id[y][x] = n;
    while (pile.length) { const [a, b] = pile.pop(); cases.push([a, b]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = a + dx, v = b + dy; if (u >= 0 && v >= 0 && u < W && v < H && id[v][u] < 0 && g[v][u] === ch) { id[v][u] = n; pile.push([u, v]); } } }
    const cx = cases.reduce((s, c) => s + c[0], 0) / cases.length, cy = cases.reduce((s, c) => s + c[1], 0) / cases.length;
    const centre = cases.slice().sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy))[0];
    liste.push({ ch, cases, centre });
  }
  return { id, liste };
}
// Pour le coloriage magique : les grandes zones sont coupées en morceaux d'une dizaine de cases,
// chacun avec son calcul (plus d'exercices, et des étiquettes bien lisibles).
function decouper(r, g) {
  const H = g.length, W = g[0].length; const id = g.map((l) => l.map(() => -1)); const liste = []; const TAILLE = 9;
  for (const z of r.liste) {
    const reste = new Set(z.cases.map(([x, y]) => x + ',' + y));
    while (reste.size) {
      const depart = reste.values().next().value; const file = [depart]; const morceau = []; reste.delete(depart);
      while (file.length && morceau.length < TAILLE) {
        const k = file.shift(); morceau.push(k.split(',').map(Number));
        const [x, y] = morceau[morceau.length - 1];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const kk = (x + dx) + ',' + (y + dy); if (reste.has(kk)) { reste.delete(kk); file.push(kk); } }
      }
      file.forEach((k) => reste.add(k)); // pas pris dans ce morceau : pour le suivant
      const n = liste.length; morceau.forEach(([x, y]) => { id[y][x] = n; });
      const cx = morceau.reduce((s2, c) => s2 + c[0], 0) / morceau.length, cy = morceau.reduce((s2, c) => s2 + c[1], 0) / morceau.length;
      liste.push({ ch: z.ch, cases: morceau, centre: morceau.slice().sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy))[0] });
    }
  }
  return { id, liste };
}
// Associe à chaque couleur du dessin une valeur (nombre ou catégorie) et une étiquette pour chaque zone.
function preparerMagie(sprite, type, graine) {
  const h = hasardC(graine); const m = MAGIE[type]; const chars = Object.keys(sprite.couleurs);
  const valeurs = {}; chars.forEach((ch, i) => { valeurs[ch] = m.valeurs[i % m.valeurs.length]; });
  const g = grille(sprite); const r = decouper(regions(g), g);
  const etiq = r.liste.map((z) => (m.categories ? m.mots[valeurs[z.ch]][Math.floor(h() * m.mots[valeurs[z.ch]].length)] : m.etiquette(valeurs[z.ch], h)));
  return { g, r, valeurs, etiq };
}

function vueColoriages() {
  const v = S.vue; const mode = v.mode || 'accueil';
  if (mode === 'accueil') {
    return `<div class="section coloriages">${entete('Coloriages')}
      <div class="panneau affiche-coloriage"><div class="grow"><h3>À tes feutres !</h3><p class="muet" style="margin:4px 0 0">Choisis un coloriage : Flocon l’imprime pour que tu le colories en vrai. Tu peux aussi le colorier ici.</p></div><div class="grande-e">🖍️</div></div>
      <div class="grille-coloriages">
        <button class="carte-coloriage" data-a="colMode" data-m="magique"><span class="e">✨</span><b>Coloriage magique</b><span class="muet">Calcule ou conjugue pour trouver la couleur.</span></button>
        <button class="carte-coloriage" data-a="colMode" data-m="mandala"><span class="e">🌸</span><b>Mandala</b><span class="muet">Un nouveau à chaque fois, aussi compliqué que tu veux.</span></button>
        <button class="carte-coloriage" data-a="colMode" data-m="pixel"><span class="e">👾</span><b>Pixel art à numéros</b><span class="muet">Case par case, un dessin apparaît.</span></button>
        <button class="carte-coloriage" data-a="colMode" data-m="dessin"><span class="e">✍️</span><b>Mon dessin en coloriage</b><span class="muet">Dessine au feutre noir, Flocon en fait un coloriage.</span></button>
        <button class="carte-coloriage" data-a="colPersos"><span class="e">🦊</span><b>Les personnages à colorier</b><span class="muet">Lila, Tom, Boulon, Plume… à colorier ici ou à imprimer.</span></button>
        <button class="carte-coloriage" data-a="colMode" data-m="mespixels"><span class="e">🟡</span><b>Mes pixels et mes perles</b><span class="muet">Invente ton dessin en pixels, anime-le, puis fais-le en perles à repasser.</span></button>
      </div></div>`;
  }
  if (mode === 'dessin') return vueDessinColoriage();
  if (mode === 'mespixels') return pxVue();
  const graine = v.graine || (v.graine = Math.floor(Math.random() * 1e9));
  if (mode === 'mandala') {
    const sym = v.sym || 8, an = v.anneaux || 4; const m = mandala(graine, sym, an);
    return `<div class="section coloriages">${entete('Mandala', '<button class="btn petit" data-a="colImprimer">🖨 Imprimer pour colorier aux feutres</button>')}
      <div class="atelier-coloriage"><div class="feuille-coloriage" id="col-feuille"><svg viewBox="0 0 620 620" class="mandala" id="col-svg">${m.zones.join('')}</svg></div>
      <div class="panneau outils-coloriage">
        <div class="reglage"><b>Symétrie</b><span class="rang">${[6, 8, 12].map((x) => `<button class="puce ${sym === x ? 'on' : ''}" data-a="colSym" data-s="${x}">${x}</button>`).join('')}</span></div>
        <div class="reglage"><b>Difficulté</b><span class="rang">${[[3, 'Facile'], [4, 'Moyen'], [6, 'Expert']].map(([x, nom]) => `<button class="puce ${an === x ? 'on' : ''}" data-a="colAnneaux" data-n="${x}">${nom}</button>`).join('')}</span></div>
        <button class="btn doux" data-a="colNouveau">🎲 Un autre mandala</button>
        <div class="reglage"><b>Colorier ici</b>${paletteColoriage(PALETTE_LIBRE)}</div>
        <button class="btn doux" data-a="colGarder">💾 Garder dans ma galerie</button></div></div></div>`;
  }
  // pixel ou magique : un dessin en pixels
  const cles = Object.keys(SPRITES); const sp = v.sprite || cles[graine % cles.length]; const sprite = SPRITES[sp];
  const type = v.magie || 'tables25'; const magique = mode === 'magique';
  const chars = Object.keys(sprite.couleurs);
  const prep = magique ? preparerMagie(sprite, type, graine) : { g: grille(sprite), r: regions(grille(sprite)) };
  const legende = magique ? chars.map((ch, i) => `<button class="leg ${COL.pinceau === i ? 'on' : ''}" data-a="colPinceau" data-i="${i}"><span class="pastille" style="background:${sprite.couleurs[ch]}"></span><b>${esc(String(prep.valeurs[ch]))}</b></button>`).join('')
    : chars.map((ch, i) => `<button class="leg ${COL.pinceau === i ? 'on' : ''}" data-a="colPinceau" data-i="${i}"><span class="pastille" style="background:${sprite.couleurs[ch]}"></span><b>${i + 1}</b></button>`).join('');
  return `<div class="section coloriages">${entete(magique ? 'Coloriage magique' : 'Pixel art à numéros', (magique ? '' : '<button class="btn petit doux" data-a="pxPerlesSprite">🟡 Plan de perles</button>') + '<button class="btn petit" data-a="colImprimer">🖨 Imprimer pour colorier aux feutres</button>')}
    <div class="atelier-coloriage"><div class="feuille-coloriage" id="col-feuille">${grillePixelSvg(prep, sprite, magique)}</div>
    <div class="panneau outils-coloriage">
      ${magique ? `<div class="reglage"><b>Le défi</b><span class="rang wrap">${Object.entries(MAGIE).map(([k, x]) => `<button class="puce ${type === k ? 'on' : ''}" data-a="colMagie" data-t="${k}">${esc(x.nom)}</button>`).join('')}</span></div>` : ''}
      <div class="reglage"><b>Le dessin</b><span class="rang wrap">${cles.map((k) => `<button class="puce ${sp === k ? 'on' : ''}" data-a="colSprite" data-s="${k}">${esc(SPRITES[k].nom)}</button>`).join('')}</span></div>
      <div class="reglage"><b>${magique ? 'Le code des couleurs' : 'Les couleurs'}</b><div class="legende-col">${legende}</div></div>
      <p class="muet" style="margin:0">${magique ? 'Trouve le résultat de chaque zone, puis touche-la avec la bonne couleur.' : 'Choisis une couleur, puis touche (ou glisse sur) les cases qui portent son numéro.'}</p>
      <div class="rang"><button class="btn doux" data-a="colVerifier">✓ Vérifier</button><button class="btn doux" data-a="colGarder">💾 Garder</button></div>
      <div id="col-bilan"></div></div></div></div>`;
}
function paletteColoriage(l) { return `<div class="palette-col">${l.map((c, i) => `<button class="${COL.pinceau === i ? 'on' : ''}" style="background:${c}" data-a="colPinceau" data-i="${i}" aria-label="Couleur"></button>`).join('')}</div>`; }
function grillePixelSvg(prep, sprite, magique, impression) {
  const { g, r } = prep; const H = g.length, W = g[0].length; const T = 40; const chars = Object.keys(sprite.couleurs);
  let cases = ''; let textes = '';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = r.id[y][x]; const cle = magique ? 'z' + z : x + '-' + y; const peint = !impression && COL.peint[cle];
    cases += `<rect x="${x * T}" y="${y * T}" width="${T}" height="${T}" data-c="${x}-${y}" data-z="${z}" style="fill:${peint || '#fff'}" class="${magique ? 'mz' : 'px'}"/>`;
    if (!magique) textes += `<text x="${x * T + T / 2}" y="${y * T + T / 2 + 5}">${chars.indexOf(g[y][x]) + 1}</text>`;
  }
  if (magique) r.liste.forEach((z, i) => {
    // l'étiquette s'étale sur les cases voisines du même morceau, et se resserre si besoin
    const [x0, y] = z.centre; let a = x0, b = x0; while (a - 1 >= 0 && r.id[y][a - 1] === i) a--; while (b + 1 < W && r.id[y][b + 1] === i) b++;
    const t = prep.etiq[i]; const place = (b - a + 1) * T - 6; const fs = 13; const large = t.length * fs * 0.56;
    const cx = ((a + b + 1) / 2) * T; const serre = large > place ? ` textLength="${place}" lengthAdjust="spacingAndGlyphs"` : '';
    textes += `<text x="${cx}" y="${y * T + T / 2 + 4.5}" style="font-size:${fs}px"${serre}>${esc(t)}</text>`;
  });
  // contours des zones (traits épais entre deux zones différentes)
  let traits = '';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x + 1 < W && r.id[y][x] !== r.id[y][x + 1]) traits += `M${(x + 1) * T} ${y * T}v${T}`;
    if (y + 1 < H && r.id[y][x] !== r.id[y + 1][x]) traits += `M${x * T} ${(y + 1) * T}h${T}`;
  }
  return `<svg viewBox="-2 -2 ${W * T + 4} ${H * T + 4}" class="pixels ${magique ? 'magique' : ''}" id="col-svg"><g class="cases">${cases}</g><path class="${magique ? 'traits-zones' : 'traits-fins'}" d="${traits}"/><rect x="0" y="0" width="${W * T}" height="${H * T}" class="cadre"/><g class="nums">${textes}</g></svg>`;
}
function couleurPinceau() {
  const v = S.vue; if (v.mode === 'mandala' || v.mode === 'dessin') return PALETTE_LIBRE[COL.pinceau] || PALETTE_LIBRE[0];
  const cles = Object.keys(SPRITES); const sp = SPRITES[v.sprite || cles[v.graine % cles.length]]; const ch = Object.keys(sp.couleurs)[COL.pinceau] || '.'; return sp.couleurs[ch];
}
// Peindre : clic (et glisser pour le pixel art). Pas de re-rendu à chaque case : on colore directement.
let peintureEnCours = false;
function peindre(cible) {
  const v = S.vue; if (!cible) return; const c = couleurPinceau();
  if (v.mode === 'mandala' && cible.tagName === 'path') { cible.style.fill = c; COL.peint[cible.id] = c; }
  else if (cible.classList.contains('px')) { cible.style.fill = c; COL.peint[cible.dataset.c] = c; }
  else if (cible.classList.contains('mz')) { const z = cible.dataset.z; document.querySelectorAll(`#col-svg rect[data-z="${z}"]`).forEach((e) => { e.style.fill = c; }); COL.peint['z' + z] = c; }
}
document.addEventListener('pointerdown', (e) => { if (!(S.vue && S.vue.ref === 'coloriages')) return; const t = e.target.closest && e.target.closest('#col-svg path, #col-svg rect.px, #col-svg rect.mz'); if (!t) return; peintureEnCours = true; peindre(t); e.preventDefault(); });
document.addEventListener('pointermove', (e) => { if (!peintureEnCours || S.vue.mode !== 'pixel') return; const t = document.elementFromPoint(e.clientX, e.clientY); if (t && t.classList && t.classList.contains('px')) peindre(t); });
document.addEventListener('pointerup', () => { peintureEnCours = false; });

function svgVersPng(svg) {
  return new Promise((ok) => {
    const clone = svg.cloneNode(true); const vb = svg.viewBox.baseVal; const k = 1600 / vb.width;
    clone.setAttribute('width', 1600); clone.setAttribute('height', Math.round(vb.height * k));
    const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = 'path,rect{stroke:#222;stroke-width:1.5;fill:#fff}.nums text{display:none}.traits-zones{stroke-width:3;fill:none!important}.traits-fins{stroke-width:.5;fill:none!important}.cadre{fill:none!important;stroke-width:3}.pixels rect.px{stroke:#bbb;stroke-width:.5}.pixels.magique rect.mz{stroke:none}';
    clone.insertBefore(st, clone.firstChild);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 1600; c.height = Math.round(vb.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(async (b) => ok(new Uint8Array(await b.arrayBuffer())), 'image/png'); };
    img.src = url;
  });
}
function changer(maj) { Object.assign(S.vue, maj); COL.peint = {}; render(); }
Object.assign(A, {
  colMode: (d) => { COL.pinceau = 0; changer({ mode: d.m, graine: Math.floor(Math.random() * 1e9) }); },
  colSym: (d) => changer({ sym: Number(d.s) }),
  colAnneaux: (d) => changer({ anneaux: Number(d.n) }),
  colNouveau: () => changer({ graine: Math.floor(Math.random() * 1e9) }),
  colSprite: (d) => changer({ sprite: d.s }),
  colMagie: (d) => changer({ magie: d.t, graine: Math.floor(Math.random() * 1e9) }),
  colPinceau: (d) => { COL.pinceau = Number(d.i); document.querySelectorAll('[data-a="colPinceau"]').forEach((b) => b.classList.toggle('on', b.dataset.i === d.i)); },
  colVerifier: () => {
    const v = S.vue; const cles = Object.keys(SPRITES); const sp = SPRITES[v.sprite || cles[v.graine % cles.length]];
    const prep = v.mode === 'magique' ? preparerMagie(sp, v.magie || 'tables25', v.graine) : { g: grille(sp), r: regions(grille(sp)) };
    let bon = 0, faux = 0, vides = 0; document.querySelectorAll('#col-svg .faux').forEach((e) => e.classList.remove('faux'));
    if (v.mode === 'magique') prep.r.liste.forEach((z, i) => { const c = COL.peint['z' + i]; const att = sp.couleurs[z.ch]; if (!c) vides++; else if (c === att) bon++; else { faux++; document.querySelectorAll(`#col-svg rect[data-z="${i}"]`).forEach((e) => e.classList.add('faux')); } });
    else prep.g.forEach((l, y) => l.forEach((ch, x) => { const c = COL.peint[x + '-' + y]; if (!c) vides++; else if (c === sp.couleurs[ch]) bon++; else { faux++; const e = document.querySelector(`#col-svg rect[data-c="${x}-${y}"]`); if (e) e.classList.add('faux'); } }));
    const b = document.getElementById('col-bilan');
    if (b) b.innerHTML = !faux && !vides ? `<div class="bravo-col">${pluieDeFlocons(20)}<b>🎉 Parfait, tout est juste !</b></div>` : `<p class="muet">${bon} juste${bon > 1 ? 's' : ''}${faux ? `, <b>${faux} à revoir</b> (entourées en rouge)` : ''}${vides ? `, ${vides} pas encore coloriée${vides > 1 ? 's' : ''}` : ''}.</p>`;
  },
  colGarder: async () => {
    const svg = document.getElementById('col-svg'); if (!svg) return;
    const r = await F.creationPhoto('Coloriage ' + new Date().toLocaleDateString('fr-FR').replace(/\//g, '-'), await svgVersPng(svg), 'png');
    toast(r && r.ok ? 'Ton coloriage est dans ta galerie !' : 'Je n’ai pas pu le garder.');
  },
  colImprimer: async () => {
    const v = S.vue; const svg = document.getElementById('col-svg'); if (!svg) return;
    const clone = svg.cloneNode(true); clone.querySelectorAll('[style]').forEach((e) => { e.style.fill = ''; }); clone.querySelectorAll('.faux').forEach((e) => e.classList.remove('faux'));
    let legende = '';
    if (v.mode !== 'mandala') {
      const cles = Object.keys(SPRITES); const sp = SPRITES[v.sprite || cles[v.graine % cles.length]];
      const prep = v.mode === 'magique' ? preparerMagie(sp, v.magie || 'tables25', v.graine) : null;
      legende = `<div class="leg">${Object.keys(sp.couleurs).map((ch, i) => `<span><i style="background:${sp.couleurs[ch]}"></i>${esc(String(prep ? prep.valeurs[ch] : i + 1))}</span>`).join('')}</div>`;
    }
    const titre = v.mode === 'mandala' ? 'Mandala' : v.mode === 'magique' ? 'Coloriage magique · ' + MAGIE[v.magie || 'tables25'].nom : 'Pixel art à numéros';
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:12mm}body{font-family:sans-serif;margin:0;text-align:center}
      h1{font-size:18pt;margin:0 0 4mm}svg{width:180mm;height:auto;max-height:220mm}path,rect{stroke:#222;stroke-width:1.5;fill:#fff}.traits-zones{stroke-width:3.5;fill:none}.traits-fins{stroke-width:.6;fill:none}.cadre{fill:none;stroke-width:3}
      text{text-anchor:middle;font:600 13px sans-serif;fill:#555}.magique text{fill:#222;font-weight:700}.pixels rect.px{stroke:#999;stroke-width:.6}.pixels.magique rect.mz{stroke:none}
      .leg{display:flex;flex-wrap:wrap;gap:5mm;justify-content:center;margin-top:5mm;font-size:13pt}.leg i{display:inline-block;width:9mm;height:9mm;border:1px solid #333;border-radius:2mm;vertical-align:middle;margin-right:2mm}
      .nom{margin-top:6mm;font-size:11pt;color:#666}</style></head><body><h1>${esc(titre)}</h1>${clone.outerHTML}${legende}<div class="nom">Colorié par : ______________________</div></body></html>`;
    const r = await F.fairePdf(titre, html, { imprimer: true });
    toast(r && r.ok ? 'Ton coloriage part à l’imprimante. À tes feutres !' : 'Je n’ai pas pu l’imprimer.', 6000);
  }
});
const fermerVueAvantColoriages = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'coloriages') coldCouperCam();
  if (S.vue && S.vue.ref === 'coloriages' && S.vue.mode && S.vue.mode !== 'accueil') { COL.peint = {}; S.vue = { ref: 'coloriages' }; render(); return; }
  fermerVueAvantColoriages(d);
};

// ======================================================================
// MON DESSIN EN COLORIAGE : une photo d'un dessin au feutre noir devient
// un coloriage aux traits nets (seuil adaptatif + Otsu, nettoyage, épaississement).
// On peut l'imprimer, le colorier ici au pot de peinture, le garder.
// ======================================================================
const COLD = { cam: null, picker: null, source: null, sensib: 3, toile: null, traits: null, histo: [] };
function vueDessinColoriage() {
  const camera = COLD.cam ? `<div class="panneau cold-cam"><div class="ecran-photo"><video id="cold-video" autoplay muted playsinline></video><div class="compte" id="cold-compte"></div></div>
      <div class="rang"><button class="btn grand" data-a="coldClic">Clic !</button><button class="btn doux" data-a="coldCamFermer">Annuler</button></div></div>` : '';
  if (!COLD.source) {
    return `<div class="section coloriages">${entete('Mon dessin en coloriage')}
      ${camera || `<div class="panneau cold-accueil"><div class="cold-etapes"><div><i>1</i><p>Dessine sur une feuille blanche, <b>au feutre noir</b>, avec des formes bien fermées.</p></div><div><i>2</i><p>Photographie-le, ou choisis une image de ta galerie.</p></div><div><i>3</i><p>Flocon garde les traits : imprime-le ou colorie-le ici !</p></div></div>
        <div class="rang"><button class="btn grand" data-a="coldCam">📷 Photographier mon dessin</button><button class="btn doux grand" data-a="coldImages">${COLD.picker ? 'Fermer' : '🖼 Choisir une image'}</button></div>
        ${COLD.picker ? `<div class="choix-photos">${COLD.picker.map((f) => f.interne ? `<button data-a="coldChoisirPerso" data-u="${esc(f.url)}" title="${esc(f.nom)}"><img src="${esc(f.url)}" alt="${esc(f.nom)}" loading="lazy"></button>` : `<button data-a="coldChoisir" data-c="${esc(f.chemin)}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('') || '<p class="muet">Pas encore d’image.</p>'}</div>` : ''}</div>`}</div>`;
  }
  return `<div class="section coloriages">${entete(COLD.nomPerso ? 'Colorie ' + COLD.nomPerso : 'Mon dessin en coloriage', '<button class="btn petit" data-a="coldImprimer">🖨 Imprimer pour colorier aux feutres</button>')}
    <div class="atelier-coloriage"><div class="feuille-coloriage cold-feuille" id="cold-place"></div>
    <div class="panneau outils-coloriage">
      <div class="reglage"><b>Les traits</b><span class="rang">${[[1, 'Moins'], [3, 'Normal'], [5, 'Plus']].map(([x, nom]) => `<button class="puce ${COLD.sensib === x ? 'on' : ''}" data-a="coldSensib" data-s="${x}">${nom}</button>`).join('')}</span>
        <span class="muet">« Plus » attrape les traits pâles, « Moins » enlève les taches.</span></div>
      <div class="reglage"><b>Colorier ici</b>${paletteColoriage(PALETTE_LIBRE)}<span class="muet">Touche une zone : elle se remplit.</span></div>
      <div class="rang"><button class="btn doux" data-a="coldAnnuler">↶ Annuler</button><button class="btn doux" data-a="coldEffacer">Tout effacer</button></div>
      <div class="rang"><button class="btn doux" data-a="colGarder">💾 Garder</button><button class="btn doux" data-a="coldAutre">✍️ Un autre dessin</button></div></div></div></div>`;
}
// --- Traitement de l'image ---
function coldOtsu(g) {
  const h = new Array(256).fill(0); for (let i = 0; i < g.length; i++) h[g[i]]++;
  const n = g.length; let somme = 0; for (let i = 0; i < 256; i++) somme += i * h[i];
  let sB = 0, wB = 0, meilleur = 0, t = 128;
  for (let i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i * h[i]; const mB = sB / wB, mF = (somme - sB) / wF; const v = wB * wF * (mB - mF) * (mB - mF); if (v > meilleur) { meilleur = v; t = i; } }
  return t;
}
// Composantes (4-voisins) d'une valeur donnée ; enlève celles plus petites que « mini ».
function coldNettoyer(m, W, H, val, mini) {
  const vu = new Uint8Array(W * H); const pile = new Int32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (vu[i] || m[i] !== val) continue; let n = 0, haut = 0; pile[haut++] = i; vu[i] = 1; const liste = [];
    while (haut) { const k = pile[--haut]; liste.push(k); n++; const x = k % W, y = (k / W) | 0;
      if (x > 0 && !vu[k - 1] && m[k - 1] === val) { vu[k - 1] = 1; pile[haut++] = k - 1; }
      if (x < W - 1 && !vu[k + 1] && m[k + 1] === val) { vu[k + 1] = 1; pile[haut++] = k + 1; }
      if (y > 0 && !vu[k - W] && m[k - W] === val) { vu[k - W] = 1; pile[haut++] = k - W; }
      if (y < H - 1 && !vu[k + W] && m[k + W] === val) { vu[k + W] = 1; pile[haut++] = k + W; } }
    if (n < mini) for (const k of liste) m[k] = 1 - val;
  }
}
function coldTraits(src, sensib) {
  const W = src.width, H = src.height; const d = src.getContext('2d').getImageData(0, 0, W, H).data;
  const g = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000;
  // moyenne locale par image intégrale
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let ligne = 0; for (let x = 0; x < W; x++) { ligne += g[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + ligne; } }
  const r = Math.max(8, Math.round(Math.max(W, H) / 40)); const C = [0, 22, 0, 14, 0, 8][sensib] || 14; const otsu = coldOtsu(g); const plafond = Math.min(250, otsu + 10 + sensib * 8);
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1);
      const s = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]; const moy = s / ((x1 - x0) * (y1 - y0));
      const v = g[y * W + x]; if (v < moy - C && v < plafond) m[y * W + x] = 1; } }
  const aire = W * H; coldNettoyer(m, W, H, 1, Math.max(12, Math.round(aire / ([0, 6000, 0, 12000, 0, 24000][sensib] || 12000))));
  // épaissir d'un pixel (traits bien fermés, faciles à colorier)
  const e = new Uint8Array(m); const ep = Math.max(1, Math.round(Math.max(W, H) / 700));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) for (let dy = -ep; dy <= ep; dy++) for (let dx = -ep; dx <= ep; dx++) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < W && v < H) e[v * W + u] = 1; }
  coldNettoyer(e, W, H, 0, 20); // petits trous blancs dans les traits
  return e;
}
function coldConstruire() {
  const src = COLD.source; const W = src.width, H = src.height; COLD.traits = coldTraits(src, COLD.sensib);
  const t = document.createElement('canvas'); t.width = W; t.height = H; t.id = 'cold-toile'; t.className = 'cold-toile';
  const ctx = t.getContext('2d'); const im = ctx.createImageData(W, H); const p = new Uint32Array(im.data.buffer);
  for (let i = 0; i < W * H; i++) p[i] = COLD.traits[i] ? 0xFF1E1E1E : 0xFFFFFFFF;
  ctx.putImageData(im, 0, 0); COLD.toile = t; COLD.histo = [];
  t.addEventListener('pointerdown', coldRemplir);
}
function coldRemplir(e) {
  const t = COLD.toile; const r = t.getBoundingClientRect(); const x0 = Math.floor((e.clientX - r.left) * t.width / r.width), y0 = Math.floor((e.clientY - r.top) * t.height / r.height);
  const W = t.width, H = t.height; if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H || COLD.traits[y0 * W + x0]) return;
  const ctx = t.getContext('2d'); const im = ctx.getImageData(0, 0, W, H); const p = new Uint32Array(im.data.buffer);
  const hex = couleurPinceau(); const nv = (0xFF << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
  const ancien = p[y0 * W + x0]; if (ancien === nv) return;
  COLD.histo.push(im.data.slice()); if (COLD.histo.length > 15) COLD.histo.shift();
  const pile = [[x0, y0]]; const ok = (k) => !COLD.traits[k] && p[k] === ancien;
  while (pile.length) { // remplissage par lignes
    const [x, y] = pile.pop(); let a = x; while (a > 0 && ok(y * W + a - 1)) a--; let b = x; while (b < W - 1 && ok(y * W + b + 1)) b++;
    let hautOk = false, basOk = false;
    for (let u = a; u <= b; u++) { p[y * W + u] = nv;
      if (y > 0) { const k = (y - 1) * W + u; if (ok(k)) { if (!hautOk) { pile.push([u, y - 1]); hautOk = true; } } else hautOk = false; }
      if (y < H - 1) { const k = (y + 1) * W + u; if (ok(k)) { if (!basOk) { pile.push([u, y + 1]); basOk = true; } } else basOk = false; } }
  }
  ctx.putImageData(im, 0, 0);
}
async function coldCharger(bitmap) {
  const k = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height)); const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k); c.height = Math.round(bitmap.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bitmap, 0, 0, c.width, c.height);
  COLD.source = c; COLD.picker = null; coldConstruire(); render();
}
async function coldCam() {
  if (!COLD.cam || COLD.cam.flux || COLD.cam.demarre) return; COLD.cam.demarre = true;
  try { COLD.cam.flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 } } }); } catch (e) { toast('Je ne trouve pas de caméra.'); COLD.cam = null; render(); return; }
  const v = document.getElementById('cold-video'); if (v) { v.srcObject = COLD.cam.flux; v.play().catch(() => {}); }
}
function coldCouperCam() { if (COLD.cam && COLD.cam.flux) COLD.cam.flux.getTracks().forEach((t) => t.stop()); COLD.cam = null; }
// Pas de crochet après rendu pour ce module : on surveille le DOM (toile et caméra).
new MutationObserver(() => {
  const place = document.getElementById('cold-place'); if (place && COLD.toile && COLD.toile.parentNode !== place) place.appendChild(COLD.toile);
  const v = document.getElementById('cold-video');
  if (v && COLD.cam) { if (COLD.cam.flux && v.srcObject !== COLD.cam.flux) { v.srcObject = COLD.cam.flux; v.play().catch(() => {}); } else if (!COLD.cam.flux) coldCam(); }
  else if (!v && COLD.cam && COLD.cam.flux) coldCouperCam();
}).observe(document.documentElement, { childList: true, subtree: true });
function coldTraitsSeuls() { // les traits seuls, sur fond blanc, pour l'impression
  const W = COLD.toile.width, H = COLD.toile.height; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const im = x.createImageData(W, H); const p = new Uint32Array(im.data.buffer); for (let i = 0; i < W * H; i++) p[i] = COLD.traits[i] ? 0xFF000000 : 0xFFFFFFFF; x.putImageData(im, 0, 0); return c;
}
const colModeAvantDessin = A.colMode;
Object.assign(A, {
  colMode: (d) => { if (d.m === 'dessin') { COLD.source = null; COLD.toile = null; COLD.picker = null; COLD.nomPerso = null; } colModeAvantDessin(d); },
  coldCam: () => { COLD.cam = {}; COLD.picker = null; render(); },
  coldCamFermer: () => { coldCouperCam(); render(); },
  coldClic: async () => {
    const v = document.getElementById('cold-video'); if (!v || v.readyState < 2) return;
    for (let i = 3; i > 0; i--) { const el = document.getElementById('cold-compte'); if (el) { el.textContent = i; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat'); } await new Promise((ok) => setTimeout(ok, 800)); }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    coldCouperCam(); await coldCharger(c);
  },
  coldImages: async () => {
    if (COLD.picker) { COLD.picker = null; render(); return; }
    const [cr, ph] = await Promise.all([F.creations(), F.photos()]);
    COLD.picker = (cr || []).filter((f) => f.type === 'image').concat(ph || []); render();
  },
  coldChoisir: async (d) => {
    COLD.nomPerso = null;
    const r = await F.lireOctets(d.c); if (!r || r.erreur) { toast('Je n’arrive pas à ouvrir cette image.'); return; }
    try { await coldCharger(await createImageBitmap(new Blob([r instanceof Uint8Array ? r : new Uint8Array(r)]))); } catch (e) { toast('Je n’arrive pas à ouvrir cette image.'); }
  },
  // Les personnages de Flocon, en version contour (img/personnages/index.json, champ « contour »).
  colPersos: async () => {
    A.colMode({ m: 'dessin' });
    let l = []; try { const r = await fetch('img/personnages/index.json'); l = r.ok ? await r.json() : []; } catch (e) { l = []; }
    COLD.picker = (Array.isArray(l) ? l : []).flatMap((p) => (p.poses || []).filter((x) => x.contour).map((x) => ({ interne: true, url: 'img/personnages/' + x.contour, nom: p.nom + ' · ' + x.nom })));
    render();
  },
  coldChoisirPerso: async (d) => {
    const f = (COLD.picker || []).find((x) => x.url === d.u); COLD.nomPerso = f ? f.nom.split(' · ')[0] : null;
    try { const r = await fetch(d.u); await coldCharger(await createImageBitmap(await r.blob())); } catch (e) { toast('Je n’arrive pas à ouvrir cette image.'); }
  },
  coldSensib: (d) => { COLD.sensib = Number(d.s); coldConstruire(); render(); },
  coldEffacer: () => { coldConstruire(); render(); },
  coldAnnuler: () => { const h = COLD.histo.pop(); if (!h) return; const ctx = COLD.toile.getContext('2d'); ctx.putImageData(new ImageData(h, COLD.toile.width, COLD.toile.height), 0, 0); },
  coldAutre: () => { COLD.source = null; COLD.toile = null; render(); },
  coldImprimer: async () => {
    if (!COLD.toile) return; const url = coldTraitsSeuls().toDataURL('image/png'); const paysage = COLD.toile.width > COLD.toile.height;
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4 ${paysage ? 'landscape' : 'portrait'};margin:10mm}body{margin:0;font-family:sans-serif;text-align:center}
      img{max-width:100%;max-height:${paysage ? 165 : 252}mm}.nom{margin-top:4mm;font-size:11pt;color:#666}</style></head><body><img src="${url}"><div class="nom">Mon dessin, colorié par : ______________________</div></body></html>`;
    const r = await F.fairePdf('Mon dessin en coloriage', html, { imprimer: true });
    toast(r && r.ok ? 'Ton coloriage part à l’imprimante. À tes feutres !' : 'Je n’ai pas pu l’imprimer.', 6000);
  }
});
// « Garder » : dans ce mode, on garde la toile (avec les couleurs posées).
const colGarderAvantDessin = A.colGarder;
A.colGarder = async (d) => {
  if (!(S.vue && S.vue.mode === 'dessin' && COLD.toile)) return colGarderAvantDessin(d);
  const blob = await new Promise((ok) => COLD.toile.toBlob(ok, 'image/png'));
  const r = await F.creationPhoto('Mon coloriage ' + new Date().toLocaleDateString('fr-FR').replace(/\//g, '-'), new Uint8Array(await blob.arrayBuffer()), 'png');
  toast(r && r.ok ? 'Ton coloriage est dans ta galerie !' : 'Je n’ai pas pu le garder.');
};
(() => { const st = document.createElement('style'); st.textContent = `
.cold-accueil{display:flex;flex-direction:column;gap:var(--e-4)}
.cold-etapes{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--e-3)}
.cold-etapes>div{background:var(--accent-pale);border-radius:var(--r-m);padding:var(--e-3) var(--e-4);display:flex;gap:var(--e-2);align-items:flex-start;line-height:1.4;font-size:var(--t-m)}
.cold-etapes p{margin:0}
.cold-etapes i{font-style:normal;flex:0 0 30px;height:30px;border-radius:var(--r-rond);background:var(--accent);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}
.cold-cam{display:flex;flex-direction:column;gap:var(--e-3);align-items:center}
.cold-feuille{display:flex;align-items:center;justify-content:center}
.cold-toile{max-width:100%;max-height:calc(100vh - 230px);background:var(--surface-pleine);cursor:crosshair;touch-action:none;border-radius:var(--r-s)}`; document.head.appendChild(st); })();

// ======================================================================
// MES PIXELS ET MES PERLES (inspiré de Pixelorama) : elle invente ses dessins
// en pixels, les anime sur 2 à 4 images, et en tire un plan de perles à repasser
// à l'échelle réelle (perles « midi », 5 mm), avec la liste des perles à sortir.
// Ses dessins sont gardés dans son profil (S.profil.pixels).
// ======================================================================
// Les couleurs sont celles de perles courantes : un dessin fait avec elles se monte tel quel.
const PX_PERLES = [
  ['blanc', '#FFFFFF'], ['crème', '#F3E5C0'], ['jaune', '#FFD823'], ['orange', '#FF8C1A'], ['rouge', '#D9262E'], ['bordeaux', '#8E1B2B'],
  ['rose clair', '#F7B6CF'], ['rose vif', '#E8458B'], ['lilas', '#B79FD9'], ['violet', '#7B3FA0'], ['bleu clair', '#8CC8F0'], ['bleu', '#2D6FD2'],
  ['bleu marine', '#1E2F6B'], ['turquoise', '#1FB5A8'], ['vert clair', '#A6D96A'], ['vert', '#43B649'], ['vert foncé', '#1F6B35'], ['beige', '#E9C9A0'],
  ['caramel', '#C68E54'], ['marron', '#6B3E26'], ['gris', '#9AA0A6'], ['noir', '#1A1A1A']
];
const PX_CODES = 'abcdefghijklmnopqrstuv'; // une lettre par couleur de perle ; « . » = pas de perle
const PX_TAILLES = [16, 24, 29];
const PX = { outil: 'crayon', couleur: 4, miroir: false, oignon: true, img: 0, histo: [], apercu: null, trace: false, miniatures: {} };
function pxDessins() { if (!S.profil.pixels) S.profil.pixels = []; return S.profil.pixels; }
function pxCourant() { return pxDessins().find((x) => x.id === S.vue.pxId); }
let pxMinuterie = null;
function pxSauver() { const d = pxCourant(); if (d) d.modifie = new Date().toISOString(); clearTimeout(pxMinuterie); pxMinuterie = setTimeout(() => sauverProfil(), 400); }
function pxCouleurDe(ch) { const i = PX_CODES.indexOf(ch); return i < 0 ? null : PX_PERLES[i][1]; }
// Une image du dessin en canvas, chaque pixel agrandi net (sans flou).
function pxCanvas(d, image, k, fond) {
  const c = document.createElement('canvas'); c.width = d.taille * k; c.height = d.taille * k; const x = c.getContext('2d');
  x.imageSmoothingEnabled = false; if (fond) { x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height); }
  const t = d.images[image] || '';
  for (let i = 0; i < t.length; i++) { const col = pxCouleurDe(t[i]); if (col) { x.fillStyle = col; x.fillRect((i % d.taille) * k, Math.floor(i / d.taille) * k, k, k); } }
  return c;
}
function pxMiniature(d) {
  const cle = d.id + (d.modifie || '');
  if (!PX.miniatures[cle]) PX.miniatures[cle] = pxCanvas(d, 0, Math.max(2, Math.floor(96 / d.taille)), '#fff').toDataURL('image/png');
  return PX.miniatures[cle];
}
function pxVue() {
  const d = pxCourant();
  if (!d) {
    const l = pxDessins().slice().sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
    return `<div class="section coloriages">${entete('Mes pixels et mes perles')}
      <div class="panneau px-nouveau"><div class="grow"><h3>Un nouveau dessin en pixels</h3><p class="muet" style="margin:4px 0 0">Chaque case est un pixel… et une perle à repasser. 29 × 29, c’est la taille d’une grande plaque carrée.</p></div>
        <div class="rang">${PX_TAILLES.map((n) => `<button class="btn" data-a="pxNouveau" data-n="${n}">${n} × ${n}</button>`).join('')}</div></div>
      ${l.length ? `<div class="px-liste">${l.map((x) => `<button class="px-carte" data-a="pxOuvrir" data-id="${esc(x.id)}"><img src="${pxMiniature(x)}" alt=""><b>${esc(x.nom)}</b><span class="muet">${x.taille} × ${x.taille}${x.images.length > 1 ? ' · ' + x.images.length + ' images' : ''}</span></button>`).join('')}</div>`
        : '<p class="muet" style="text-align:center">Tes dessins en pixels apparaîtront ici. Tu peux aussi faire un plan de perles avec les dessins du « Pixel art à numéros ».</p>'}</div>`;
  }
  const n = d.images.length; const plus = outilsPlus('pixels');
  const outil = (o, ic, nom) => `<button class="puce ${PX.outil === o ? 'on' : ''}" data-a="pxOutil" data-o="${o}" title="${nom}">${ic} ${nom}</button>`;
  return `<div class="section coloriages">${entete(d.nom, `<button class="btn petit" data-a="pxPerles">🟡 Imprimer mon plan de perles</button>`)}
    <div class="atelier-coloriage px-atelier"><div class="feuille-coloriage px-feuille"><canvas id="px-toile" width="464" height="464"></canvas></div>
    <div class="panneau outils-coloriage">
      <div class="rang wrap">${outil('crayon', '✏️', 'Crayon')}${outil('gomme', '🧽', 'Gomme')}${outil('pot', '🪣', 'Pot')}${plus ? outil('pipette', '💧', 'Pipette') : ''}<button class="puce" data-a="pxAnnuler">↶ Annuler</button></div>
      <div class="px-palette">${PX_PERLES.map(([nom, c], i) => `<button class="${PX.couleur === i ? 'on' : ''}" style="background:${c}" data-a="pxCouleur" data-i="${i}" title="${esc(nom)}" aria-label="${esc(nom)}"></button>`).join('')}</div>
      <div class="muet" id="px-nom-couleur">Couleur : <b>${esc(PX_PERLES[PX.couleur][0])}</b></div>
      ${boutonPlus('pixels')}
      ${plus ? `<div class="reglage"><b>Miroir</b><span class="rang"><button class="puce ${PX.miroir ? 'on' : ''}" data-a="pxMiroir">🦋 Dessiner des deux côtés</button></span></div>
      <div class="reglage"><b>Animation</b><div class="px-images">${d.images.map((_, i) => `<button class="${PX.img === i ? 'on' : ''}" data-a="pxImage" data-i="${i}"><img src="${pxCanvas(d, i, 2, '#fff').toDataURL()}" alt=""><span>${i + 1}</span></button>`).join('')}${n < 4 ? '<button class="px-ajout" data-a="pxAjoutImage">+ Image</button>' : ''}</div>
        <span class="rang wrap">${n > 1 ? `<button class="puce ${PX.apercu ? 'on' : ''}" data-a="pxApercu">${PX.apercu ? '■ Stop' : '▶ Voir bouger'}</button><button class="puce ${PX.oignon ? 'on' : ''}" data-a="pxOignon">👻 Voir l’image d’avant</button><button class="puce" data-a="pxEnleverImage">🗑 Enlever cette image</button>` : '<span class="muet">Ajoute une image pour animer ton dessin : elle part d’une copie de la précédente.</span>'}</span></div>` : ''}
      <div class="rang wrap"><button class="btn doux" data-a="pxGarder">💾 Garder en image</button>${n > 1 ? '<button class="btn doux" data-a="pxVideo">🎞 Garder l’animation</button>' : ''}<button class="btn doux" data-a="pxRenommer">✏️ Nom</button></div>
    </div></div></div>`;
}
function pxDessiner() {
  const c = document.getElementById('px-toile'); const d = pxCourant(); if (!c || !d) return;
  const N = d.taille; const T = Math.floor(464 / N); if (c.width !== N * T) { c.width = N * T; c.height = N * T; }
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // damier clair : les cases vides (sans perle)
  for (let i = 0; i < N * N; i++) { x.fillStyle = ((i % N) + Math.floor(i / N)) % 2 ? '#F4F5F9' : '#FFFFFF'; x.fillRect((i % N) * T, Math.floor(i / N) * T, T, T); }
  const enApercu = !!PX.apercu; const im = enApercu ? PX.apercuImg : PX.img;
  if (!enApercu && PX.oignon && outilsPlus('pixels') && im > 0) { x.globalAlpha = 0.28; x.drawImage(pxCanvas(d, im - 1, T), 0, 0); x.globalAlpha = 1; }
  x.drawImage(pxCanvas(d, im, T), 0, 0);
  x.strokeStyle = 'rgba(40,40,70,.18)'; x.lineWidth = 1; x.beginPath();
  for (let i = 0; i <= N; i++) { x.moveTo(i * T + 0.5, 0); x.lineTo(i * T + 0.5, N * T); x.moveTo(0, i * T + 0.5); x.lineTo(N * T, i * T + 0.5); }
  x.stroke();
  if (PX.miroir && outilsPlus('pixels')) { x.strokeStyle = 'rgba(224,69,123,.8)'; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(N * T / 2, 0); x.lineTo(N * T / 2, N * T); x.stroke(); x.setLineDash([]); }
}
function pxPoser(ix, iy, ch) {
  const d = pxCourant(); const N = d.taille; const t = d.images[PX.img].split('');
  const l = [[ix, iy]]; if (PX.miroir && outilsPlus('pixels')) l.push([N - 1 - ix, iy]);
  let change = false; l.forEach(([a, b]) => { const k = b * N + a; if (t[k] !== ch) { t[k] = ch; change = true; } });
  if (change) d.images[PX.img] = t.join('');
  return change;
}
function pxRemplir(ix, iy, ch) {
  const d = pxCourant(); const N = d.taille; const t = d.images[PX.img].split(''); const cible = t[iy * N + ix]; if (cible === ch) return;
  const pile = [[ix, iy]];
  while (pile.length) { const [a, b] = pile.pop(); if (a < 0 || b < 0 || a >= N || b >= N || t[b * N + a] !== cible) continue; t[b * N + a] = ch; pile.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
  d.images[PX.img] = t.join('');
}
function pxCase(e) { const c = document.getElementById('px-toile'); const d = pxCourant(); const r = c.getBoundingClientRect(); const ix = Math.floor((e.clientX - r.left) / r.width * d.taille); const iy = Math.floor((e.clientY - r.top) / r.height * d.taille); return ix < 0 || iy < 0 || ix >= d.taille || iy >= d.taille ? null : [ix, iy]; }
function pxGeste(e, debut) {
  const d = pxCourant(); const p = pxCase(e); if (!d || !p) return;
  if (debut) { pxArreterApercu(); PX.histo.push({ id: d.id, img: PX.img, t: d.images[PX.img] }); if (PX.histo.length > 40) PX.histo.shift(); }
  const ch = PX.outil === 'gomme' ? '.' : PX_CODES[PX.couleur];
  if (PX.outil === 'pipette') { if (!debut) return; const v = d.images[PX.img][p[1] * d.taille + p[0]]; if (v === '.') PX.outil = 'gomme'; else { PX.couleur = PX_CODES.indexOf(v); PX.outil = 'crayon'; } render(); return; }
  if (PX.outil === 'pot') { if (debut) { pxRemplir(p[0], p[1], ch); pxDessiner(); pxSauver(); } return; }
  if (pxPoser(p[0], p[1], ch)) pxDessiner();
}
document.addEventListener('pointerdown', (e) => {
  if (!(e.target && e.target.id === 'px-toile') || e.button > 0) return;
  e.preventDefault(); PX.trace = true; try { e.target.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } pxGeste(e, true);
});
document.addEventListener('pointermove', (e) => { if (PX.trace && e.target && e.target.id === 'px-toile') pxGeste(e, false); });
document.addEventListener('pointerup', () => { if (!PX.trace) return; PX.trace = false; pxSauver(); pxRafraichirImages(); });
function pxRafraichirImages() { const d = pxCourant(); if (!d) return; document.querySelectorAll('.px-images [data-a="pxImage"] img').forEach((im, i) => { im.src = pxCanvas(d, i, 2, '#fff').toDataURL(); }); }
function pxArreterApercu() { if (!PX.apercu) return; clearInterval(PX.apercu); PX.apercu = null; const b = document.querySelector('[data-a="pxApercu"]'); if (b) { b.textContent = '▶ Voir bouger'; b.classList.remove('on'); } pxDessiner(); }
// PNG animé (APNG) : on assemble les images PNG du navigateur, chunk par chunk, avec leur CRC.
const PX_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function pxCrc(octets) { let c = 0xFFFFFFFF; for (let i = 0; i < octets.length; i++) c = PX_CRC[(c ^ octets[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function pxChunks(png) { const v = new DataView(png.buffer, png.byteOffset, png.byteLength); const l = []; let i = 8; while (i < png.length) { const n = v.getUint32(i); const type = String.fromCharCode(...png.subarray(i + 4, i + 8)); l.push({ type, data: png.subarray(i + 8, i + 8 + n) }); i += 12 + n; } return l; }
function pxApng(pngs, delaiMs) {
  const morceaux = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])];
  const chunk = (type, data) => { const o = new Uint8Array(12 + data.length); const v = new DataView(o.buffer); v.setUint32(0, data.length); for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i); o.set(data, 8); v.setUint32(8 + data.length, pxCrc(o.subarray(4, 8 + data.length))); morceaux.push(o); };
  const u32 = (...l) => { const o = new Uint8Array(l.length * 4); const v = new DataView(o.buffer); l.forEach((x, i) => v.setUint32(i * 4, x)); return o; };
  const premiers = pxChunks(pngs[0]); const ihdr = premiers.find((c) => c.type === 'IHDR').data; const W = new DataView(ihdr.buffer, ihdr.byteOffset).getUint32(0), H = new DataView(ihdr.buffer, ihdr.byteOffset).getUint32(4);
  chunk('IHDR', ihdr); chunk('acTL', u32(pngs.length, 0)); let seq = 0;
  pngs.forEach((png, i) => {
    const fc = new Uint8Array(26); const v = new DataView(fc.buffer); v.setUint32(0, seq++); v.setUint32(4, W); v.setUint32(8, H); v.setUint32(12, 0); v.setUint32(16, 0); v.setUint16(20, delaiMs); v.setUint16(22, 1000); fc[24] = 0; fc[25] = 0; chunk('fcTL', fc);
    pxChunks(png).filter((c) => c.type === 'IDAT').forEach((c) => { if (i === 0) chunk('IDAT', c.data); else { const f = new Uint8Array(4 + c.data.length); new DataView(f.buffer).setUint32(0, seq++); f.set(c.data, 4); chunk('fdAT', f); } });
  });
  chunk('IEND', new Uint8Array(0));
  const total = morceaux.reduce((a, m) => a + m.length, 0); const out = new Uint8Array(total); let p = 0; morceaux.forEach((m) => { out.set(m, p); p += m.length; }); return out;
}
// Couleur de perle la plus proche d'une couleur quelconque (pour les dessins de Flocon).
function pxPerleProche(hex) {
  const v = parseInt(hex.slice(1), 16); const r = v >> 16, g = (v >> 8) & 255, b = v & 255; let best = 0, dmin = Infinity;
  PX_PERLES.forEach(([, c], i) => { const w = parseInt(c.slice(1), 16); const dr = r - (w >> 16), dg = g - ((w >> 8) & 255), db = b - (w & 255); const dd = 2 * dr * dr + 4 * dg * dg + 3 * db * db; if (dd < dmin) { dmin = dd; best = i; } });
  return best;
}
// Le plan de perles : une case = une perle « midi » (5 mm), à l'échelle réelle sur un A4.
function pxPlanPerles(nom, W, H, cases) {
  const T = 5; const compte = {}; cases.forEach((i) => { if (i >= 0) compte[i] = (compte[i] || 0) + 1; });
  const total = Object.values(compte).reduce((a, b) => a + b, 0);
  const sombre = (c) => { const v = parseInt(c.slice(1), 16); return ((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) < 140; };
  const numeros = Object.keys(compte).map(Number).sort((a, b) => compte[b] - compte[a]); const num = {}; numeros.forEach((i, k) => { num[i] = k + 1; });
  let svg = '';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = cases[y * W + x]; const cx = x * T + T / 2, cy = y * T + T / 2;
    if (i < 0) svg += `<circle cx="${cx}" cy="${cy}" r="0.45" fill="#bbb"/>`;
    else { const c = PX_PERLES[i][1]; svg += `<circle cx="${cx}" cy="${cy}" r="2.15" fill="${c}" stroke="#555" stroke-width="0.15"/><text x="${cx}" y="${cy + 0.75}" fill="${sombre(c) ? '#fff' : '#222'}">${num[i]}</text>`; }
  }
  let lignes = ''; for (let k = 0; k <= W; k++) lignes += `<line x1="${k * T}" y1="0" x2="${k * T}" y2="${H * T}" stroke-width="${k % 5 === 0 ? 0.35 : 0.08}"/>`;
  for (let k = 0; k <= H; k++) lignes += `<line x1="0" y1="${k * T}" x2="${W * T}" y2="${k * T}" stroke-width="${k % 5 === 0 ? 0.35 : 0.08}"/>`;
  let reperes = ''; for (let k = 0; k < W; k++) reperes += `<text class="rep" x="${k * T + T / 2}" y="-1.3">${k + 1}</text>`;
  for (let k = 0; k < H; k++) reperes += `<text class="rep" x="-2.6" y="${k * T + T / 2 + 0.7}">${k + 1}</text>`;
  const larg = W * T, haut = H * T;
  const liste = numeros.map((i) => `<li><span class="p" style="background:${PX_PERLES[i][1]};color:${sombre(PX_PERLES[i][1]) ? '#fff' : '#222'}">${num[i]}</span><b>${compte[i]}</b> perle${compte[i] > 1 ? 's' : ''} ${esc(PX_PERLES[i][0])}</li>`).join('');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;font-family:sans-serif;color:#222}
    h1{font-size:16pt;margin:0 0 1mm}.sous{font-size:9.5pt;color:#555;margin:0 0 4mm}
    svg{display:block;margin:0 auto;overflow:visible}svg text{font:700 2.1px sans-serif;text-anchor:middle}svg .rep{font:400 1.8px sans-serif;fill:#666}svg line{stroke:#888}
    h2{font-size:12pt;margin:5mm 0 2mm}ul{list-style:none;padding:0;margin:0;columns:3;font-size:10pt}li{margin:0 0 1.6mm;break-inside:avoid;display:flex;align-items:center;gap:2mm}
    .p{display:inline-flex;align-items:center;justify-content:center;width:5mm;height:5mm;border-radius:50%;border:.3mm solid #555;font-size:7pt;font-weight:700}
    .conseil{box-sizing:border-box;margin-top:4mm;border:.4mm solid #F28C28;border-radius:3mm;padding:3mm 4mm;font-size:9.5pt;line-height:1.4}</style></head><body>
    <h1>Mon plan de perles : ${esc(nom)}</h1><p class="sous">${W} × ${H} perles · taille réelle (perles « midi », 5 mm) : pose ta plaque sur le plan, chaque rond est une perle. À l’impression, garde la taille réelle (100 %).</p>
    <svg width="${larg}mm" height="${haut}mm" viewBox="0 0 ${larg} ${haut}">${lignes}${svg}${reperes}</svg>
    <h2>Il te faut : ${total} perles</h2><ul>${liste}</ul>
    <div class="conseil"><b>Le repassage, c’est avec un adulte.</b> Pose une feuille de papier cuisson sur les perles, puis le fer chaud sans vapeur, en tournant doucement 10 à 20 secondes, jusqu’à ce que les perles fondent un peu. Laisse refroidir sous un livre pour qu’il reste bien plat, puis retourne et recommence de l’autre côté si tu veux.</div>
    </body></html>`;
}
async function pxImprimerPlan(nom, W, H, cases) {
  if (!cases.some((i) => i >= 0)) { toast('Ton dessin est vide : pose d’abord quelques pixels.'); return; }
  const r = await F.fairePdf('Plan de perles ' + nom, pxPlanPerles(nom, W, H, cases), { imprimer: true });
  toast(r && r.ok ? 'Ton plan de perles est prêt : la fenêtre de l’imprimante s’ouvre. Il est aussi dans ta galerie, en PDF.' : 'Je n’ai pas pu préparer le plan.', 7000);
}
const PX_NOMS = ['Mon héros', 'Ma créature', 'Mon trésor', 'Mon petit monstre', 'Mon robot', 'Mon animal', 'Ma potion', 'Mon vaisseau'];
Object.assign(A, {
  pxNouveau: (d) => {
    const n = Number(d.n); const l = pxDessins(); if (l.length >= 40) { toast('Tu as déjà 40 dessins : enlève-en un avant d’en créer un nouveau.'); return; }
    const x = { id: 'px' + Date.now().toString(36), nom: PX_NOMS[l.length % PX_NOMS.length], taille: n, images: ['.'.repeat(n * n)], modifie: new Date().toISOString() };
    l.push(x); PX.img = 0; PX.histo = []; PX.outil = 'crayon'; S.vue.pxId = x.id; sauverProfil(); render();
  },
  pxOuvrir: (d) => { PX.img = 0; PX.histo = []; PX.outil = 'crayon'; S.vue.pxId = d.id; render(); },
  pxOutil: (d) => { PX.outil = d.o; document.querySelectorAll('[data-a="pxOutil"]').forEach((b) => b.classList.toggle('on', b.dataset.o === d.o)); },
  pxCouleur: (d) => {
    PX.couleur = Number(d.i); if (PX.outil === 'gomme' || PX.outil === 'pipette') PX.outil = 'crayon';
    document.querySelectorAll('[data-a="pxCouleur"]').forEach((b) => b.classList.toggle('on', b.dataset.i === d.i));
    document.querySelectorAll('[data-a="pxOutil"]').forEach((b) => b.classList.toggle('on', b.dataset.o === PX.outil));
    const z = document.getElementById('px-nom-couleur'); if (z) z.innerHTML = 'Couleur : <b>' + esc(PX_PERLES[PX.couleur][0]) + '</b>';
  },
  pxMiroir: () => { PX.miroir = !PX.miroir; render(); },
  pxOignon: () => { PX.oignon = !PX.oignon; render(); },
  pxAnnuler: () => {
    const d = pxCourant(); if (!d) return; let k = PX.histo.length - 1; while (k >= 0 && PX.histo[k].id !== d.id) k--; if (k < 0) return;
    const h = PX.histo.splice(k, 1)[0]; if (h.img < d.images.length) { d.images[h.img] = h.t; PX.img = h.img; } pxArreterApercu(); pxSauver(); render();
  },
  pxImage: (d) => { pxArreterApercu(); PX.img = Number(d.i); render(); },
  pxAjoutImage: () => { const d = pxCourant(); if (!d || d.images.length >= 4) return; pxArreterApercu(); d.images.splice(PX.img + 1, 0, d.images[PX.img]); PX.img++; pxSauver(); render(); },
  pxEnleverImage: () => { const d = pxCourant(); if (!d || d.images.length < 2) return; pxArreterApercu(); d.images.splice(PX.img, 1); PX.img = Math.max(0, PX.img - 1); pxSauver(); render(); },
  pxApercu: () => {
    const d = pxCourant(); if (!d) return; if (PX.apercu) { pxArreterApercu(); return; }
    PX.apercuImg = 0; PX.apercu = setInterval(() => { if (!document.getElementById('px-toile')) { pxArreterApercu(); return; } PX.apercuImg = (PX.apercuImg + 1) % d.images.length; pxDessiner(); }, 250);
    const b = document.querySelector('[data-a="pxApercu"]'); if (b) { b.textContent = '■ Stop'; b.classList.add('on'); } pxDessiner();
  },
  pxRenommer: () => {
    const d = pxCourant(); if (!d) return; const h = document.querySelector('.entete h2'); if (!h) return;
    h.innerHTML = `<input class="champ" id="px-nom" maxlength="40" value="${esc(d.nom)}" style="font-size:20px;max-width:320px">`; const i = document.getElementById('px-nom'); i.focus(); i.select();
    const fin = () => { const v = i.value.trim(); if (v) d.nom = v; pxSauver(); render(); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') fin(); }); i.addEventListener('blur', fin, { once: true });
  },
  pxGarder: async () => {
    const d = pxCourant(); if (!d) return; const c = pxCanvas(d, PX.img, Math.max(8, Math.floor(640 / d.taille)), '#fff');
    const b = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    const r = await F.creationPhoto(d.nom, new Uint8Array(await b.arrayBuffer()), 'png');
    toast(r && r.ok ? 'Ton dessin en pixels est dans ta galerie !' : 'Je n’ai pas pu le garder.');
  },
  pxVideo: async () => {
    // Une image animée (PNG animé, comme un GIF) : elle bouge dans sa galerie, en boucle, sans dépendre d'un encodeur vidéo.
    const d = pxCourant(); if (!d || d.images.length < 2) return; pxArreterApercu();
    const k = Math.max(8, Math.floor(480 / d.taille));
    const pngs = await Promise.all(d.images.map(async (_, i) => { const b = await new Promise((ok) => pxCanvas(d, i, k, '#fff').toBlob(ok, 'image/png')); return new Uint8Array(await b.arrayBuffer()); }));
    const r = await F.creationPhoto(d.nom + ' animé', pxApng(pngs, 250), 'png');
    toast(r && r.ok ? 'Ton animation est dans ta galerie : elle bouge toute seule !' : 'Je n’ai pas pu la garder.');
  },
  pxPerles: () => { const d = pxCourant(); if (!d) return; pxImprimerPlan(d.nom, d.taille, d.taille, d.images[PX.img].split('').map((ch) => PX_CODES.indexOf(ch))); },
  pxPerlesSprite: () => {
    const v = S.vue; const cles = Object.keys(SPRITES); const sp = SPRITES[v.sprite || cles[v.graine % cles.length]]; const g = grille(sp);
    const W = g[0].length, H = g.length; const cases = []; g.forEach((l) => l.forEach((ch) => cases.push(ch === '.' ? -1 : pxPerleProche(sp.couleurs[ch]))));
    pxImprimerPlan(sp.nom, W, H, cases);
  }
});
// Retour : de l'éditeur à la liste de ses dessins.
const fermerVueAvantPixels = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'coloriages' && S.vue.mode === 'mespixels' && S.vue.pxId) { pxArreterApercu(); delete S.vue.pxId; render(); return; }
  fermerVueAvantPixels(d);
};
// Après chaque rendu : dessiner la grille si l'éditeur est à l'écran.
new MutationObserver(() => { const c = document.getElementById('px-toile'); if (c && !c.dataset.pret) { c.dataset.pret = '1'; pxDessiner(); } }).observe(document.documentElement, { childList: true, subtree: true });
(() => { const st = document.createElement('style'); st.textContent = `
.px-nouveau{display:flex;gap:var(--e-4);align-items:center;flex-wrap:wrap}
.px-liste{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:var(--e-3)}
.px-carte{background:var(--surface-pleine);border-radius:var(--r-l);padding:var(--e-3);display:flex;flex-direction:column;align-items:center;gap:var(--e-1);box-shadow:var(--ombre-m)}
.px-carte img{width:96px;height:96px;image-rendering:pixelated;border-radius:var(--r-s);box-shadow:inset 0 0 0 1px var(--trait)}
.px-feuille{display:flex;align-items:center;justify-content:center}
#px-toile{width:min(464px,calc(100vh - 250px));height:auto;aspect-ratio:1;image-rendering:pixelated;touch-action:none;cursor:crosshair;border-radius:var(--r-s);box-shadow:var(--ombre-m);background:var(--surface-pleine)}
.px-palette{display:grid;grid-template-columns:repeat(11,1fr);gap:5px}
.px-palette button{aspect-ratio:1;border-radius:50%;border:2px solid rgba(0,0,0,.18);min-width:0;padding:0}
.px-palette button.on{outline:3px solid var(--encre);outline-offset:2px}
.px-images{display:flex;gap:var(--e-2);flex-wrap:wrap;margin-bottom:var(--e-2)}
.px-images button{background:var(--surface-pleine);border-radius:var(--r-s);padding:3px;display:flex;flex-direction:column;align-items:center;font-size:var(--t-xs);border:2px solid transparent;box-shadow:var(--ombre-s)}
.px-images button.on{border-color:var(--accent)}
.px-images img{width:44px;height:44px;image-rendering:pixelated}
.px-images .px-ajout{border:2px dashed var(--accent);color:var(--accent);font-weight:700;padding:6px 10px;justify-content:center;box-shadow:none}`; document.head.appendChild(st); })();
