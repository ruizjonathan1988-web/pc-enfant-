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
