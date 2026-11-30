'use strict';
// « Montrer à Papa » : l'enfant choisit une création à montrer ; le parent la voit dans l'Espace parent et y répond ;
// sa réponse revient sur le bureau comme une petite note signée, que l'enfant range quand elle veut.
// Reconnaissance qui informe, pas qui contrôle : aucun compteur, aucune note, aucun « j'aime », aucune série.
// Rien n'est montré tout seul, l'enfant peut retirer ce qu'elle a montré, et tout reste sur le PC
// (Documents\Mes carnets\montrer.json, comme les autres carnets).
// Module sans interface, chargé par Node (tests/montrer.test.js) et par l'interface (window.MONTRER).
(function (racine, fabrique) {
  const m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.MONTRER = m;
})(this, function () {
  const FICHIER = 'montrer.json';
  const MAX_MONTREES = 40;      // les plus anciennes partent au-delà (le fichier reste petit)
  const MAX_NOTES_BUREAU = 3;   // le bureau reste lisible
  const MAX_TEXTE = 400;
  const MAX_SIGNE = 30;

  const texte = (t, max) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, max);
  // Une adresse d'image ou de vidéo : seulement un fichier du PC (file:) ou une image intégrée (data:image).
  const adresse = (u) => { const s = String(u || ''); return /^file:\/\//i.test(s) || /^data:image\//i.test(s) ? s : ''; };

  function vide() { return { version: 1, signature: '', montrees: [] }; }

  // Ce qui est lu sur le disque passe par ici : un fichier abîmé ou retouché ne casse rien.
  function normaliser(d) {
    const r = vide();
    if (!d || typeof d !== 'object') return r;
    r.signature = texte(d.signature, MAX_SIGNE);
    const vues = new Set();
    (Array.isArray(d.montrees) ? d.montrees : []).forEach((x) => {
      if (!x || typeof x !== 'object' || !x.cle || vues.has(String(x.cle))) return;
      vues.add(String(x.cle));
      const y = { cle: String(x.cle), titre: texte(x.titre, 80) || 'Ma création', genre: texte(x.genre, 40), img: adresse(x.img), video: adresse(x.video), ic: texte(x.ic, 20), le: String(x.le || '') };
      if (x.reponse && typeof x.reponse === 'object' && texte(x.reponse.texte, MAX_TEXTE)) {
        y.reponse = { texte: texte(x.reponse.texte, MAX_TEXTE), signe: texte(x.reponse.signe, MAX_SIGNE), le: String(x.reponse.le || ''), rangee: !!x.reponse.rangee };
      }
      r.montrees.push(y);
    });
    return r;
  }

  // La clé d'une création : son origine et sa référence, comme pour la corbeille (« creations:C:\…\chat.png »).
  const cle = (origine, ref) => String(origine || '') + ':' + String(ref || '');
  const trouver = (d, k) => normaliser(d).montrees.find((x) => x.cle === k) || null;
  const estMontree = (d, k) => !!trouver(d, k);

  // Montrer : une seule fois par création (montrer deux fois ne change rien). Renvoie un nouvel objet.
  function montrer(d, item, maintenant) {
    const r = normaliser(d);
    if (!item || !item.cle || r.montrees.some((x) => x.cle === item.cle)) return r;
    const y = normaliser({ montrees: [Object.assign({}, item, { le: new Date(maintenant || Date.now()).toISOString(), reponse: null })] }).montrees[0];
    r.montrees.unshift(y);
    r.montrees = r.montrees.slice(0, MAX_MONTREES);
    return r;
  }

  // Retirer : elle ne veut plus la montrer. La création elle-même ne bouge pas ; la réponse éventuelle part avec.
  function retirer(d, k) {
    const r = normaliser(d);
    r.montrees = r.montrees.filter((x) => x.cle !== k);
    return r;
  }

  // La réponse du parent (une seule par création ; une nouvelle remplace l'ancienne et revient sur le bureau).
  // Un texte vide efface la réponse.
  function repondre(d, k, mots, signe, maintenant) {
    const r = normaliser(d);
    const x = r.montrees.find((y) => y.cle === k);
    if (!x) return r;
    const t = texte(mots, MAX_TEXTE);
    if (!t) delete x.reponse;
    else x.reponse = { texte: t, signe: texte(signe, MAX_SIGNE), le: new Date(maintenant || Date.now()).toISOString(), rangee: false };
    return r;
  }

  // Ranger la note : elle quitte le bureau, mais la réponse reste attachée à la création.
  function ranger(d, k) {
    const r = normaliser(d);
    const x = r.montrees.find((y) => y.cle === k);
    if (x && x.reponse) x.reponse.rangee = true;
    return r;
  }

  function signer(d, signe) { const r = normaliser(d); r.signature = texte(signe, MAX_SIGNE); return r; }

  // Les notes à poser sur le bureau : les réponses pas encore rangées, la plus récente d'abord.
  function notesBureau(d) {
    return normaliser(d).montrees.filter((x) => x.reponse && !x.reponse.rangee)
      .sort((a, b) => String(b.reponse.le).localeCompare(String(a.reponse.le))).slice(0, MAX_NOTES_BUREAU);
  }

  // Pour l'Espace parent : celles qui attendent une réponse d'abord, puis les autres, les plus récentes en haut.
  function pourParent(d) {
    return normaliser(d).montrees.slice().sort((a, b) => (a.reponse ? 1 : 0) - (b.reponse ? 1 : 0) || String(b.le).localeCompare(String(a.le)));
  }

  // Le mot pour le parent : celui de la configuration s'il y en a un, sinon la signature choisie dans l'Espace parent,
  // sinon « un adulte ».
  function motParent(config, d) {
    const c = texte(config && (config.motParent || config.nomParent), MAX_SIGNE);
    if (c) return c;
    return normaliser(d).signature || 'un adulte';
  }
  const libelle = (mot) => 'Montrer à ' + (mot || 'un adulte');

  return { FICHIER, MAX_MONTREES, MAX_NOTES_BUREAU, MAX_TEXTE, vide, normaliser, cle, trouver, estMontree, montrer, retirer, repondre, ranger, signer, notesBureau, pourParent, motParent, libelle };
});
