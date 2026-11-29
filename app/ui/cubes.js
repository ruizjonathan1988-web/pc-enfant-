// ======================================================================
// MON ATELIER 3D EN CUBES (façon Minecraft), fait pour Flocon.
// Poser, enlever, peindre des cubes ; symétrie ; annuler.
// Et surtout : un plan de montage imprimé étage par étage pour le construire
// en vrai (Lego, cubes en bois, sucres…), et un fichier pour l'imprimante 3D.
// Rangé dans Documents, « Mes créations 3D ».
// ======================================================================
/* global S, F, A, esc, entete, toast, render */
import * as THREE from './vendor/three.module.min.js';

const N = 20; // terrain de 20 × 20, 20 étages
const BLOCS = [
  ['Herbe', '#5DB346'], ['Terre', '#8B5A2B'], ['Pierre', '#8E8E8E'], ['Bois', '#B07A3E'], ['Planches', '#D9A86C'], ['Feuilles', '#2E7D32'],
  ['Eau', '#3D8BFF'], ['Sable', '#E8D28A'], ['Neige', '#F5F7FA'], ['Lave', '#FF5A1F'], ['Brique', '#B23A2E'], ['Or', '#F5C518'],
  ['Rose', '#F06292'], ['Violet', '#8E44AD'], ['Ciel', '#8FD3FF'], ['Nuit', '#22223B']
];
const IDEES_3D = ['Ta maison de rêve', 'Un animal en cubes', 'Ton prénom en relief', 'Un château avec des tours', 'Une fusée', 'Un arbre géant', 'Une île au trésor', 'Un robot'];
const C3 = { scene: null, rendu: null, camera: null, cubes: new Map(), mats: [], geo: null, fantome: null, sol: null, angle: Math.PI / 4, haut: 0.7, dist: 25, mode: 'poser', couleur: 0, miroir: false, miroirZ: false, forme: 'boule', taille: 4, apercu: null, coin: null, vue2d: false, etage: 0, histoire: [], appui: null, besoin: true, aSupprimer: null };
const cle = (x, y, z) => x + ',' + y + ',' + z;
function creation() { return (S.docs.cubes || []).find((c) => c.fichier === S.vue.fichier); }

