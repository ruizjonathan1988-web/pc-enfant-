'use strict';
// Logique pure de la tirelire, partagée par le gardien (compte SYSTEM) et l'interface.
// Aucune entrée/sortie ici : tout est testable sans Windows.

const crypto = require('crypto');

const JETON_MIN = 15;

function hacherPin(pin, sel) {
  return crypto.createHash('sha256').update(String(sel) + ':' + String(pin)).digest('hex');
}

function pinValide(config, pin) {
  if (!config || !config.pinHash || pin === undefined || pin === null) return false;
  return hacherPin(pin, config.pinSel) === config.pinHash;
}

// Identifiant de semaine : date du lundi (heure locale) au format AAAA-MM-JJ.
function idSemaine(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jour = (d.getDay() + 6) % 7; // lundi = 0
  d.setDate(d.getDate() - jour);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// ---------- Plages horaires ----------
// config.plages : null (aucune limite) ou { semaine, mercredi, weekend, vacances }.
// semaine = lundi, mardi, jeudi, vendredi ; chaque jour : { de: 'HH:MM', a: 'HH:MM' } ou null (pas de limite ce jour-là).
// vacances : true = tous les jours suivent le réglage du week-end. Heures locales de l'ordinateur.
const JOURS_PLAGES = ['semaine', 'mercredi', 'weekend'];
function minutesDe(h) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h || '').trim()); if (!m) return null; const v = Number(m[1]) * 60 + Number(m[2]); return Number(m[1]) <= 24 && Number(m[2]) < 60 && v <= 1440 ? v : null; }
function heureDe(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
function normaliserPlages(p) {
  if (!p || typeof p !== 'object') return null;
  const r = { vacances: !!p.vacances };
  let une = false;
  for (const j of JOURS_PLAGES) {
    const x = p[j]; const de = x && minutesDe(x.de); const a = x && minutesDe(x.a);
    if (x && de !== null && a !== null && de < a) { r[j] = { de: heureDe(de), a: heureDe(a) }; une = true; } else r[j] = null;
  }
  return une ? r : null;
}
function plageDuJour(plages, date) {
  const p = normaliserPlages(plages); if (!p) return null;
  const j = date.getDay(); // 0 = dimanche
  const cle = p.vacances || j === 0 || j === 6 ? 'weekend' : j === 3 ? 'mercredi' : 'semaine';
  const x = p[cle]; return x ? { de: minutesDe(x.de), a: minutesDe(x.a) } : null;
}
function dansPlage(plages, date) {
  const p = plageDuJour(plages, date); if (!p) return true;
  const m = date.getHours() * 60 + date.getMinutes();
  return m >= p.de && m < p.a;
}
// Minutes avant la prochaine fermeture (null : pas de fermeture dans les 26 prochaines heures, ou déjà fermé).
function minutesAvantFin(plages, date) {
  if (!normaliserPlages(plages) || !dansPlage(plages, date)) return null;
  const t0 = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes());
  for (let k = 1; k <= 26 * 60; k++) { const d = new Date(t0.getTime() + k * 60000); if (!dansPlage(plages, d)) return k; }
  return null;
}
// Prochain moment où l'ordinateur rouvre (null : ouvert maintenant, ou pas d'ouverture dans les 8 jours).
function prochaineOuverture(plages, date) {
  if (!normaliserPlages(plages) || dansPlage(plages, date)) return null;
  const t0 = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes());
  for (let k = 1; k <= 8 * 1440; k++) { const d = new Date(t0.getTime() + k * 60000); if (dansPlage(plages, d)) return d; }
  return null;
}
// Ce que voit l'interface : ouvert ou non, quand ça rouvre, dans combien de minutes ça ferme.
function etatPlage(plages, date) {
  if (!normaliserPlages(plages)) return null;
  const ouverte = dansPlage(plages, date);
  const r = prochaineOuverture(plages, date);
  return { ouverte, rouvre: r ? r.toISOString() : null, finDans: ouverte ? minutesAvantFin(plages, date) : null };
}

