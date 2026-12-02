# Spike « Copy as Word » : ce que Word accepte au collage — 2026-12-02

Question : peut-on copier un diagramme depuis le site (navigateur) ou depuis VS Code et le **coller dans
Word en objets natifs** (formes modifiables, SmartArt, graphiques), et non en image ?

Banc d'essai : Windows 11, Word 365 desktop (FR), Chrome. Un `.docx` produit par le CLI 0.10.0 avec un
flowchart (canevas de 8 formes), une `timeline` (SmartArt) et un `pie` (graphique Word). Chaque format
est déposé **seul** dans le presse-papiers (PowerShell, `System.Windows.Forms.Clipboard`, ou une page de
test servie sur `127.0.0.1`), collé dans un document Word vide par `Selection.Paste()` (équivalent
Ctrl+V), enregistré, puis compté dans `word/document.xml`. Scripts et fichiers dans le scratchpad de la
session, non versionnés.

## Résultats

| # | Contenu du presse-papiers | Canevas | Formes | SmartArt | Graphique |
|---|---|---|---|---|---|
| A | Copie Word → Word (tous formats de Word) | 1 | 8 | 1 | 1 |
| A2 | *Insertion > Objet > Texte d'un fichier* (`Range.InsertFile`) | non mesuré (le script s'est bloqué avant) | | | |
| B1 | RTF de Word seul | 1 | 8 | 1 | image |
| B2 | HTML de Word seul (avec ses fichiers `msohtmlclip1` temporaires) | 1 | 8 | 1 | 1 |
| H3 | HTML de Word **sans** ses fichiers temporaires (VML seul) | 1 | 8 | image cassée | image cassée |
| H4 | HTML avec `<svg>` en ligne | — | — | — | — (le SVG disparaît) |
| H5 | HTML avec `<img src="data:image/png">` | — | — | — | image |
| H7 | **VML écrit à la main** (rect, losange, lignes fléchées) | 0 | 5 | — | — |
| CA | **Chrome, `navigator.clipboard.write` `text/html`** (contenu de H3) | 1 | 8 | image cassée | image cassée |
| CC | Chrome, événement `copy` + `setData('text/rtf')` | rangé dans « Chromium Web Custom MIME Data Format », illisible par Word | | | |
| CD | Chrome, `navigator.clipboard.write` `text/rtf` | refusé : *Type text/rtf not supported on write* | | | |

Ce que ça montre :

1. **Word → Word conserve tout.** Ouvrir le `.docx`, Ctrl+A, Ctrl+C et coller dans un autre document
   garde formes, SmartArt et graphiques.
2. **Le HTML de Word n'est pas autonome.** Il renvoie à `clip_editdata.mso` et `clip_oledata.mso` dans
   `%TEMP%\msohtmlclip1\`, qui portent les données natives (SmartArt, graphique). Une page web ne peut
   pas produire ça.
3. **Mais le VML porté par le HTML suffit pour les formes.** Word transforme le VML d'un HTML collé
   (commentaires conditionnels `<!--[if gte vml 1]>`) en vraies formes DrawingML. C'est vrai même pour un
   VML minimal écrit à la main (H7). Et **Chrome écrit ce HTML tel quel** avec l'API moderne (CA) : la
   voie navigateur existe pour les formes.
4. **Le RTF est inaccessible depuis le navigateur** (CC, CD). Depuis une application de bureau, il porte
   même le SmartArt, via la propriété `metroBlob` de chaque `\shp`. Celle-ci contient un zip avec le
   DrawingML d'origine (`wp:e2oholder` + `a:graphic`) et des sommes de contrôle (`a:downRevStg`), un format
   interne de Word non documenté : à ne pas prendre comme base d'un produit.
5. **Le SmartArt et les graphiques ne passent pas par le HTML.** Au mieux une image (H5).

## Limites du spike

- Collage dans Word desktop Windows uniquement : ni Word pour Mac, ni Word en ligne, ni Firefox/Safari.
- H7 donne des formes flottantes sans canevas : les flèches ne suivent pas les boîtes. Le HTML de Word
  (H3) garde le canevas grâce aux règles de connecteurs VML (`o:r`, `o:proxy`) : à reproduire et vérifier.
- La copie par automatisation de Word (COM) s'est bloquée une fois au collage d'un graphique (objet OLE)
  dans le script : à garder en tête pour une approche « Word fait la copie ».

## Pistes qui en découlent (rien d'engagé)

- **Site et VS Code, même code** : un émetteur « HTML presse-papiers » (VML pour les flowcharts et les
  diagrammes à formes, PNG pour SmartArt et graphiques), écrit par `navigator.clipboard.write` dans la
  page et dans un webview VS Code. C'est un troisième traducteur à côté de DrawingML et ODF : décision
  du mainteneur (règle 1, `04-roadmap` §5.7).
- **VS Code sous Windows, fidélité complète** : produire le `.docx` puis laisser Word lui-même copier
  (COM, Word caché). Tout passe, mais Windows et Word requis, et c'est lent et fragile.
- **Complément Word** (`insertOoxml`, branche `word-addin-scaffold`) : la seule voie qui insère
  directement l'OOXML du projet, SmartArt et graphiques compris.