// ---------- Scène ----------
function initScene() {
  if (C3.rendu || C3.pas3d) return;
  try { C3.rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (e) { C3.pas3d = true; return; }
  C3.rendu.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  C3.rendu.domElement.className = 'toile-cubes';
  C3.scene = new THREE.Scene(); C3.scene.background = new THREE.Color('#CFE8FF');
  C3.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  C3.scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.1));
  const soleil = new THREE.DirectionalLight(0xffffff, 1.4); soleil.position.set(30, 50, 20); C3.scene.add(soleil);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshLambertMaterial({ color: '#9CD97E' }));
  sol.rotation.x = -Math.PI / 2; sol.position.set(N / 2, 0, N / 2); sol.userData.sol = true; C3.sol = sol; C3.scene.add(sol);
  const grille = new THREE.GridHelper(N, N, 0x5a8f4a, 0x7fb86a); grille.position.set(N / 2, 0.01, N / 2); C3.scene.add(grille);
  C3.geo = new THREE.BoxGeometry(1, 1, 1);
  C3.aretes = new THREE.EdgesGeometry(C3.geo);
  C3.matArete = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 });
  C3.mats = BLOCS.map(([, c]) => new THREE.MeshLambertMaterial({ color: c, transparent: c === '#3D8BFF', opacity: c === '#3D8BFF' ? 0.85 : 1 }));
  C3.planEtage = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshBasicMaterial({ color: 0xFFD54F, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  C3.planEtage.rotation.x = -Math.PI / 2; C3.planEtage.position.set(N / 2, 0.02, N / 2); C3.planEtage.visible = false; C3.scene.add(C3.planEtage);
  C3.fantome = new THREE.Mesh(C3.geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })); C3.fantome.visible = false; C3.scene.add(C3.fantome);
  // Aperçu des formes toutes faites : plusieurs cubes translucides d'un coup.
  C3.apercu = new THREE.InstancedMesh(C3.geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), 1200); C3.apercu.count = 0; C3.apercu.visible = false; C3.scene.add(C3.apercu);
  const el = C3.rendu.domElement;
  el.addEventListener('pointerdown', (e) => { C3.appui = { x: e.clientX, y: e.clientY, a: C3.angle, h: C3.haut, bouge: false, bouton: e.button }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (C3.appui) { const dx = e.clientX - C3.appui.x, dy = e.clientY - C3.appui.y; if (Math.hypot(dx, dy) > 6) C3.appui.bouge = true;
      if (C3.appui.bouge) { C3.angle = C3.appui.a - dx * 0.008; C3.haut = Math.max(0.12, Math.min(1.45, C3.appui.h + dy * 0.006)); C3.fantome.visible = false; demander(); return; } }
    survol(e);
  });
  el.addEventListener('pointerup', (e) => { const a = C3.appui; C3.appui = null; if (a && !a.bouge) agir(e, a.bouton === 2); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { C3.dist = Math.max(10, Math.min(70, C3.dist + Math.sign(e.deltaY) * 2.5)); demander(); e.preventDefault(); }, { passive: false });
  const boucle = () => { if (!C3.rendu) return; if (C3.besoin) { C3.besoin = false; dessiner(); } requestAnimationFrame(boucle); };
  requestAnimationFrame(boucle);
}
function demander() { C3.besoin = true; }
function dessiner() {
  const el = C3.rendu.domElement; const z = el.parentElement; if (!z) return;
  const w = z.clientWidth, h = z.clientHeight; if (el.width !== Math.floor(w * C3.rendu.getPixelRatio()) || el.height !== Math.floor(h * C3.rendu.getPixelRatio())) { C3.rendu.setSize(w, h, false); C3.camera.aspect = w / h; C3.camera.updateProjectionMatrix(); }
  const c = new THREE.Vector3(N / 2, 2, N / 2);
  C3.camera.position.set(c.x + C3.dist * Math.cos(C3.haut) * Math.cos(C3.angle), c.y + C3.dist * Math.sin(C3.haut), c.z + C3.dist * Math.cos(C3.haut) * Math.sin(C3.angle));
  C3.camera.lookAt(c); C3.rendu.render(C3.scene, C3.camera);
}
function ajouterMaillage(x, y, z, ci) {
  const m = new THREE.Mesh(C3.geo, C3.mats[ci]); m.position.set(x + 0.5, y + 0.5, z + 0.5); m.userData = { x, y, z, ci };
  m.add(new THREE.LineSegments(C3.aretes, C3.matArete)); C3.scene.add(m); C3.cubes.set(cle(x, y, z), m);
}
function enleverMaillage(k) { const m = C3.cubes.get(k); if (m) { C3.scene.remove(m); C3.cubes.delete(k); } }
function chargerCreation(c) {
  for (const k of [...C3.cubes.keys()]) enleverMaillage(k);
  (c.cubes || []).forEach(([x, y, z, ci]) => ajouterMaillage(x, y, z, ci)); C3.histoire = []; demander();
}
const dedans = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < N && z < N && y < N;
function cibler(e) {
  const r = C3.rendu.domElement.getBoundingClientRect();
  const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const ray = new THREE.Raycaster(); ray.setFromCamera(p, C3.camera);
  const hits = ray.intersectObjects([...C3.cubes.values(), C3.sol], false); const h = hits[0]; if (!h) return null;
  if (h.object.userData.sol) { const x = Math.floor(h.point.x), z = Math.floor(h.point.z); return dedans(x, 0, z) ? { pose: [x, 0, z] } : null; }
  const { x, y, z } = h.object.userData; const n = h.face.normal;
  return { cube: [x, y, z], pose: [x + Math.round(n.x), y + Math.round(n.y), z + Math.round(n.z)] };
}
function cacherApercu() { if (C3.apercu && C3.apercu.visible) { C3.apercu.visible = false; C3.apercu.count = 0; demander(); } }
function montrerApercu(cases) {
  const a = C3.apercu; const m = new THREE.Matrix4(); let n = 0;
  for (const [x, y, z] of cases) { if (!dedans(x, y, z) || n >= 1200) continue; m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); a.setMatrixAt(n++, m); }
  a.count = n; a.instanceMatrix.needsUpdate = true; a.material.color.set(BLOCS[C3.couleur][1]); a.visible = n > 0; demander();
}
function survol(e) {
  const t = cibler(e); const f = C3.fantome;
  if (C3.mode === 'forme') {
    if (f.visible) f.visible = false;
    if (!t || !t.pose || !dedans(...t.pose)) { cacherApercu(); return; }
    montrerApercu(avecSymetrie(casesForme(C3.forme, C3.taille, t.pose))); return;
  }
  cacherApercu();
  if (!t) { if (f.visible) { f.visible = false; demander(); } return; }
  const pose = C3.mode === 'poser' || C3.mode === 'rectangle';
  const p = pose ? t.pose : t.cube; if (!p || !dedans(...p)) { f.visible = false; demander(); return; }
  f.visible = true; f.material.color.set(C3.mode === 'enlever' ? '#ff4444' : BLOCS[C3.couleur][1]);
  if (C3.mode === 'rectangle' && C3.coin) {
    // aperçu du rectangle entre le premier coin et la souris, à l'étage du premier coin
    const [a, y, b] = C3.coin; const x0 = Math.min(a, p[0]), x1 = Math.max(a, p[0]), z0 = Math.min(b, p[2]), z1 = Math.max(b, p[2]);
    f.position.set((x0 + x1 + 1) / 2, y + 0.5, (z0 + z1 + 1) / 2); f.scale.set(x1 - x0 + 1, 1, z1 - z0 + 1);
  } else { f.position.set(p[0] + 0.5, p[1] + 0.5, p[2] + 0.5); f.scale.setScalar(pose ? 1 : 1.04); }
  demander();
}
function appliquer(op) {
  // op : [{ k, avant, apres }] ; avant/apres = index de couleur ou null
  for (const o of op) { enleverMaillage(o.k); if (o.apres !== null) { const [x, y, z] = o.k.split(',').map(Number); ajouterMaillage(x, y, z, o.apres); } }
  demander(); sauverCubes();
}
// Symétrie : gauche-droite (miroir) et avant-arrière (miroirZ), cumulables.
function avecSymetrie(cases) {
  const l = [];
  for (const p of cases) {
    l.push(p);
    if (C3.miroir) l.push([N - 1 - p[0], p[1], p[2]]);
    if (C3.miroirZ) l.push([p[0], p[1], N - 1 - p[2]]);
    if (C3.miroir && C3.miroirZ) l.push([N - 1 - p[0], p[1], N - 1 - p[2]]);
  }
  return l;
}
// ---------- Formes toutes faites (boule, cylindre, pyramide, arche) ----------
// La forme est posée sur la case visée (son bas au niveau de la case), centrée dessus.
const FORMES = [['boule', '⚪ Boule'], ['cylindre', '🥫 Cylindre'], ['pyramide', '🔺 Pyramide'], ['arche', '🌈 Arche']];
function casesForme(forme, n, base) {
  const [bx, by, bz] = base; const o = Math.floor((n - 1) / 2); const c = (n - 1) / 2; const l = [];
  const r2 = (n / 2) * (n / 2) + 0.3;
  if (forme === 'boule') {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) if ((i - c) ** 2 + (j - c) ** 2 + (k - c) ** 2 <= r2) l.push([bx - o + i, by + k, bz - o + j]);
  } else if (forme === 'cylindre') {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i - c) ** 2 + (j - c) ** 2 <= r2) for (let k = 0; k < n; k++) l.push([bx - o + i, by + k, bz - o + j]);
  } else if (forme === 'pyramide') {
    for (let k = 0; 2 * k < n; k++) for (let i = k; i < n - k; i++) for (let j = k; j < n - k; j++) l.push([bx - o + i, by + k, bz - o + j]);
  } else if (forme === 'arche') {
    // une arche le long de la largeur : deux piliers et un arrondi, ouverture au milieu
    const prof = n >= 6 ? 2 : 1; const r = Math.max(0, (n - 2) / 2); const droit = Math.max(0, n - 1 - Math.ceil(r));
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const dx = Math.abs(i - c); let trou = false;
      if (n >= 3 && dx < r + 0.01) { const hTrou = droit + Math.sqrt(Math.max(0, r * r - dx * dx)) - 0.5; trou = k < hTrou; }
      if (!trou) for (let j = 0; j < prof; j++) l.push([bx - o + i, by + k, bz + j]);
    }
  }
  return l;
}
// Une opération (annulable d'un coup) pour une liste de cases, avec la symétrie.
function operation(cases, mode) {
  const toutes = []; const vu = new Set();
  for (const q of avecSymetrie(cases)) { if (!dedans(...q)) continue; const k = cle(...q); if (!vu.has(k)) { vu.add(k); toutes.push(q); } }
  const op = [];
  for (const [x, y, z] of toutes) {
    const k = cle(x, y, z); const avant = C3.cubes.has(k) ? C3.cubes.get(k).userData.ci : null;
    const apres = mode === 'enlever' ? null : C3.couleur;
    if (mode === 'poser' && avant !== null) continue; if (mode !== 'poser' && avant === null) continue; if (mode === 'peindre' && avant === apres) continue;
    op.push({ k, avant, apres });
  }
  return op;
}
function memoriser(op) { if (!op.length) return; C3.histoire.push(op); if (C3.histoire.length > 200) C3.histoire.shift(); majCompteur(); }
function majCompteur() { const n = document.getElementById('cubes-nb'); if (n) n.textContent = C3.cubes.size + ' cube' + (C3.cubes.size > 1 ? 's' : ''); }
function agir(e, droit) {
  const t = cibler(e); if (!t) return; const mode = droit ? 'enlever' : C3.mode;
  let op;
  if (mode === 'forme') {
    const p = t.pose; if (!p || !dedans(...p)) return;
    op = operation(casesForme(C3.forme, C3.taille, p), 'poser');
    if (!op.length) { toast('Pas de place ici pour la forme.'); return; }
  } else if (mode === 'rectangle') {
    const p = t.pose; if (!p || !dedans(...p)) return;
    if (!C3.coin) { C3.coin = p; toast('Premier coin posé ! Clique sur le coin opposé.'); survol(e); return; }
    const [a, y, b] = C3.coin; C3.coin = null; const cases = [];
    for (let x = Math.min(a, p[0]); x <= Math.max(a, p[0]); x++) for (let z = Math.min(b, p[2]); z <= Math.max(b, p[2]); z++) cases.push([x, y, z]);
    op = operation(cases, 'poser');
  } else {
    const p = mode === 'poser' ? t.pose : t.cube; if (!p || !dedans(...p)) return;
    op = operation([p], mode);
  }
  if (!op.length) return; appliquer(op); memoriser(op); survol(e); dessiner2d();
}
let minuterieCubes = null;
function donnees() { return [...C3.cubes.values()].map((m) => [m.userData.x, m.userData.y, m.userData.z, m.userData.ci]); }
function sauverCubes() { const c = creation(); if (!c) return; c.cubes = donnees(); c.modifie = new Date().toISOString(); const { fichier, ...d } = c; clearTimeout(minuterieCubes); minuterieCubes = setTimeout(() => F.ecrireDoc('cubes', fichier, d), 500); }
async function sauverCubesMaintenant() { clearTimeout(minuterieCubes); const c = creation(); if (c) { c.cubes = donnees(); const { fichier, ...d } = c; await F.ecrireDoc('cubes', fichier, d); } }