// ---------- Temps par jour ----------
// config.tempsJour : absent ou null (pas de limite par jour : seulement les jetons de la semaine, comme avant),
// ou { semaine, mercredi, weekend } en minutes (null = sans limite ce jour-là). Mêmes jours que les plages horaires.
// Le temps « à deux » ne compte pas. Les nouvelles installations reçoivent TEMPS_JOUR_DEFAUT (installer.ps1) ;
// une installation existante n'a pas de tempsJour, donc rien ne change pour elle.
const TEMPS_JOUR_DEFAUT = { semaine: 60, mercredi: 90, weekend: 90 };
function normaliserTempsJour(t) {
  if (!t || typeof t !== 'object') return null;
  const r = {}; let un = false;
  for (const j of JOURS_PLAGES) {
    const v = t[j];
    const n = v === null || v === undefined || v === '' ? NaN : Math.floor(Number(v));
    if (Number.isFinite(n) && n >= 0) { r[j] = Math.min(24 * 60, Math.floor(n / JETON_MIN) * JETON_MIN); un = true; } else r[j] = null;
  }
  return un ? r : null;
}
function cleJour(date) { const j = date.getDay(); return j === 0 || j === 6 ? 'weekend' : j === 3 ? 'mercredi' : 'semaine'; }
function jourLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
// Jetons déjà dépensés ce jour-là (séances commencées ce jour, sans le temps « à deux », jetons rendus déduits).
function jetonsPrisLeJour(etat, date) {
  if (!etat) return 0;
  const k = jourLocal(date); let n = 0;
  for (const x of etat.journal || []) if (x && !x.aDeux && x.debut && jourLocal(new Date(x.debut)) === k) n += Math.max(0, (x.pris || 0) - (x.rendus || 0));
  const s = etat.session;
  if (s && !s.fermee && !s.aDeux && s.debut && jourLocal(new Date(s.debut)) === k) n += s.pris || 0;
  return n;
}
// Jetons qu'elle peut encore prendre aujourd'hui (null : pas de limite par jour).
function resteJour(config, etat, date) {
  const t = normaliserTempsJour(config && config.tempsJour); if (!t) return null;
  const m = t[cleJour(date)]; if (m === null) return null;
  return Math.max(0, Math.floor(m / JETON_MIN) - jetonsPrisLeJour(etat, date));
}

function etatInitial(config, maintenant) {
  return { version: 1, semaine: idSemaine(maintenant), jetonsRestants: config.jetonsSemaine, session: null, attente: 0, journal: [] };
}

function limiteSession(session, config) {
  if (!session) return 0;
  if (session.aDeux) return config.aDeuxMaxMinutes || 120;
  return session.pris * JETON_MIN;
}

// Ferme la session en cours et rend les jetons entiers non entamés.
function fermerSession(etat, config, raison, maintenant) {
  const s = etat.session;
  if (!s || s.fermee) return etat;
  let rendus = 0;
  if (!s.aDeux) {
    const utilises = Math.ceil(s.minutes / JETON_MIN);
    rendus = Math.max(0, s.pris - utilises);
  }
  etat.jetonsRestants += rendus;
  s.fermee = true;
  s.raison = raison;
  s.rendus = rendus;
  if (maintenant) s.fermeeLe = maintenant.toISOString();
  etat.journal = (etat.journal || []).concat([{ id: s.id, debut: s.debut, minutes: s.minutes, pris: s.pris, rendus, aDeux: !!s.aDeux, raison }]).slice(-60);
  return etat;
}

/**
 * Un tic par minute.
 * etat     : état persistant (écrit seulement par le gardien)
 * config   : réglages parent
 * demande  : ce que l'interface demande ({ sessionId, jetons, aDeuxPin, fini })
 * actif    : la session Windows de l'enfant est-elle ouverte et active ?
 * Retourne { etat, deconnecter, message }
 */
