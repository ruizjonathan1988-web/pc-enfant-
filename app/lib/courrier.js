'use strict';
// « Ma boîte aux lettres » : les lettres surprises reçues restent (dans l'état où elle les a laissées, libérées ou non),
// et elle peut écrire une réponse à leur expéditeur. Ses lettres « partent » vers le parent, qui les lit dans
// l'Espace parent et peut y répondre en signant comme il veut (« Le Père Noël ») : la réponse arrive dans sa boîte.
// Rien ne quitte le PC : Documents\Mes carnets\courrier.json. Aucun compteur, aucune note, aucun délai imposé.
// Module sans interface, chargé par Node (tests/courrier.test.js) et par l'interface (window.COURRIER).
(function (racine, fabrique) {
  const m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.COURRIER = m;
})(this, function () {
  const FICHIER = 'courrier.json';
  const MAX_LETTRES = 80;
  const MAX_TEXTE = 3000;

  const ligne = (t, max) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, max);
  const bloc = (t, max) => String(t == null ? '' : t).replace(/\r\n?/g, '\n').trim().slice(0, max);
  const paras = (l, max) => (Array.isArray(l) ? l : [l]).map((p) => bloc(p, max)).filter(Boolean).slice(0, 40);

  function vide() { return { version: 1, lettres: [] }; }

  function normaliserLettre(x) {
    if (!x || typeof x !== 'object' || !x.id) return null;
    const sens = x.sens === 'envoye' ? 'envoye' : 'recu';
    const y = {
      id: ligne(x.id, 80), sens, de: ligne(x.de, 80), a: ligne(x.a, 80), objet: ligne(x.objet, 120),
      texte: paras(x.texte, MAX_TEXTE), signature: paras(x.signature, 200).slice(0, 6), ps: bloc(x.ps, 600),
      le: String(x.le || ''), lu: !!x.lu, notifiee: !!x.notifiee
    };
    if (!y.texte.length) return null;
    if (x.pieceJointe) y.pieceJointe = ligne(x.pieceJointe, 60);
    if (x.messageFin) y.messageFin = ligne(x.messageFin, 200);
    if (x.libere) y.libere = true;
    if (x.surprise) y.surprise = ligne(x.surprise, 80);
    if (x.repondA) y.repondA = ligne(x.repondA, 80);
    return y;
  }
  // Ce qui est lu sur le disque passe par ici : un fichier abîmé ou retouché ne casse rien.
  function normaliser(d) {
    const r = vide(); if (!d || typeof d !== 'object') return r;
    const vus = new Set();
    (Array.isArray(d.lettres) ? d.lettres : []).forEach((x) => { const y = normaliserLettre(x); if (y && !vus.has(y.id)) { vus.add(y.id); r.lettres.push(y); } });
    r.lettres = r.lettres.slice(0, MAX_LETTRES);
    return r;
  }
  const trouver = (d, id) => normaliser(d).lettres.find((x) => x.id === id) || null;
  const iso = (t) => new Date(t || Date.now()).toISOString();
  const nouvelId = (prefixe, t) => prefixe + '-' + Number(t || Date.now()).toString(36) + Math.random().toString(36).slice(2, 6);

  // Une lettre surprise arrive : on la garde (une seule fois par surprise), pour qu'elle puisse la relire plus tard,
  // même quand le parent a retiré le dossier ou que les dates sont passées. La vidéo n'est pas copiée.
  function garderSurprise(d, s, maintenant) {
    const r = normaliser(d); if (!s || !s.id) return r;
    const id = 'surprise:' + s.id;
    if (r.lettres.some((x) => x.id === id)) return r;
    const y = normaliserLettre({ id, sens: 'recu', de: s.expediteur, a: s.destinataires, objet: s.objet, texte: s.lettre, signature: s.signature, ps: s.ps,
      pieceJointe: s.pieceJointe, messageFin: s.messageFin, surprise: s.id, le: iso(maintenant), notifiee: true });
    if (y) r.lettres.unshift(y);
    r.lettres = r.lettres.slice(0, MAX_LETTRES);
    return r;
  }
  function modifier(d, id, champs) {
    const r = normaliser(d); const x = r.lettres.find((l) => l.id === id); if (x) Object.assign(x, champs);
    return normaliser(r);
  }
  const marquerLibere = (d, surpriseId) => modifier(d, 'surprise:' + surpriseId, { libere: true });
  const marquerLu = (d, id) => modifier(d, id, { lu: true });
  const marquerNotifiee = (d, id) => modifier(d, id, { notifiee: true });

  // Elle écrit : la lettre est rangée dans « Envoyées ». À qui : un expéditeur d'une lettre reçue.
  function envoyer(d, l, maintenant) {
    const r = normaliser(d);
    const y = normaliserLettre({ id: nouvelId('lettre', maintenant), sens: 'envoye', de: l.de, a: l.a, objet: l.objet, texte: l.texte, signature: l.signature, le: iso(maintenant), lu: true, notifiee: true, repondA: l.repondA });
    if (!y || !y.a) return r;
    r.lettres.unshift(y); r.lettres = r.lettres.slice(0, MAX_LETTRES);
    return r;
  }
  // Le parent répond (Espace parent) : une lettre reçue, signée comme il le choisit, qui sera notifiée sur son bureau.
  function repondre(d, idEnvoyee, texte, signe, maintenant, id) {
    const r = normaliser(d); const e = r.lettres.find((x) => x.id === idEnvoyee && x.sens === 'envoye');
    if (!e) return r;
    if (id && r.lettres.some((x) => x.id === id)) return r;
    const y = normaliserLettre({ id: id || nouvelId('reponse', maintenant), sens: 'recu', de: signe || e.a, a: e.de, objet: /^re\s*:/i.test(e.objet) ? e.objet : ('Re : ' + (e.objet || 'ta lettre')), texte: String(texte || '').split(/\n{2,}/), signature: [signe || e.a], le: iso(maintenant), repondA: e.id });
    if (!y) return r;
    r.lettres.unshift(y); r.lettres = r.lettres.slice(0, MAX_LETTRES);
    return r;
  }
  const reponseA = (d, idEnvoyee) => normaliser(d).lettres.find((x) => x.sens === 'recu' && x.repondA === idEnvoyee) || null;
  // Les destinataires possibles : les expéditeurs des lettres reçues (le plus récent d'abord, sans doublon).
  // « parents » : les adultes à qui elle peut toujours écrire (« Papa »), choisis dans l'Espace parent, en premier.
  function correspondants(d, parents) {
    const v = []; const ajouter = (n) => { n = ligne(n, 80); if (n && !v.includes(n)) v.push(n); };
    nomsParents(parents).forEach(ajouter);
    normaliser(d).lettres.forEach((x) => { if (x.sens === 'recu') ajouter(x.de); });
    return v;
  }
  const nomsParents = (p) => (Array.isArray(p) ? p : String(p == null ? '' : p).split(',')).map((n) => ligne(n, 40)).filter(Boolean).slice(0, 4);
  const recues = (d) => normaliser(d).lettres.filter((x) => x.sens === 'recu');
  const envoyees = (d) => normaliser(d).lettres.filter((x) => x.sens === 'envoye');
  // Les réponses du parent pas encore annoncées sur le bureau.
  const aNotifier = (d) => recues(d).filter((x) => !x.notifiee);
  const nonLues = (d) => recues(d).filter((x) => !x.lu).length;

  // ---- le courrier par le téléphone (tableau parent) ----
  // Ce qu'elle publie pour le parent : seulement les lettres qu'elle a écrites, et si une réponse est déjà arrivée.
  function partage(d, maintenant) {
    const r = normaliser(d);
    return { version: 1, le: iso(maintenant), lettres: r.lettres.filter((x) => x.sens === 'envoye').map((x) => {
      const rep = r.lettres.find((y) => y.sens === 'recu' && y.repondA === x.id);
      return { id: x.id, de: x.de, a: x.a, objet: x.objet, texte: x.texte, le: x.le, reponse: rep ? { id: rep.id, de: rep.de, texte: rep.texte, le: rep.le } : null };
    }) };
  }
  // Une réponse écrite au téléphone, ajoutée à la liste que le tableau parent dépose (les 200 dernières).
  function ajouterReponse(liste, r, maintenant) {
    const l = (Array.isArray(liste) ? liste : []).filter((x) => x && x.id && x.repondA);
    const texte = bloc(r && r.texte, MAX_TEXTE); const repondA = ligne(r && r.repondA, 80); const de = ligne(r && r.signe, 80);
    if (!texte || !repondA || !de) return null;
    l.push({ id: nouvelId('tel', maintenant), repondA, de, texte, le: iso(maintenant) });
    return l.slice(-200);
  }
  // Son Flocon range dans sa boîte les réponses arrivées par le téléphone (une seule fois chacune, par leur id).
  function importer(d, liste) {
    let r = normaliser(d);
    (Array.isArray(liste) ? liste : []).forEach((x) => {
      if (!x || !x.id || !x.repondA) return;
      r = repondre(r, ligne(x.repondA, 80), x.texte, ligne(x.de, 80), x.le, ligne(x.id, 80));
    });
    return r;
  }

  return { FICHIER, MAX_TEXTE, nomsParents, partage, ajouterReponse, importer, vide, normaliser, trouver, garderSurprise, marquerLibere, marquerLu, marquerNotifiee, envoyer, repondre, reponseA, correspondants, recues, envoyees, aNotifier, nonLues };
});