// ---------- Étage par étage : une vue de dessus en 2D, plus facile que la 3D ----------
const T2 = 26;
function plan2dHtml() {
  return `<div class="plan-2d"><div class="rang entre"><b>Étage ${C3.etage + 1}</b><span class="rang"><button class="puce" data-a="cEtage" data-d="-1" ${C3.etage ? '' : 'disabled'}>▼ Descendre</button><button class="puce" data-a="cEtage" data-d="1" ${C3.etage < N - 1 ? '' : 'disabled'}>▲ Monter</button></span></div>
    <canvas id="cubes-2d" width="${N * T2}" height="${N * T2}"></canvas><p class="muet aide-cubes">${C3.mode === 'forme' ? 'Clique pour poser la forme à cet étage.' : `Clique ou glisse pour ${C3.mode === 'enlever' ? 'enlever' : C3.mode === 'peindre' ? 'peindre' : 'poser'} des cubes.`} Les cases pâles : l’étage du dessous.</p></div>`;
}
function dessiner2d() {
  const c = document.getElementById('cubes-2d'); if (!c) return; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  for (const m of C3.cubes.values()) { const u = m.userData; if (u.y === C3.etage - 1) { x.globalAlpha = 0.28; x.fillStyle = BLOCS[u.ci][1]; x.fillRect(u.x * T2, u.z * T2, T2, T2); } }
  x.globalAlpha = 1;
  for (const m of C3.cubes.values()) { const u = m.userData; if (u.y === C3.etage) { x.fillStyle = BLOCS[u.ci][1]; x.fillRect(u.x * T2 + 1, u.z * T2 + 1, T2 - 2, T2 - 2); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(u.x * T2 + T2 / 2, u.z * T2 + T2 / 2, T2 * 0.22, 0, 7); x.fill(); } }
  x.strokeStyle = 'rgba(30,42,74,.18)'; x.lineWidth = 1; x.beginPath();
  for (let i = 0; i <= N; i++) { x.moveTo(i * T2 + 0.5, 0); x.lineTo(i * T2 + 0.5, N * T2); x.moveTo(0, i * T2 + 0.5); x.lineTo(N * T2, i * T2 + 0.5); }
  x.stroke();
  if (C3.miroir || C3.miroirZ) {
    x.strokeStyle = 'rgba(224,69,123,.6)'; x.lineWidth = 2; x.setLineDash([6, 4]); x.beginPath();
    if (C3.miroir) { x.moveTo(N * T2 / 2, 0); x.lineTo(N * T2 / 2, N * T2); }
    if (C3.miroirZ) { x.moveTo(0, N * T2 / 2); x.lineTo(N * T2, N * T2 / 2); }
    x.stroke(); x.setLineDash([]);
  }
}
function brancher2d() {
  const c = document.getElementById('cubes-2d'); if (!c || c.dataset.pret) return; c.dataset.pret = '1';
  let geste = null;
  const caseDe = (e) => { const r = c.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * N), C3.etage, Math.floor((e.clientY - r.top) / r.height * N)]; };
  const faire = (p) => { const k = p.join(','); if (geste.vues.has(k)) return; geste.vues.add(k); const op = operation([p], geste.mode); if (op.length) { appliquer(op); geste.op.push(...op); dessiner2d(); } };
  c.addEventListener('pointerdown', (e) => {
    const p = caseDe(e); if (!dedans(...p)) return;
    if (C3.mode === 'forme' && e.button !== 2) { const op = operation(casesForme(C3.forme, C3.taille, p), 'poser'); if (op.length) { appliquer(op); memoriser(op); dessiner2d(); } else toast('Pas de place ici pour la forme.'); e.preventDefault(); return; }
    c.setPointerCapture(e.pointerId);
    let mode = e.button === 2 ? 'enlever' : C3.mode === 'enlever' ? 'enlever' : C3.mode === 'peindre' ? 'peindre' : 'poser';
    // en mode poser, partir d'une case pleine efface (comme une gomme) : plus naturel en 2D
    if (mode === 'poser' && C3.cubes.has(cle(...p))) mode = 'enlever';
    geste = { mode, vues: new Set(), op: [] }; faire(p); e.preventDefault();
  });
  c.addEventListener('pointermove', (e) => { if (geste) { const p = caseDe(e); if (dedans(...p)) faire(p); } });
  c.addEventListener('pointerup', () => { if (geste) { memoriser(geste.op); geste = null; } });
  c.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ---------- Vers le vrai monde : plan de montage et imprimante 3D ----------