const PAUSE_MAX = 45;
function tic(etatEntree, config, demande, maintenant, actif) {
  let etat = etatEntree ? JSON.parse(JSON.stringify(etatEntree)) : etatInitial(config, maintenant);
  let deconnecter = false;
  let message = null;

  // Nouvelle semaine : la tirelire se remplit, sans report.
  const sem = idSemaine(maintenant);
  if (etat.semaine !== sem) {
    if (etat.session && !etat.session.fermee) fermerSession(etat, config, 'semaine', maintenant);
    etat.semaine = sem;
    etat.jetonsRestants = config.jetonsSemaine;
  }

  // Nouvelle séance demandée par l'interface.
  // (Une demande refusée hors plage ne s'ouvre jamais plus tard toute seule.)
  if (demande && demande.sessionId && (!etat.session || etat.session.id !== demande.sessionId) && etat.refusPlage !== demande.sessionId) {
    const aDeux = !!demande.aDeuxPin && pinValide(config, demande.aDeuxPin);
    // Hors des plages horaires, seule la séance « à deux » (code parent) s'ouvre.
    if (!aDeux && !dansPlage(config.plages, maintenant)) {
      etat.refusPlage = demande.sessionId; message = 'hors-plage';
    } else {
    if (etat.session && !etat.session.fermee) fermerSession(etat, config, 'nouvelle', maintenant);
    // Temps par jour : pas plus de jetons que ce qu'il reste pour aujourd'hui.
    const rj = resteJour(config, etat, maintenant);
    const max = Math.min(config.maxParSeance, etat.jetonsRestants, rj === null ? Infinity : rj);
    const pris = aDeux ? 0 : Math.max(0, Math.min(Math.floor(Number(demande.jetons) || 0), max));
    etat.jetonsRestants -= pris;
    etat.session = { id: demande.sessionId, debut: maintenant.toISOString(), pris, aDeux, minutes: 0, fermee: false };
    etat.attente = 0;
    if (demande.aDeuxPin && !aDeux) message = 'pin-refuse';
    }
  }

  const s = etat.session;
  const enCours = s && !s.fermee;

  // Fin de la plage horaire : la séance se termine comme à la fin du temps (sauf à deux).
  if (enCours && !s.aDeux && !dansPlage(config.plages, maintenant)) {
    fermerSession(etat, config, 'plage', maintenant);
    etat.attente = 0;
  } else if (enCours && demande && demande.fini && demande.sessionId === s.id) {
  // « J'ai fini » : on ferme et on rend les jetons non entamés.
    fermerSession(etat, config, 'fini', maintenant);
  } else if (actif) {
    if (enCours) {
      // Pause bricolage : pendant un défi « Mes mains », l'écran attend et le temps ne défile pas,
      // dans la limite de PAUSE_MAX minutes par séance (ensuite, le temps reprend normalement).
      const enPause = demande && demande.pause && demande.pause.sessionId === s.id;
      if (enPause && (s.pauseMinutes || 0) < (config.pauseMax === undefined ? PAUSE_MAX : config.pauseMax)) s.pauseMinutes = (s.pauseMinutes || 0) + 1;
      else s.minutes += 1;
      if (s.minutes >= limiteSession(s, config)) {
        // Temps écoulé : la séance se ferme, l'écran « au revoir » a une minute pour s'afficher.
        fermerSession(etat, config, 'temps', maintenant);
        etat.attente = 0;
      }
    } else {
      // Session Windows ouverte sans séance en cours : un peu de grâce, puis déconnexion.
      // Après un temps écoulé, une seule minute ; sinon quelques minutes pour choisir ses jetons.
      etat.attente = (etat.attente || 0) + 1;
      // Première connexion (atelier) : 30 minutes, une seule fois, tant qu'aucune séance n'a eu lieu.
      const premiere = demande && demande.atelier && !(etat.journal || []).length && !s;
      // Niveau 4 du permis : fin douce, cinq minutes pour terminer tranquillement.
      const graceTemps = (config.niveau || 1) >= 4 ? 5 : 1;
      // La grâce courte ne vaut que juste après la fin du temps : à la connexion suivante (même un peu plus tard),
      // elle retrouve le temps normal pour choisir ses jetons.
      const justeApres = s && (s.raison === 'temps' || s.raison === 'parent' || s.raison === 'plage') && s.fermeeLe && (maintenant - new Date(s.fermeeLe)) <= (graceTemps + 2) * 60000;
      const grace = premiere ? 30 : justeApres ? graceTemps : (config.graceMinutes || 5);
      if (etat.attente > grace) { deconnecter = true; etat.attente = 0; }
    }
  }

  const sc = etat.session;
  etat.resteMinutes = sc && !sc.fermee ? Math.max(0, limiteSession(sc, config) - sc.minutes) : 0;
  // Avec une plage horaire, il reste au plus le temps avant la fermeture.
  const finDans = sc && !sc.fermee && !sc.aDeux ? minutesAvantFin(config.plages, maintenant) : null;
  if (finDans !== null) etat.resteMinutes = Math.min(etat.resteMinutes, finDans);
  etat.plage = etatPlage(config.plages, maintenant);
  etat.majLe = maintenant.toISOString();
  return { etat, deconnecter, message };
}

