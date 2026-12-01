'use strict';
// Histoires à choix toutes prêtes, et le modèle de « Ma première histoire » (guidée).
// Toutes ont la même forme : un début, deux choix ; chaque choix mène à une page avec deux choix ; quatre fins.
// En jouant d'abord, elle comprend le principe ; en écrivant ensuite, elle remplit la même forme, case par case.
// Module sans interface, chargé par Node (tests/histoires-pretes.test.js) et par l'interface (window.HISTOIRES_PRETES).
(function (racine, fabrique) {
  const m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.HISTOIRES_PRETES = m;
})(this, function () {
  // Les sept pages, toujours avec les mêmes identifiants : le guide sait où écrire.
  const IDS = ['debut', 'a', 'b', 'aa', 'ab', 'ba', 'bb'];
  const SUITE = { debut: ['a', 'b'], a: ['aa', 'ab'], b: ['ba', 'bb'] };

  // f = { titre, debut: { texte, choix: [x, y] }, a: {…}, b: {…}, aa: { texte, fin }, ab, ba, bb }
  function arbre(f) {
    const pages = IDS.map((id) => {
      const x = f[id] || {};
      const p = { id, titre: '', texte: x.texte || '', choix: [], fin: '' };
      if (SUITE[id]) p.choix = SUITE[id].map((v, i) => ({ texte: (x.choix || [])[i] || '', vers: v }));
      else p.fin = x.fin || 'bonne';
      return p;
    });
    // Le titre d'une page : le choix qui y mène (« Suivre la farine »), comme dans le plan du mode libre.
    pages.forEach((p) => { if (SUITE[p.id]) p.choix.forEach((c) => { const q = pages.find((y) => y.id === c.vers); q.titre = c.texte || ''; }); });
    pages[0].titre = 'Le début';
    return { titre: f.titre || '', debut: 'debut', pages };
  }

  const PRETES = [
    { id: 'lutins', emoji: '🎄', resume: 'Pimpinette et Tricotin ont disparu de l’étagère…', h: arbre({
      titre: 'Où sont passés les lutins ?',
      debut: { texte: 'Ce matin, Pimpinette et Tricotin ont disparu de l’étagère. Sur la table, il reste un petit mot : « Partis en mission. Bisous. »\nPar terre, une traînée de farine file vers la cuisine… et des paillettes montent l’escalier.', choix: ['Suivre la farine vers la cuisine', 'Suivre les paillettes dans l’escalier'] },
      a: { texte: 'Dans la cuisine, le placard du goûter est grand ouvert. Derrière les paquets de biscuits, on entend des petits rires.\nUne petite voix chuchote : « Chut ! Elle arrive ! »', choix: ['Ouvrir le placard d’un coup', 'Faire semblant de partir, puis revenir sur la pointe des pieds'] },
      aa: { fin: 'drole', texte: 'Tu ouvres le placard : PAF ! Un nuage de farine te tombe dessus.\nPimpinette et Tricotin éclatent de rire : « Tu ressembles à un bonhomme de neige ! »\nIls voulaient faire un gâteau… ils ont surtout fait des bêtises.' },
      ab: { fin: 'bonne', texte: 'Tu reviens sans un bruit. Les deux lutins décorent des biscuits en forme d’étoile, avec ton prénom écrit dessus.\n« Oups, la surprise est ratée ! » dit Tricotin.\nVous finissez les biscuits ensemble. C’est le meilleur goûter de l’hiver.' },
      b: { texte: 'Les paillettes mènent à ta chambre. Ton lit est devenu une montagne de coussins. Tout en haut flotte un drapeau : « Royaume des lutins. Interdit aux grands. »', choix: ['Dire le mot magique : « S’il vous plaît »', 'Escalader la montagne de coussins'] },
      ba: { fin: 'bonne', texte: '« Le mot magique ! » crie Pimpinette. Le pont-levis (une règle posée sur deux livres) s’abaisse.\nTu es nommée Gardienne du Royaume, avec une couronne en papier d’aluminium.\nLes lutins promettent de ranger… demain.' },
      bb: { fin: 'mauvaise', texte: 'Tu grimpes, tu grimpes… et toute la montagne s’écroule ! Les coussins volent, les lutins aussi.\nQuand tout retombe, le royaume est en miettes et les lutins boudent sous le lit.\nIl va falloir tout reconstruire.' }
    }) },
    { id: 'chat', emoji: '🐈', resume: 'Ce matin, ton chat se met à parler…', h: arbre({
      titre: 'Le chat qui parlait',
      debut: { texte: 'Ce matin, ton chat Moustache te regarde droit dans les yeux et dit : « Vite, on n’a pas beaucoup de temps ! »\nPuis il file vers la porte du jardin.', choix: ['Le suivre dans le jardin', 'Lui demander d’abord ce qui se passe'] },
      a: { texte: 'Au fond du jardin, Moustache s’arrête devant le vieux pommier. Dans le tronc, il y a une porte toute ronde, pas plus grande qu’un livre.\n« C’est la porte du pays des chats. Elle se ferme à midi ! »', choix: ['Frapper à la petite porte', 'Croquer une pomme pour devenir toute petite'] },
      aa: { fin: 'bonne', texte: 'La porte s’ouvre. Une chatte avec une couronne te salue : « Merci d’avoir ramené Moustache, il était en retard pour la fête des chats ! »\nElle te donne une clochette dorée : tu pourras revenir quand tu veux.' },
      ab: { fin: 'drole', texte: 'Tu croques la pomme… et tu ne rapetisses pas du tout. Par contre, il te pousse des moustaches !\nMoustache rit tellement qu’il en oublie la fête.\nTes moustaches disparaissent le soir. Enfin… presque.' },
      b: { texte: 'Moustache soupire : « La souris d’à côté a pris le dernier croissant de la boulangerie. Il faut le récupérer avant le goûter ! »\nIl te montre le muret du voisin.', choix: ['Grimper sur le muret avec lui', 'Aller voir la souris avec des biscuits'] },
      ba: { fin: 'mauvaise', texte: 'Vous grimpez sur le muret… mais le chien du voisin se réveille. WOUF !\nMoustache file comme une flèche, et toi tu redescends à toute vitesse.\nPas de croissant aujourd’hui, et Moustache ne parle plus : il boude.' },
      bb: { fin: 'bonne', texte: 'Tu frappes chez la souris avec des biscuits. Elle est toute gênée : « Je voulais juste goûter un croissant une fois dans ma vie… »\nVous partagez tout, à trois.\nMoustache dit que c’est la plus belle mission de sa vie de chat.' }
    }) },
    { id: 'fusee', emoji: '🚀', resume: 'Une petite fusée atterrit dans le jardin…', h: arbre({
      titre: 'La fusée dans le jardin',
      debut: { texte: 'Une petite fusée argentée atterrit sur la pelouse. La porte s’ouvre lentement… Un extraterrestre vert, pas plus grand qu’un nain de jardin, te tend la main.\n« Bonjour. Ma fusée n’a plus d’essence. Tu peux m’aider ? »', choix: ['L’inviter à la maison', 'Regarder dans la fusée'] },
      a: { texte: 'L’extraterrestre s’appelle Zib. Dans la cuisine, il renifle tout.\n« Ma fusée marche au jus de quelque chose… mais je ne me souviens plus quoi ! »', choix: ['Lui donner du jus d’orange', 'Lui donner de la limonade qui pique'] },
      aa: { fin: 'drole', texte: 'Zib boit le jus d’orange… et devient tout orange !\n« Oups, ça ne marche pas pour la fusée, dit-il, mais j’adore cette couleur. »\nIl repart à pied, tout content, en promettant de revenir.' },
      ab: { fin: 'bonne', texte: 'Zib verse la limonade dans la fusée. Les bulles font PSSSHHH… et les moteurs s’allument !\nAvant de partir, il te donne une petite étoile qui brille la nuit.\nChaque soir, elle clignote : c’est Zib qui te dit bonne nuit.' },
      b: { texte: 'Dans la fusée, il y a des boutons partout : un rouge, un bleu, et un tout petit bouton avec un cœur.\nZib crie : « Attention, ne touche à rien ! »', choix: ['Appuyer quand même sur le bouton rouge', 'Demander à quoi sert le bouton cœur'] },
      ba: { fin: 'mauvaise', texte: 'Tu appuies sur le bouton rouge. La fusée décolle… avec toi dedans !\nVous faites trois fois le tour du jardin et vous atterrissez dans le bac à sable.\nZib est fâché, et il y a du sable partout. Il va falloir tout balayer.' },
      bb: { fin: 'bonne', texte: '« Le bouton cœur ? Il appelle mes amis », dit Zib. Il appuie.\nDix petites fusées arrivent, chargées d’essence. Toute la bande reste pour le goûter.\nTu as maintenant des amis sur une autre planète.' }
    }) }
  ];

  // Les étapes du guide, dans l'ordre où l'histoire se lit : on finit le premier chemin avant le second.
  // q : la question ; {A} et {B} sont remplacés par les choix qu'elle a écrits.
  const ETAPES = [
    { page: 'debut', quoi: 'texte', q: 'Comment commence ton histoire ?', aide: 'Présente ton héroïne ou ton héros, où il est, et ce qui arrive de bizarre.' },
    { page: 'debut', quoi: 'choix', q: 'Que peut faire ton héroïne ? Invente deux choix.', aide: 'Deux idées vraiment différentes : le lecteur choisira.' },
    { page: 'a', quoi: 'texte', q: 'Si on choisit « {debut.0} », que se passe-t-il ?' },
    { page: 'a', quoi: 'choix', q: 'Et maintenant, deux nouveaux choix ?' },
    { page: 'aa', quoi: 'fin', q: 'Fin n°1 : si on choisit « {a.0} »…' },
    { page: 'ab', quoi: 'fin', q: 'Fin n°2 : si on choisit « {a.1} »…' },
    { page: 'b', quoi: 'texte', q: 'Retour au début ! Si on choisit plutôt « {debut.1} », que se passe-t-il ?' },
    { page: 'b', quoi: 'choix', q: 'Deux nouveaux choix ?' },
    { page: 'ba', quoi: 'fin', q: 'Fin n°3 : si on choisit « {b.0} »…' },
    { page: 'bb', quoi: 'fin', q: 'Fin n°4 : si on choisit « {b.1} »…' }
  ];
  function question(h, e) {
    return e.q.replace(/\{(\w+)\.(\d)\}/g, (_, id, i) => { const p = (h.pages || []).find((x) => x.id === id); const t = p && p.choix[Number(i)] && p.choix[Number(i)].texte; return t || '…'; });
  }
  // Une étape est faite quand ce qu'elle demande est écrit.
  function faite(h, e) {
    const p = (h.pages || []).find((x) => x.id === e.page); if (!p) return false;
    if (e.quoi === 'choix') return p.choix.length === 2 && p.choix.every((c) => String(c.texte || '').trim());
    return !!String(p.texte || '').trim();
  }
  // Une histoire guidée toute neuve (ou une copie d'une histoire prête, à changer).
  function nouvelle(titre, depuis) {
    const h = depuis ? JSON.parse(JSON.stringify(depuis)) : arbre({});
    h.titre = titre || h.titre || '';
    h.guide = { etape: 0 };
    return h;
  }
  // Les titres des pages suivent les choix (après chaque modification dans le guide).
  function majTitres(h) {
    (h.pages || []).forEach((p) => { if (SUITE[p.id]) p.choix.forEach((c) => { const q = h.pages.find((y) => y.id === c.vers); if (q) q.titre = String(c.texte || '').trim(); }); });
    return h;
  }
  const trouver = (id) => PRETES.find((x) => x.id === id) || null;

  return { IDS, SUITE, PRETES, ETAPES, arbre, question, faite, nouvelle, majTitres, trouver };
});
