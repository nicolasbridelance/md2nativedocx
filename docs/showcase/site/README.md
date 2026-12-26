# Captures de l'accueil du site

Les images de l'accueil de md2nativedocx.com (`packages/web/assets/showcase/*.webp`) sont des captures du **vrai**
Word, du vrai PowerPoint et du vrai LibreOffice, prises par script et seulement recadrées : rien n'est peint
par-dessus. Depuis la maquette C (audit-site-2026-12.md §9), chaque cadrage ne garde que le contenu du document,
sans le ruban : la page dit sous chaque image l'application et ce qu'elle montre, et met à côté un extrait du
Markdown qui l'a produite (`packages/web/src/home-showcase.mjs`).

| Source | Capture | Image du site |
|---|---|---|
| `../wow-src/formes.md` (paysage) | Word, une boîte sélectionnée | `word-shapes` (titre de l'accueil, onglet « Retour en Markdown ») |
| `../wow-src/smartart.md` | Word, SmartArt sélectionné | `word-smartart` |
| `graphiques.md` | Word, graphique sélectionné | `word-chart` |
| `document.md` | Word, révisions et commentaires en marge | `word-revisions` |
| `document.md` | Word, tables des figures et des tableaux remplies par Word | `word-figure-lists` |
| `../wow-src/formes.md` | PowerPoint, la diapositive | `powerpoint-slide` |
| `odt.md` | LibreOffice Writer, le `.odt` | `libreoffice-shapes` |
| `pandoc.md` | page rendue par Word, sa première moitié | `pandoc-page` |

**Deux jeux.** Le tableau donne les sources françaises, montrées sur la page française. Les six autres langues montrent le jeu
anglais : sources dans `en/` (`shapes.md`, `smartart.md`, `charts.md`, `document.md`, `odt.md`, `pandoc.md`), images du même
nom dans `packages/web/assets/showcase/en/`.

Une source modifiée ici se reporte dans son extrait de `home-showcase.mjs`, et inversement : le Markdown montré à
côté d'une capture est toujours celui qui l'a produite.

## Refaire les captures

Windows, écran 1920 × 1080, Word, PowerPoint et LibreOffice installés, **fermés** (le script refuse sinon :
leurs documents apparaîtraient à l'écran). Pandoc dans le `PATH`, Python avec Pillow.

```bash
bash convert.sh                                              # sources -> out/*.docx|odt|pptx, avec la CLI de ce dépôt
powershell -ExecutionPolicy Bypass -File shoot.ps1           # ouvre chaque fichier et capture sa fenêtre seule -> out/raw/
powershell -ExecutionPolicy Bypass -File shoot.ps1 -only odt # une seule capture : formes, smartart, graphiques, document, pandoc, pptx, odt
python crop.py                                               # recadre -> packages/web/assets/showcase/*.webp

# le jeu anglais
bash convert.sh en
powershell -ExecutionPolicy Bypass -File shoot.ps1 -lang en
python crop.py en
```

Rien n'est cliqué ni tapé : les objets sont sélectionnés par COM et l'onglet du ruban est choisi par UI
Automation. Chaque fenêtre est capturée seule (`PrintWindow`), jamais l'écran ; les cadrages de `crop.py`
commencent sous la barre de titre, qui montre le compte Office. LibreOffice démarre sur un profil jetable
(`out/lo-profile`). Word est en français : dans le jeu anglais, il ne
reste de lui que « a supprimé: » dans la marge des révisions, ce que l'accueil dit. Ses soulignés d'orthographe et de
grammaire sont masqués.

Regarder chaque image avant de la publier : une capture est aussi une vérification. Celles du 2026-12-17 ont
trouvé quatre défauts, corrigés avant d'être montrés (listes des figures en double avec Pandoc 3.14, légende
« Series 1 » d'un graphique XY, sommaire sous le premier chapitre, texte des formes `.odt` en serif).
