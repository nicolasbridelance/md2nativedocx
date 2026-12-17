# Captures de l'accueil du site

Les images de « Ce que vous obtenez » sur md2nativedocx.com (`packages/web/assets/showcase/*.webp`) sont des
captures du **vrai** Word, du vrai PowerPoint et du vrai LibreOffice, prises par script et seulement recadrées :
rien n'est peint par-dessus.

| Source | Capture | Image du site |
|---|---|---|
| `../wow-src/formes.md` (paysage) | Word, une boîte sélectionnée, onglet Format de forme | `word-shapes` |
| `../wow-src/smartart.md` | Word, SmartArt sélectionné, onglet Conception de SmartArt | `word-smartart` |
| `graphiques.md` | Word, graphique sélectionné, onglet Création de graphique | `word-chart` |
| `document.md` | Word, révisions et commentaires en marge, onglet Révision | `word-revisions` |
| `document.md` | Word, tables des figures et des tableaux remplies par Word, onglet Références | `word-figure-lists` |
| `../wow-src/formes.md` | PowerPoint, la diapositive | `powerpoint-slide` |
| `odt.md` | LibreOffice Writer, le `.odt` | `libreoffice-shapes` |
| `pandoc.md` | page rendue par Word, morceaux : équation, tableau, citations, note | `pandoc-*` |

## Refaire les captures

Windows, écran 1920 × 1080, Word, PowerPoint et LibreOffice installés, **fermés** (le script refuse sinon :
leurs documents apparaîtraient à l'écran). Pandoc dans le `PATH`, Python avec Pillow.

```bash
bash convert.sh                                              # sources -> out/*.docx|odt|pptx, avec la CLI de ce dépôt
powershell -ExecutionPolicy Bypass -File shoot.ps1           # ouvre chaque fichier et capture sa fenêtre seule -> out/raw/
powershell -ExecutionPolicy Bypass -File shoot.ps1 -only odt # une seule capture : formes, smartart, graphiques, document, pandoc, pptx, odt
python crop.py                                               # recadre -> packages/web/assets/showcase/*.webp
```

Rien n'est cliqué ni tapé : les objets sont sélectionnés par COM et l'onglet du ruban est choisi par UI
Automation. Chaque fenêtre est capturée seule (`PrintWindow`), jamais l'écran ; les cadrages de `crop.py`
commencent sous la barre de titre, qui montre le compte Office. LibreOffice démarre sur un profil jetable
(`out/lo-profile`). Word et PowerPoint sont en français : les captures aussi, dans toutes les langues du site.

Regarder chaque image avant de la publier : une capture est aussi une vérification. Celles du 2026-12-17 ont
trouvé quatre défauts, corrigés avant d'être montrés (listes des figures en double avec Pandoc 3.14, légende
« Series 1 » d'un graphique XY, sommaire sous le premier chapitre, texte des formes `.odt` en serif).
