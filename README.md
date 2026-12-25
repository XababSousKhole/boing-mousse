# Boing-Mousse

Un petit jeu de rebonds et de fusions pour téléphone, jouable hors ligne, sans pub ni achats.

**Jouer : https://xababsouskhole.github.io/boing-mousse/**

Sur iPhone : ouvrir le lien dans Safari, puis Partager → Sur l'écran d'accueil → Ajouter.

## Règles

- La fleur éternue des bestioles. Chaque rebond sur un champignon rapporte des spores.
- Sans toucher le sol, chaque rebond rapporte plus.
- Attrape une bestiole et pose-la sur sa jumelle pour les fusionner (12 rangs).
- Fais glisser les champignons pour les placer.
- Touche la luciole quand elle passe : bonus.
- Remplis la barre pour voyager vers le marais suivant et gagner des perles (bonus définitifs).

## Code

HTML, CSS et JavaScript, sans dépendance ni compilation. Dessins et sons sont générés par le code.

| Fichier | Rôle |
|---|---|
| `js/data.js` | Bestioles, marais, améliorations : **c'est ici qu'on règle le jeu** |
| `js/game.js` | Physique, économie, sauvegarde |
| `js/art.js` | Dessins |
| `js/audio.js` | Sons et musique |
| `js/main.js` | Affichage, toucher, menus |
| `sw.js` | Mode hors ligne : changer `VERSION` à chaque mise à jour |

`node tools/sim.mjs` joue une partie automatique pour vérifier l'équilibrage.
