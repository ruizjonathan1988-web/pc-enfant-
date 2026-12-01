/* Flocon — la barre commune en haut de chaque outil interne (harmonisation, 30/11/2026).
   Toujours dans le même ordre, aux mêmes places : titre · Annuler · Rétablir · Imprimer · état d'enregistrement · Lis-moi · Je suis bloquée.
   Chaque outil passe seulement ce qu'il sait faire ; un bouton absent n'est pas affiché (pas de bouton grisé inutile).
   o = { titre, annuler, retablir, imprimer, etat: 'enregistre'|'modifie'|'enregistrement'|null, lisme, bloque, extra }
   lisme : true pour le bouton « Lis-moi » (lisme.js : la sélection, sinon le champ en cours, sinon les textes lisibles
   de l'outil), ou un sélecteur CSS pour dire quelle zone lire (ex. '.page-jeu').
   annuler / retablir / imprimer / bloque : le nom de l'action (data-a) que l'outil gère déjà dans ses actions. */
function barreOutil(o) {
  o = o || {};
  const b = (a, txt, cls, label) => a ? `<button class="btn ${cls || 'doux'} petit" data-a="${esc(a)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${txt}</button>` : '';
  const etats = { enregistre: '✓ Enregistré', modifie: '● Pas encore enregistré', enregistrement: 'Enregistrement…' };
  return `<div class="barre-outil">${entete(o.titre || '', `
    <div class="barre-outil-actions">
      ${b(o.annuler, '↶ Annuler', 'doux', 'Annuler')}${b(o.retablir, '↷', 'doux', 'Rétablir')}
      ${b(o.imprimer, '🖨 Imprimer', 'imprimer')}
      ${o.etat ? `<span class="barre-outil-etat ${esc(o.etat)}">${etats[o.etat] || ''}</span>` : ''}
      ${o.extra || ''}
      ${o.lisme ? `<button type="button" class="btn doux petit lisme-btn lisme-barre"${typeof o.lisme === 'string' ? ` data-lisme-zone="${esc(o.lisme)}"` : ''} aria-label="Lis-moi : lire à voix haute" title="Lis-moi (Ctrl+L)" aria-pressed="false">${window.LISME ? LISME.icone : ''} Lis-moi</button>` : ''}
      ${b(o.bloque, 'Je bloque', 'doux', 'Je bloque : des idées pour avancer')}
    </div>`)}</div>`;
}