// Nom de couleur « Lego » de chaque bloc, pour la liste des briques à sortir de la boîte.
const COULEURS_LEGO = ['vert', 'marron', 'gris', 'marron clair', 'beige', 'vert foncé', 'bleu', 'jaune sable', 'blanc', 'orange', 'rouge', 'jaune', 'rose', 'violet', 'bleu ciel', 'noir'];
const TAILLES_BRIQUES = [[2, 4], [2, 3], [2, 2], [1, 4], [1, 3], [1, 2], [1, 1]];
// Découpe un étage en vraies briques : les plus grandes d'abord, tournées si besoin, une seule couleur par brique.
// Options (pour le plan de montage) :
//   ordre 'z' (par rangées, par défaut) ou 'x' (par colonnes) ; orient 'h' ou 'v' : sens essayé d'abord ;
//   decale : 1 ou 2 = en début de rangée, commencer par une brique de 1 ou 2 tenons de long pour décaler les joints ;
//   stock : Map « 2×4|ci » → nombre de briques encore dans sa boîte (on n'utilise que celles-là si possible).
function briquesEtage(cases, opts) {
  const o = opts || {};
  const libre = new Map(cases); const origine = new Map(cases); const briques = [];
  const ordre = [...libre.keys()].map((k) => k.split(',').map(Number)).sort(o.ordre === 'x' ? (p, q) => p[0] - q[0] || p[1] - q[1] : (p, q) => p[1] - q[1] || p[0] - q[0]);
  const essayer = (x, z, ci, avecStock, court) => {
    for (const [a, b] of TAILLES_BRIQUES) {
      const nom = a + '×' + b;
      if (avecStock && !((o.stock.get(nom + '|' + ci) || 0) > 0)) continue;
      const sens = a === b ? [[a, b]] : (o.orient === 'v' ? [[a, b], [b, a]] : [[b, a], [a, b]]);
      for (const [w, d] of sens) {
        if (court && (o.ordre === 'x' ? d : w) > court) continue; // longueur le long de la rangée
        let ok = true;
        for (let i = 0; i < w && ok; i++) for (let j = 0; j < d && ok; j++) if (libre.get((x + i) + ',' + (z + j)) !== ci) ok = false;
        if (ok) return [w, d, nom];
      }
    }
    return null;
  };
  for (const [x, z] of ordre) {
    const ci = libre.get(x + ',' + z); if (ci === undefined) continue;
    const avant = origine.get(o.ordre === 'x' ? x + ',' + (z - 1) : (x - 1) + ',' + z) === ci;
    const court = o.decale && !avant ? o.decale : 0;
    let pose = null; let manque = false;
    if (o.stock) { pose = (court && essayer(x, z, ci, true, true)) || essayer(x, z, ci, true, false); if (!pose) { manque = true; pose = essayer(x, z, ci, false, false); } }
    else pose = (court && essayer(x, z, ci, false, true)) || essayer(x, z, ci, false, false);
    const [w, d, nom] = pose;
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) libre.delete((x + i) + ',' + (z + j));
    if (o.stock && !manque) o.stock.set(nom + '|' + ci, o.stock.get(nom + '|' + ci) - 1);
    briques.push({ x, z, w, d, ci, nom, manque });
  }
  return briques;
}
// Joints alignés avec l'étage du dessous (mauvais : le mur se fend) et briques à cheval sur deux briques (bien).
function noteSolidite(briques, dessous) {
  if (!dessous || !dessous.length) return { alignes: 0, cheval: 0 };
  const idDessous = new Map(); dessous.forEach((b, n) => { for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) idDessous.set((b.x + i) + ',' + (b.z + j), n); });
  const id = new Map(); briques.forEach((b, n) => { for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) id.set((b.x + i) + ',' + (b.z + j), n); });
  let alignes = 0, cheval = 0;
  for (const [k, n] of id) {
    const [x, z] = k.split(',').map(Number);
    for (const v of [(x + 1) + ',' + z, x + ',' + (z + 1)]) {
      if (!id.has(v) || id.get(v) === n) continue; // pas un joint de cet étage
      if (idDessous.has(k) && idDessous.has(v) && idDessous.get(k) !== idDessous.get(v)) alignes++;
    }
  }
  briques.forEach((b) => { const s = new Set(); for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) { const k = (b.x + i) + ',' + (b.z + j); if (idDessous.has(k)) s.add(idDessous.get(k)); } if (s.size >= 2) cheval++; });
  return { alignes, cheval };
}
// Pour le plan : plusieurs découpages possibles par étage, on garde le plus solide (joints décalés).
function briquesEtagePlan(cases, dessous, stock) {
  let meilleur = null;
  for (const ordre of ['z', 'x']) for (const orient of ['h', 'v']) for (const decale of [0, 1, 2]) {
    const st = stock ? new Map(stock) : null;
    const br = briquesEtage(cases, { ordre, orient, decale, stock: st });
    const n = noteSolidite(br, dessous); const manques = br.filter((q) => q.manque).length;
    const score = manques * 100 + n.alignes * 3 - n.cheval * 2 + br.length;
    if (!meilleur || score < meilleur.score) meilleur = { score, br, st };
  }
  if (stock && meilleur.st) { stock.clear(); for (const [k, v] of meilleur.st) stock.set(k, v); }
  return meilleur.br;
}
// Les briques qui risquent de lâcher : en l'air (rien dessous ni dessus) ou tenues par un seul tenon.
function briquesFragiles(parEtage, plein) {
  const l = [];
  for (const [y, br] of parEtage) {
    if (y === 0) continue;
    for (const b of br) {
      let liens = 0;
      for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) { if (plein.has(cle(b.x + i, y - 1, b.z + j))) liens++; if (plein.has(cle(b.x + i, y + 1, b.z + j))) liens++; }
      if (liens <= 1) l.push({ y, b, enLair: liens === 0 });
    }
  }
  return l;
}
// « Ma boîte de Lego » : ce qu'elle possède, rangé dans son profil (« 2×4|10 » → nombre).
function boiteLego() { if (!S.profil.boiteLego) S.profil.boiteLego = {}; return S.profil.boiteLego; }
function boiteRemplie() { return !!(S.profil && S.profil.boiteLego && Object.keys(S.profil.boiteLego).length); }
function dessinBrique(a, b, couleur) {
  const U = 9; let s = `<svg viewBox="0 0 ${b * U + 2} ${a * U + 2}" width="${(b * U + 2) * 2.2}" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="${b * U}" height="${a * U}" rx="1.5" fill="${couleur}" stroke="#111" stroke-width="1"/>`;
  for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) s += `<circle cx="${1 + i * U + U / 2}" cy="${1 + j * U + U / 2}" r="2.6" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>`;
  return s + '</svg>';
}
function boiteHtml(c) {
  const b = boiteLego(); const ci = S.vue.boiteCi === undefined ? 10 : S.vue.boiteCi;
  const utilisees = new Set((c.cubes || []).map((q) => q[3]));
  const total = (i) => TAILLES_BRIQUES.reduce((n, [x, y]) => n + (b[x + '×' + y + '|' + i] || 0), 0);
  return `<div class="boite-lego"><div class="rang entre"><h3>📦 Ma boîte de Lego</h3><button class="btn doux petit" data-a="cBoite">Terminé</button></div>
    <p class="muet" style="margin:0">Va voir dans ta boîte ! Choisis une couleur, puis compte tes briques. Le plan n’utilisera que ce que tu as.</p>
    <div class="couleurs-boite">${BLOCS.map(([n, col], i) => `<button class="${ci === i ? 'on' : ''}" data-a="cBoiteCi" data-i="${i}" title="${esc(COULEURS_LEGO[i])}" style="background:${col}">${total(i) ? `<i>${total(i)}</i>` : utilisees.has(i) ? '<i>·</i>' : ''}</button>`).join('')}</div>
    <b>Briques ${esc(COULEURS_LEGO[ci])}${utilisees.has(ci) ? ' (dans ta création)' : ''}</b>
    <div class="tailles-boite">${TAILLES_BRIQUES.map(([x, y]) => { const t = x + '×' + y; const n = b[t + '|' + ci] || 0; return `<div class="ligne-boite">${dessinBrique(x, y, BLOCS[ci][1])}<span>${t}</span><button class="puce" data-a="cBoiteN" data-t="${t}" data-d="-1" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button class="puce" data-a="cBoiteN" data-t="${t}" data-d="1">+</button></div>`; }).join('')}</div>
    ${boiteRemplie() ? '<button class="puce" data-a="cBoiteVider">Vider ma boîte (n’importe quelles briques)</button>' : '<p class="muet" style="margin:0">Boîte vide : le plan prend n’importe quelles briques.</p>'}</div>`;
}
function listeBriques(briques) {
  const t = new Map();
  for (const q of briques) { const k = q.nom + '|' + q.ci; t.set(k, (t.get(k) || 0) + 1); }
  const rang = (n) => TAILLES_BRIQUES.findIndex(([a, b]) => a + '×' + b === n);
  return [...t.entries()].map(([k, n]) => { const [nom, ci] = k.split('|'); return { nom, ci: Number(ci), n }; }).sort((p, q) => rang(p.nom) - rang(q.nom) || p.ci - q.ci);
}
// Ce qui manque dans sa boîte, avec une idée de remplacement (même taille d'une autre couleur, ou des petites).
function manquesHtml(toutes, reste) {
  const m = listeBriques(toutes.filter((q) => q.manque)); if (!m.length) return '<div class="manque tout-bon"><b>Tout est dans ta boîte !</b> Le plan n’utilise que tes briques.</div>';
  const idee = (q) => {
    const autres = BLOCS.map((_, i) => i).filter((i) => i !== q.ci && (reste.get(q.nom + '|' + i) || 0) >= q.n).slice(0, 2).map((i) => COULEURS_LEGO[i]);
    const [a, b] = q.nom.split('×').map(Number); const ids = [];
    if (a * b > 1) for (const [x, y] of TAILLES_BRIQUES) { const t = x + '×' + y; const par = (a * b) / (x * y); if (t !== q.nom && Number.isInteger(par) && par <= 4 && (x <= a && y <= b) && (reste.get(t + '|' + q.ci) || 0) >= par * q.n) { ids.push(`${par} brique${par > 1 ? 's' : ''} ${t} ${COULEURS_LEGO[q.ci]} pour chacune`); break; } }
    if (autres.length) ids.push(`une ${q.nom} ${autres.join(' ou ')}`);
    return ids.length ? ' — tu peux la remplacer par ' + ids.join(', ou ') : '';
  };
  return `<div class="manque"><b>Il te manque :</b><ul>${m.map((q) => `<li>${q.n} brique${q.n > 1 ? 's' : ''} ${q.nom} ${esc(COULEURS_LEGO[q.ci])}${esc(idee(q))}</li>`).join('')}</ul></div>`;
}
function puceBrique(q) { return `<span class="br"><i style="background:${BLOCS[q.ci][1]}"></i><b>${q.n} ×</b> brique ${q.nom} ${esc(COULEURS_LEGO[q.ci])}</span>`; }
function planDeMontage(c, image, boite) {
  const l = c.cubes || []; if (!l.length) return null;
  const b0 = boite === undefined ? (S.profil && S.profil.boiteLego) || {} : boite || {};
  const stock = Object.keys(b0).length ? new Map(Object.entries(b0).map(([k, v]) => [k, Number(v) || 0])) : null;
  const xs = l.map((q) => q[0]), zs = l.map((q) => q[2]); const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const W = x1 - x0 + 1, D = z1 - z0 + 1;
  const etages = [...new Set(l.map((q) => q[1]))].sort((a, b) => a - b);
  const casesDe = (y) => l.filter((q) => q[1] === y).map((q) => [q[0] + ',' + q[2], q[3]]);
  const parEtage = new Map(); let precedent = null;
  for (const y of etages) { const br = briquesEtagePlan(casesDe(y), parEtage.get(y - 1) || null, stock); parEtage.set(y, br); precedent = br; }
  const plein = new Set(l.map((q) => cle(q[0], q[1], q[2])));
  const fragiles = briquesFragiles(parEtage, plein); const fragile = new Set(fragiles.map((f) => f.y + ':' + f.b.x + ',' + f.b.z));
  const numEtage = new Map(etages.map((y, i) => [y, i + 1]));
  const toutes = [...parEtage.values()].flat();
  const U = 10; // une case = 10 unités SVG
  const svg = (y) => {
    const br = parEtage.get(y); const dessous = l.filter((q) => q[1] === y - 1);
    let s = `<svg viewBox="-2 -2 ${W * U + 4} ${D * U + 4}" xmlns="http://www.w3.org/2000/svg">`;
    s += `<defs><pattern id="h${y}" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="#fff"/><line x1="0" y1="0" x2="0" y2="3" stroke="#c8c8c8" stroke-width="1.2"/></pattern></defs>`;
    for (let i = 0; i <= W; i++) s += `<line x1="${i * U}" y1="0" x2="${i * U}" y2="${D * U}" stroke="#e4e4e4" stroke-width="0.4"/>`;
    for (let j = 0; j <= D; j++) s += `<line x1="0" y1="${j * U}" x2="${W * U}" y2="${j * U}" stroke="#e4e4e4" stroke-width="0.4"/>`;
    for (const q of dessous) s += `<rect x="${(q[0] - x0) * U}" y="${(q[2] - z0) * U}" width="${U}" height="${U}" fill="url(#h${y})" stroke="#bbb" stroke-width="0.4"/>`;
    for (const b of br) {
      const X = (b.x - x0) * U, Z = (b.z - z0) * U; const clair = [8, 7, 11, 14, 4].includes(b.ci);
      s += `<rect x="${X}" y="${Z}" width="${b.w * U}" height="${b.d * U}" fill="${BLOCS[b.ci][1]}"/>`;
      for (let i = 1; i < b.w; i++) s += `<line x1="${X + i * U}" y1="${Z}" x2="${X + i * U}" y2="${Z + b.d * U}" stroke="${clair ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.45)'}" stroke-width="0.5"/>`;
      for (let j = 1; j < b.d; j++) s += `<line x1="${X}" y1="${Z + j * U}" x2="${X + b.w * U}" y2="${Z + j * U}" stroke="${clair ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.45)'}" stroke-width="0.5"/>`;
      for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) s += `<circle cx="${X + i * U + U / 2}" cy="${Z + j * U + U / 2}" r="${U * 0.3}" fill="none" stroke="${clair ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.55)'}" stroke-width="0.6"/>`;
      s += `<rect x="${X + 0.6}" y="${Z + 0.6}" width="${b.w * U - 1.2}" height="${b.d * U - 1.2}" fill="none" stroke="#111" stroke-width="1.1" rx="0.8"/>`;
      if (fragile.has(y + ':' + b.x + ',' + b.z)) s += `<rect x="${X - 1}" y="${Z - 1}" width="${b.w * U + 2}" height="${b.d * U + 2}" fill="none" stroke="#E53935" stroke-width="1.4" stroke-dasharray="2 1.5" rx="1"/><text x="${X + b.w * U - 1}" y="${Z + 4}" font-size="6" font-weight="bold" fill="#E53935" text-anchor="end">!</text>`;
    }
    return s + '</svg>';
  };
  // taille d'une case à l'impression : le plan tient dans une demi-page
  const T = Math.max(4, Math.min(10, Math.floor(85 / Math.max(W, D))));
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:12mm}body{font-family:sans-serif;margin:0;color:#222}
    h1{margin:0 0 3mm;font-size:22pt}.couv{text-align:center;page-break-after:always}.couv img{max-width:170mm;max-height:120mm;border-radius:4mm;margin:5mm 0}
    .liste{display:flex;flex-wrap:wrap;gap:2.5mm 6mm;justify-content:center;font-size:12pt;text-align:left}.br{white-space:nowrap}.br i{display:inline-block;width:6mm;height:4mm;border:1.2px solid #111;border-radius:1mm;vertical-align:middle;margin-right:2mm}
    .etage .liste{justify-content:flex-start;font-size:10pt;gap:1mm 4mm}.etage .br i{width:4.5mm;height:3mm}
    .etages{display:grid;grid-template-columns:1fr 1fr;gap:8mm 10mm}.etage{break-inside:avoid}.etage h2{font-size:13pt;margin:0 0 2mm}
    .etage svg{width:${W * T}mm;height:${D * T}mm;max-width:100%;display:block;margin-bottom:2mm}
    .astuce{font-size:10.5pt;color:#555;margin:2mm 0 5mm}
    .manque,.attention{text-align:left;border:1.5px solid #E53935;border-radius:3mm;padding:3mm 5mm;margin:3mm auto;max-width:170mm;font-size:11pt}.manque{border-color:#F5A623}.manque.tout-bon{border-color:#2FA36B}
    .manque ul,.attention ul{margin:1mm 0 0;padding-left:5mm}</style></head><body>
    <div class="couv"><h1>${esc(c.titre || 'Ma création')}</h1><p>Le plan pour la construire en vraies briques de construction (Lego ou autres).</p>${image ? `<img src="${image}">` : ''}
    <h2>Ce qu’il te faut</h2><div class="liste">${listeBriques(toutes).map(puceBrique).join('')}</div>
    <p class="astuce">${toutes.length} briques en tout (${l.length} tenons), ${etages.length} étage${etages.length > 1 ? 's' : ''}. Les briques se croisent d’un étage à l’autre, comme un vrai mur : c’est plus solide. Pas la bonne brique ? Deux petites côte à côte font pareil !</p>
    ${stock ? manquesHtml(toutes, stock) : ''}
    ${fragiles.length ? `<div class="attention"><b>Attention, ${fragiles.length > 1 ? 'des endroits fragiles' : 'un endroit fragile'}</b> (entouré${fragiles.length > 1 ? 's' : ''} en rouge sur le plan) :<ul>${fragiles.slice(0, 5).map((f) => `<li>Étage ${numEtage.get(f.y)} : la brique ${f.b.nom} ${esc(COULEURS_LEGO[f.b.ci])} ${f.enLair ? 'ne touche rien dessous ni dessus : elle tombera. Ajoute des cubes pour la soutenir.' : 'ne tient que par un seul tenon : construis doucement, ou ajoute un cube à côté.'}</li>`).join('')}${fragiles.length > 5 ? `<li>… et ${fragiles.length - 5} autre${fragiles.length - 5 > 1 ? 's' : ''}.</li>` : ''}</ul></div>` : ''}</div>
    <p class="astuce">Construis étage par étage, en commençant par le bas. Chaque brique est entourée d’un trait épais ; les ronds, ce sont les tenons. Les cases rayées montrent l’étage d’en dessous, pour t’aider à te repérer. Le haut de chaque plan, c’est le fond de ta création.</p>
    <div class="etages">${etages.map((y, i) => `<div class="etage"><h2>Étage ${i + 1}${i === 0 ? ' (en bas)' : ''}</h2>${svg(y)}<div class="liste">${listeBriques(parEtage.get(y)).map(puceBrique).join('')}</div></div>`).join('')}</div></body></html>`;
}
function stl(l, mm) {
  const plein = new Set(l.map((q) => cle(q[0], q[1], q[2]))); const tri = [];
  const faces = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]], [[0, 1, 0], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]]];
  for (const [x, y, z] of l) for (const [n, c] of faces) {
    if (plein.has(cle(x + n[0], y + n[1], z + n[2]))) continue;
    // Y devient Z pour l'imprimante (le haut est l'axe Z)
    const p = c.map(([a, b, d]) => [(x + a) * mm, (z + d) * mm, (y + b) * mm]); const nn = [n[0], n[2], n[1]];
    // sens des triangles : la normale doit sortir du cube (on vérifie, puis on inverse si besoin)
    const sens = (a, b, c2) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]]; const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; return cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2]; };
    if (sens(p[0], p[1], p[2]) > 0) tri.push([nn, p[0], p[1], p[2]], [nn, p[0], p[2], p[3]]); else tri.push([nn, p[0], p[2], p[1]], [nn, p[0], p[3], p[2]]);
  }
  const buf = new ArrayBuffer(84 + tri.length * 50); const v = new DataView(buf); v.setUint32(80, tri.length, true);
  tri.forEach((t, i) => { let o = 84 + i * 50; for (const pt of t) { for (const k of pt) { v.setFloat32(o, k, true); o += 4; } } v.setUint16(o, 0, true); });
  return new Uint8Array(buf);
}

// ---------- Affichage ----------
function vueCubes() {
  const v = S.vue; const c = creation();
  if (!v.fichier || !c) {
    const l = (S.docs.cubes || []).slice().sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
    return `<div class="section cubes">${entete('Mon atelier 3D')}
      <div class="panneau affiche-cubes"><div class="grow"><h3>Construis en cubes… puis en vrai !</h3><p class="muet" style="margin:4px 0 10px">Ta création peut devenir un plan de montage pour tes Lego, ou un objet sorti d’une imprimante 3D.</p>
        <div class="rang"><input class="champ" data-in="cNouveau" maxlength="50" placeholder="${esc(IDEES_3D[Math.floor(Date.now() / 60000) % IDEES_3D.length])}" value="${esc(v.titre || '')}"><button class="btn" data-a="cCreer">Construire</button></div></div><div class="grande-e">🧊</div></div>
      ${l.length ? `<div class="liste">${l.map((x) => `<div class="ligne-histoire"><button class="ligne grow" data-a="cOuvrir" data-f="${esc(x.fichier)}"><span class="grow"><b>${esc(x.titre)}</b><br><span class="muet">${(x.cubes || []).length} cubes</span></span></button><button class="btn doux petit" data-a="cSupprimer" data-f="${esc(x.fichier)}">${C3.aSupprimer === x.fichier ? 'Sûr ?' : '🗑'}</button></div>`).join('')}</div>` : ''}</div>`;
  }
  const plus = outilsPlus('cubes');
  const modes = [['poser', '➕ Poser'], ['rectangle', '▭ Rectangle'], ['forme', '🔷 Formes'], ['enlever', '➖ Enlever'], ['peindre', '🖌 Peindre']].filter(([m]) => plus || (m !== 'rectangle' && m !== 'forme') || C3.mode === m);
  const choixForme = C3.mode === 'forme' ? `<div class="choix-forme"><div class="rang wrap">${FORMES.map(([f, n]) => `<button class="puce ${C3.forme === f ? 'on' : ''}" data-a="cForme" data-f="${f}">${n}</button>`).join('')}</div>
      <label class="rang taille-forme"><span>Taille</span><button class="puce" data-a="cTaille" data-d="-1" ${C3.taille <= 2 ? 'disabled' : ''}>−</button><b>${C3.taille}</b><button class="puce" data-a="cTaille" data-d="1" ${C3.taille >= 8 ? 'disabled' : ''}>+</button></label></div>` : '';
  const boite = S.vue.boite ? boiteHtml(c) : '';
  return `<div class="section cubes">${entete(c.titre, `<span class="etiquette" id="cubes-nb">${(c.cubes || []).length} cubes</span>`)}
    <div class="atelier-cubes"><div class="cubes-gauche ${C3.vue2d ? 'avec-2d' : ''}"><div class="zone-cubes" id="cubes-zone"></div>${C3.vue2d ? plan2dHtml() : ''}</div>
      <div class="panneau outils-cubes">
        ${boite}<div class="outils-normaux" ${S.vue.boite ? 'hidden' : ''}>
        <div class="modes-cubes">${modes.map(([m, n]) => `<button class="${C3.mode === m ? 'on' : ''}" data-a="cMode" data-m="${m}">${n}</button>`).join('')}</div>${choixForme}
        <div class="blocs">${BLOCS.map(([n, col], i) => `<button class="${C3.couleur === i ? 'on' : ''}" data-a="cCouleur" data-i="${i}" title="${esc(n)}"><span style="background:${col}"></span>${esc(n)}</button>`).join('')}</div>
        <div class="rang wrap">${plus || C3.miroir ? `<button class="puce ${C3.miroir ? 'on' : ''}" data-a="cMiroir" title="Symétrie gauche-droite">🪞 Gauche-droite</button>` : ''}${plus || C3.miroirZ ? `<button class="puce ${C3.miroirZ ? 'on' : ''}" data-a="cMiroirZ" title="Symétrie avant-arrière">🪞 Avant-arrière</button>` : ''}<button class="puce" data-a="cAnnuler">↶ Annuler</button><button class="puce" data-a="cVue" data-v="face">Face</button><button class="puce" data-a="cVue" data-v="dessus">Dessus</button><button class="puce" data-a="cVue" data-v="tour">↻</button>${plus || C3.vue2d ? `<button class="puce ${C3.vue2d ? 'on' : ''}" data-a="cVue2d">🗺 Étage par étage</button>` : ''}${boutonPlus('cubes')}</div>
        <p class="muet aide-cubes">Clic : ${C3.mode === 'poser' ? 'poser un cube' : C3.mode === 'rectangle' ? 'un coin, puis le coin opposé : tout se remplit' : C3.mode === 'forme' ? 'poser la forme (Annuler l’enlève d’un coup)' : C3.mode === 'enlever' ? 'enlever' : 'peindre'} · clic droit : enlever · glisser : tourner · molette : zoomer</p>
        <h3>En vrai</h3>
        <button class="btn" data-a="cPlan">🧱 Imprimer le plan de montage</button>
        <button class="btn doux" data-a="cStl">🖨 Fichier pour l’imprimante 3D</button>
        <button class="btn doux" data-a="cBoite">📦 Ma boîte de Lego${boiteRemplie() ? ' ✓' : ''}</button>
        <button class="btn doux" data-a="cPhoto">📷 Photo dans ma galerie</button>
      </div></div></div></div>`;
}
function cubesApresRendu() {
  const z = document.getElementById('cubes-zone');
  if (!z) { if (C3.rendu && C3.rendu.domElement.parentElement) C3.rendu.domElement.remove(); return; }
  initScene();
  if (C3.pas3d) { z.innerHTML = '<div class="message-cam" style="display:flex;color:var(--encre)">Cet ordinateur ne sait pas afficher la 3D (carte graphique trop ancienne ou pilote manquant). Demande à un adulte de mettre à jour le pilote graphique.</div>'; return; }
  if (C3.rendu.domElement.parentElement !== z) z.appendChild(C3.rendu.domElement);
  const c = creation(); if (c && C3.charge !== c.fichier) { C3.charge = c.fichier; chargerCreation(c); }
  C3.planEtage.visible = C3.vue2d; C3.planEtage.position.y = C3.etage + 0.02;
  brancher2d(); dessiner2d(); demander();
}
// Styles propres aux nouveaux outils (injectés ici pour ne pas toucher style.css).
(() => { const st = document.createElement('style'); st.textContent = `
.modes-cubes{grid-template-columns:repeat(2,1fr)!important}
.cubes-gauche{display:grid;gap:var(--e-3);min-width:0}
.cubes-gauche.avec-2d{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}
.cubes-gauche.avec-2d .zone-cubes{min-height:360px}
.plan-2d{background:var(--surface-pleine);border-radius:var(--r-l);padding:var(--e-3);box-shadow:var(--ombre-l);display:grid;gap:var(--e-2)}
.plan-2d .entre{justify-content:space-between;align-items:center}
.plan-2d canvas{width:100%;max-height:calc(100vh - 360px);aspect-ratio:1;object-fit:contain;border-radius:var(--r-s);cursor:crosshair;touch-action:none;border:2px solid var(--trait)}
.plan-2d button[disabled]{opacity:.4}
.choix-forme{display:grid;gap:var(--e-2);background:var(--accent-pale);border-radius:var(--r-m);padding:var(--e-2)}
.taille-forme{align-items:center;gap:var(--e-2)}.taille-forme b{min-width:22px;text-align:center;font-size:var(--t-l)}
.choix-forme button[disabled]{opacity:.4}
.outils-normaux{display:grid;gap:var(--e-3)}
.boite-lego{display:grid;gap:var(--e-3)}
.boite-lego .couleurs-boite{display:grid;grid-template-columns:repeat(8,1fr);gap:4px}
.boite-lego .couleurs-boite button{height:30px;border-radius:var(--r-s);border:2px solid var(--trait);position:relative}
.boite-lego .couleurs-boite button.on{outline:3px solid var(--accent);outline-offset:1px}
.boite-lego .couleurs-boite button i{position:absolute;right:-4px;top:-6px;background:var(--accent);color:#fff;font-style:normal;font-size:10px;border-radius:8px;padding:0 4px}
.boite-lego .tailles-boite{display:grid;gap:5px}
.boite-lego .ligne-boite{display:grid;grid-template-columns:auto 1fr auto auto auto;align-items:center;gap:6px}
.boite-lego .ligne-boite svg{height:22px}
.boite-lego .ligne-boite b{min-width:28px;text-align:center}
@media (max-width:1300px){.cubes-gauche.avec-2d{grid-template-columns:1fr}}
`; document.head.appendChild(st); })();
window.addEventListener('resize', () => demander());
Object.assign(A, {
  cCreer: async () => {
    const titre = String(S.vue.titre || '').trim() || 'Ma création'; const fichier = 'c-' + Date.now().toString(36) + '.json';
    await F.ecrireDoc('cubes', fichier, { titre, cubes: [], cree: new Date().toISOString(), modifie: new Date().toISOString() });
    S.docs.cubes = await F.listerDocs('cubes'); C3.charge = null; S.vue = { ref: 'cubes', fichier }; render();
  },
  cOuvrir: (d) => { C3.charge = null; S.vue = { ref: 'cubes', fichier: d.f }; render(); },
  cSupprimer: async (d) => {
    if (C3.aSupprimer !== d.f) { C3.aSupprimer = d.f; render(); setTimeout(() => { if (C3.aSupprimer === d.f) { C3.aSupprimer = null; render(); } }, 4000); return; }
    C3.aSupprimer = null; await F.effacerDoc('cubes', d.f); S.docs.cubes = await F.listerDocs('cubes'); render();
  },
  cMode: (d) => { C3.mode = d.m; C3.coin = null; cacherApercu(); render(); },
  cVue2d: () => { C3.vue2d = !C3.vue2d; if (C3.vue2d) { C3.haut = 1.1; } render(); if (C3.vue2d) setTimeout(() => { const g = document.getElementById('cubes-2d'); if (g) g.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 50); },
  cEtage: (d) => { C3.etage = Math.max(0, Math.min(N - 1, C3.etage + Number(d.d))); render(); },
  cCouleur: (d) => { C3.couleur = Number(d.i); if (C3.mode === 'enlever') C3.mode = 'poser'; render(); },
  cMiroir: () => { C3.miroir = !C3.miroir; render(); },
  cMiroirZ: () => { C3.miroirZ = !C3.miroirZ; render(); },
  cForme: (d) => { C3.forme = d.f; render(); },
  cTaille: (d) => { C3.taille = Math.max(2, Math.min(8, C3.taille + Number(d.d))); render(); },
  cBoite: () => { S.vue.boite = !S.vue.boite; if (S.vue.boite && S.vue.boiteCi === undefined) { const c = creation(); const u = [...new Set((c.cubes || []).map((q) => q[3]))]; S.vue.boiteCi = u.length ? u[0] : 10; } render(); },
  cBoiteCi: (d) => { S.vue.boiteCi = Number(d.i); render(); },
  cBoiteN: (d) => { const b = boiteLego(); const k = d.t + '|' + S.vue.boiteCi; const n = Math.max(0, Math.min(999, (b[k] || 0) + Number(d.d))); if (n) b[k] = n; else delete b[k]; sauverProfil(); render(); },
  cBoiteVider: () => { S.profil.boiteLego = {}; sauverProfil(); toast('Boîte vidée : le plan utilisera n’importe quelles briques.'); render(); },
  cAnnuler: () => { C3.coin = null; const op = C3.histoire.pop(); if (!op) return; appliquer(op.map((o) => ({ k: o.k, avant: o.apres, apres: o.avant }))); majCompteur(); dessiner2d(); },
  cVue: (d) => { if (d.v === 'face') { C3.angle = Math.PI / 2; C3.haut = 0.2; } else if (d.v === 'dessus') { C3.haut = 1.45; } else C3.angle += Math.PI / 2; demander(); },
  cPlan: async () => {
    await sauverCubesMaintenant(); const c = creation(); if (!(c.cubes || []).length) { toast('Pose d’abord quelques cubes !'); return; }
    dessiner(); const image = C3.rendu.domElement.toDataURL('image/jpeg', 0.85);
    const r = await F.fairePdf('Plan de montage ' + c.titre, planDeMontage(c, image), { imprimer: true });
    toast(r && r.ok ? 'Le plan part à l’imprimante : à toi de le construire en vrai !' : 'Je n’ai pas pu faire le plan.', 6000);
  },
  cStl: async () => {
    await sauverCubesMaintenant(); const c = creation(); if (!(c.cubes || []).length) { toast('Pose d’abord quelques cubes !'); return; }
    const r = await F.ecrireStl(c.titre, stl(c.cubes, 5));
    toast(r && r.ok ? 'Fichier prêt dans Documents, « Mes créations 3D » (1 cube = 5 mm). Donne-le à un adulte pour l’imprimante 3D.' : 'Je n’ai pas pu préparer le fichier.', 8000);
  },
  cPhoto: async () => {
    dessiner(); const b = await new Promise((ok) => C3.rendu.domElement.toBlob(ok, 'image/png'));
    const r = await F.creationPhoto(creation().titre, new Uint8Array(await b.arrayBuffer()), 'png');
    toast(r && r.ok ? 'Ta création est dans ta galerie !' : 'Je n’ai pas pu prendre la photo.');
  }
});
Object.assign(SAISIES, { cNouveau: (v) => { S.vue.titre = v; } });
const fermerVueAvantCubes = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'cubes' && S.vue.fichier && S.vue.boite) { S.vue.boite = false; render(); return; }
  if (S.vue && S.vue.ref === 'cubes' && S.vue.fichier) { await sauverCubesMaintenant(); C3.charge = null; C3.coin = null; S.vue = { ref: 'cubes' }; S.docs.cubes = await F.listerDocs('cubes'); render(); return; }
  fermerVueAvantCubes(d);
};
// Annuler au clavier (Ctrl+Z).
document.addEventListener('keydown', (e) => { if (S.vue && S.vue.ref === 'cubes' && S.vue.fichier && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); A.cAnnuler(); } });
Object.assign(window, { vueCubes, cubesApresRendu, C3, BLOCS, stlCubes: stl, planDeMontage, briquesEtage, briquesEtagePlan, noteSolidite, casesForme, avecSymetrie });