// Changements demandés depuis le panneau parent : appliqués seulement avec le bon code.
const CLES_PARENT = ['plages', 'pauseMax', 'jetonsSemaine', 'maxParSeance', 'aDeuxMaxMinutes', 'sites', 'jeux', 'logiciels', 'niveau', 'interdits', 'tempsJour', 'aidesWindows'];
function appliquerParent(config, etat, requete) {
  if (!requete || !pinValide(config, requete.pin)) return { ok: false, config, etat };
  const c = JSON.parse(JSON.stringify(config));
  const e = etat ? JSON.parse(JSON.stringify(etat)) : etat;
  const ch = requete.changements || {};
  for (const k of CLES_PARENT) if (ch[k] !== undefined) c[k] = ch[k];
  c.jetonsSemaine = Math.max(0, Math.min(40, Math.floor(Number(c.jetonsSemaine) || 0)));
  c.maxParSeance = Math.max(1, Math.min(8, Math.floor(Number(c.maxParSeance) || 1)));
  c.niveau = Math.max(1, Math.min(4, Math.floor(Number(c.niveau) || 1)));
  if (ch.plages !== undefined) c.plages = normaliserPlages(ch.plages);
  if (ch.tempsJour !== undefined) c.tempsJour = normaliserTempsJour(ch.tempsJour);
  // Aides de Windows (Narrateur, Loupe, sous-titres) : seulement un vrai « oui » les permet.
  if (ch.aidesWindows !== undefined) c.aidesWindows = ch.aidesWindows === true;
  if (c.pauseMax !== undefined) c.pauseMax = Math.max(0, Math.min(90, Math.floor(Number(c.pauseMax) || 0)));
  if (ch.ajouterJetons && e) e.jetonsRestants = Math.max(0, e.jetonsRestants + Math.floor(Number(ch.ajouterJetons)));
  // Depuis le téléphone : terminer la séance en cours (les jetons non commencés sont rendus, comme toujours).
  if (ch.terminer && e && e.session && !e.session.fermee) fermerSession(e, c, 'parent', requete.maintenant ? new Date(requete.maintenant) : new Date());
  if (ch.nouveauPin && String(ch.nouveauPin).length >= 4) {
    c.pinSel = crypto.randomBytes(8).toString('hex');
    c.pinHash = hacherPin(ch.nouveauPin, c.pinSel);
  }
  return { ok: true, config: c, etat: e };
}

function configParDefaut() {
  return {
    version: 1,
    enfant: { prenom: 'Mon enfant', compte: 'Enfant', sid: null },
    jetonsSemaine: 8,
    maxParSeance: 5,
    aDeuxMaxMinutes: 120,
    graceMinutes: 5,
    niveau: 1,
    pinSel: null,
    pinHash: null,
    sites: null, // null = liste par défaut de l'application
    jeux: [],
    logiciels: null
  };
}

module.exports = { TEMPS_JOUR_DEFAUT, normaliserTempsJour, cleJour, jetonsPrisLeJour, resteJour, normaliserPlages, plageDuJour, dansPlage, minutesAvantFin, prochaineOuverture, etatPlage, PAUSE_MAX, JETON_MIN, hacherPin, pinValide, idSemaine, etatInitial, limiteSession, fermerSession, tic, appliquerParent, configParDefaut };
