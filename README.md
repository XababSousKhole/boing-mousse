# Boing-Mousse

Un petit jeu de rebonds et de fusions pour téléphone, jouable hors ligne, sans pub ni achats.

**Jouer : https://xababsouskhole.github.io/boing-mousse/**

Sur iPhone : ouvrir le lien dans Safari, puis Partager → Sur l'écran d'accueil → Ajouter.

## Règles

- Chaque rebond d'une bestiole sur un champignon rapporte des spores. Rien n'arrive au hasard : tout s'achète.
- **+ Bestiole**, **+ Champi** (10 maximum), **Fusion** (deux identiques en donnent une plus rentable, rangs infinis) et **Engrais** (+30 % sur tout).
- Fais glisser un champignon pour le placer, touche-le pour le tourner (sol, mur gauche, plafond, mur droit). On le traverse par derrière.
- **Mini-case** (dès 4 champignons) : enferme les bestioles, attrape le bord et secoue. Plus tu secoues, plus chaque touche rapporte, jusqu'à ×10.
- Quand le total gagné depuis le début du niveau atteint l'objectif, la partie recommence avec un objectif plus élevé.
- Les perles achètent des bonus définitifs.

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
