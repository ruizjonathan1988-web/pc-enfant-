# Les personnages de Flocon (banque de la BD)

`index.json` liste les personnages proposés dans Ma BD, après « Mes personnages » (les siens) :

```json
[
  { "id": "renard", "nom": "Le renard", "poses": [
    { "fichier": "renard-debout.png", "nom": "Debout" },
    { "fichier": "renard-court.png", "nom": "Il court" }
  ] }
]
```

- Les images sont des PNG à fond transparent, dans ce même dossier (noms : lettres, chiffres, espaces, `.`, `(`, `)`, `-`).
- Une liste vide (`[]`) cache la section.

## Version contour

Chaque pose peut avoir un champ `contour` : la même image en traits noirs, intérieur blanc, fond transparent.
Elle sert aux coloriages (« Les personnages à colorier ») et au quadrillage (plus facile à recopier).

Les 8 personnages actuels (Lila, Tom, Mamie Rose, Boulon, Pistache, Moka, Zigo, Plume) ont été découpés
automatiquement dans les planches de Jon (une pose par fichier, fond blanc rendu transparent).
