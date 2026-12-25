# Vidéos du site et image d'un document entier

| Fichier | Contenu |
|---|---|
| `../site-offline-en.mp4` | 22 s : le site chargé, le réseau coupé, du Markdown collé, le `.docx` obtenu, ce même fichier dans Word |
| `../round-trip-en.mp4` | 18 s : un texte changé dans Word avec le suivi des modifications, puis le document redevenu Markdown sur le site |
| `../whole-document.png` | Le Markdown et la page que Word affiche, côte à côte |

Vidéos en 1920×1080, sans son, avec leur image fixe (`.jpg`).

**Ce qui est vrai à l'image.** C'est le site public et Word pour Windows. Tout le trafic du navigateur passe par un relais du
script, réellement fermé avant que le texte soit collé : une requête faite ensuite échoue, et le script l'affiche. Le document
montré dans Word est celui que le site vient de produire, et c'est lui qui est modifié puis rouvert. Les gestes sont faits par
un script, aucun curseur n'est ajouté. Les images sont seulement recadrées, assemblées et minutées. Hors cadre : le ruban, la
barre de titre et la carte du commentaire de Word (en français sur le PC de tournage).

## Refaire

Windows, Word fermé, Edge ou Chrome, Node, ffmpeg, Python avec Pillow. Un tournage à la fois, dans cet ordre, depuis ce dossier :

```bash
node --experimental-websocket shoot-site.mjs to-word                                      # raw/site.docx
powershell -ExecutionPolicy Bypass -File shoot-word.ps1 -What page -Name site
powershell -ExecutionPolicy Bypass -File shoot-word.ps1 -What review -Name site           # raw/reviewed.docx
node --experimental-websocket shoot-site.mjs to-markdown
python build-tour.py site
python build-tour.py round-trip
python build-tour.py document
```
