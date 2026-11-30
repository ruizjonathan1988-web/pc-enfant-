'use strict';
// Transparence : quand un adulte ouvre l'Espace parent (où il voit ce qu'elle lui a montré), l'enfant le sait.
// Une petite phrase neutre sur son bureau, à la séance suivante : « Papa a regardé tes créations hier. »
// - une fois par jour au plus, même si l'adulte est passé plusieurs fois ;
// - aucun détail de ce qui a été regardé ;
// - données locales seulement (son profil, sur ce PC).
// Module sans interface, chargé par Node (tests/regard.test.js) et par l'interface (window.REGARD).
(function (racine, fabrique) {
  const m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.REGARD = m;
})(this, function () {
  const PLUS_VIEUX_JOURS = 14; // un passage plus ancien n'est plus annoncé : la phrase ne voudrait plus rien dire

  const jourLocal = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const date = (x) => { const d = new Date(x || NaN); return isNaN(d) ? null : d; };
  // Nombre de jours (calendrier local) entre deux dates : 0 = le même jour, 1 = la veille…
  function ecartJours(avant, apres) {
    const a = new Date(avant.getFullYear(), avant.getMonth(), avant.getDate());
    const b = new Date(apres.getFullYear(), apres.getMonth(), apres.getDate());
    return Math.round((b - a) / 86400000);
  }

  // Ce qui est lu sur le disque passe par ici : un profil abîmé ou retouché ne casse rien.
  function normaliser(r) {
    const x = r && typeof r === 'object' ? r : {};
    const le = date(x.le); const dit = date(x.ditPour);
    return { le: le ? le.toISOString() : null, creations: !!x.creations, ditPour: dit ? dit.toISOString() : null, ditLe: /^\d{4}-\d{2}-\d{2}$/.test(String(x.ditLe || '')) ? x.ditLe : null };
  }

  // L'adulte vient d'ouvrir l'Espace parent. « creations » : il y avait des créations montrées à regarder.
  function noter(r, maintenant, creations) {
    const x = normaliser(r);
    x.le = new Date(maintenant || Date.now()).toISOString();
    x.creations = !!creations;
    return x;
  }

  // La phrase à montrer maintenant, ou null : un passage pas encore annoncé, pas déjà une phrase aujourd'hui,
  // pas trop ancien. « qui » : la signature de « Montrer à… » (Papa, Maman…), sinon « Un adulte ».
  function phrase(r, maintenant, qui) {
    const x = normaliser(r); const m = new Date(maintenant || Date.now());
    const le = date(x.le); if (!le) return null;
    if (x.ditPour && date(x.ditPour) >= le) return null;   // déjà annoncé
    if (x.ditLe === jourLocal(m)) return null;               // une fois par jour au plus
    const n = ecartJours(le, m);
    if (n < 0 || n > PLUS_VIEUX_JOURS) return null;
    const quand = n === 0 ? 'aujourd’hui' : n === 1 ? 'hier' : n === 2 ? 'avant-hier' : 'il y a ' + n + ' jours';
    const nom = String(qui || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    const sujet = nom && nom.toLowerCase() !== 'un adulte' ? nom.charAt(0).toUpperCase() + nom.slice(1) : 'Un adulte';
    return x.creations ? `${sujet} a regardé tes créations ${quand}.` : `${sujet} a ouvert l’Espace parent ${quand}.`;
  }

  // La phrase a été montrée : elle ne revient pas, et plus aucune autre aujourd'hui.
  function marquerDit(r, maintenant) {
    const x = normaliser(r); const m = new Date(maintenant || Date.now());
    x.ditPour = x.le; x.ditLe = jourLocal(m);
    return x;
  }

  return { PLUS_VIEUX_JOURS, normaliser, noter, phrase, marquerDit };
});
