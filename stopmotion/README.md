# Stop Motion (F3DF)

Deux applis, indépendantes de Flocon :

- **Prise de vue** (`web/camera.html` → APK Android) : viseur en direct, pelure d'oignon, grille, retardateur, blocage de l'exposition, zoom. Les photos restent dans l'appli jusqu'à « Nouveau film ». Export : ZIP enregistré dans *Documents/StopMotion* ou envoyé (Gmail, Drive, Quick Share…).
- **Montage** (`web/montage.html` → appli Windows) : import du ZIP ou de photos, frise avec glisser-déposer, durée ×1 à ×4, dupliquer, inverser, annuler, cartons titre et fin, filtres, fond vert, musiques générées ou MP3, voix off, export vidéo (MP4 ou WebM), export des images, projet enregistrable.

Le moteur du montage (durées, cartons, filtres, fond vert, musiques, export) vient du studio de Flocon (`app/ui/film.js`).

Chaque envoi sur `main` qui touche `stopmotion/` fabrique l'APK et les .exe (Electron 22 32 bits : Windows 7 à 11) et les publie dans la préversion **stopmotion** :
https://github.com/ruizjonathan1988-web/pc-enfant-/releases/tag/stopmotion

`android/debug.keystore` signe l'APK toujours avec la même clé, pour que les mises à jour s'installent par-dessus sans perdre les photos.
