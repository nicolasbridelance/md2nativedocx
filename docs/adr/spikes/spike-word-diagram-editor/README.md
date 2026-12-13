# Spike : éditer un diagramme depuis le volet Word (2026-12-13)

Accord du mainteneur (2026-12-13) : un éditeur Mermaid/PlantUML dans le volet, la source gardée dans le document,
avec une option pour la retirer. Cela revient sur « Jamais d'éditeur dans le volet » (UX_SPEC §2.4 et §2.15, D11),
**à réécrire avec le code**. Rien n'est encore codé dans le produit ; mesures faites dans Word 16.0.20625 (Windows).

## Mesuré

- Un contrôle de contenu masqué (`appearance: Hidden`) posé sur le paragraphe du dessin tient, SmartArt ou formes.
  Dessin sélectionné, ou une forme à l'intérieur (sélection faite par COM) : `getSelection().parentContentControlOrNullObject`
  le rend, et `getOoxml()` donne le dessin. Curseur au début du paragraphe : pas de parent.
- `contentControl.insertOoxml(…, 'Replace')` remplace la seule figure : même nombre de paragraphes, voisins intacts.
- Une partie XML (`customXmlParts.add`) est bien écrite dans le `.docx` enregistré (`customXml/item1.xml`), avec le contrôle.
- **Ctrl+Z ne défait pas la partie XML**, mais défait en une fois le dessin et l'étiquette (`tag`) changés dans le même `sync`.
- Deux lectures du même dessin dans une session ne diffèrent que par le GUID de `w:placeholder/w:docPart` (une fois
  retirés `paraId`, `textId`, `rsid*`, `anchorId`, `editId`).

## Pas encore mesuré

Relecture après fermeture et réouverture (étiquette, partie XML, empreinte du dessin) ; vrai clic sur un dessin
(événement de sélection) ; contrôle dans une cellule de tableau ; coût de `getOoxml()` pour 30 diagrammes collés ;
vrai moteur plutôt que les `fixtures` du serveur ; Word web et Mac.

## Conception retenue pour la suite

1. **Étiquette** `md2nativedocx:<id>` sur le contrôle ; **une partie XML par diagramme** (espace de noms du projet,
   `id`, empreinte du dessin, texte de la source). Tout passe par Office.js : la règle 7 n'est pas touchée.
2. **Un id neuf à chaque mise à jour**, l'étiquette changée dans le même `sync` que le dessin. Les anciennes sources
   restent dans la mémoire du volet, pas dans le fichier : après Ctrl+Z, l'ancien id y retrouve la sienne, qui est
   réécrite. Une partie que plus aucun contrôle ne nomme est retirée du document (une source supprimée ne doit pas voyager).
3. **Collage** : le moteur (`engine.mjs`, option) ajoute `<!--md2n-source:id:n-->` **après** le dessin, `n` étant son
   nombre de paragraphes ; l'add-in en fait le `w:sdt` avant l'insertion. Pas d'enveloppe dans le moteur :
   `crossrefs.lua` (`captioned_drawing`) attend un fragment qui commence par `<w:p`. À vérifier : le commentaire survit à Pandoc.
4. **Ouverture** : source gardée et empreinte intacte, on la montre ; dessin retouché, `mergeDiagram()` (ADR 0015) reporte
   les retouches dans la source, et le volet prévient que places et tailles seront perdues ; sans source,
   `markdownFromWord(…, { merge: true }).drawings` lit un flowchart ; sinon, on dit que la source n'a pas été gardée.
   Empreinte relue au clic sur « Mettre à jour », au cas où le dessin aurait changé entre-temps.
5. **Mise à jour** : même chemin que le collage, à la largeur de la section ou de la cellule, en reprenant de l'ancien paragraphe
   alignement, retraits, espacement et `keepNext` (légende).
6. **Aperçu** : `drawDiagram` de `preview-engine.mjs`, exposé par un message du worker, dans un cadre `preview.html`
   (ajouter `frame-src 'self'` à la CSP de `pane.html`, seul changement de sécurité). Source refusée : bouton inactif.
7. **Réglage** « Garder la source » (oui par défaut), dit en clair, et « Retirer les sources » ; textes en six langues.
   Bouton du ruban et icône ensuite.

Limites connues : un `.docx` du CLI, de VS Code, du site ou d'« Ouvrir » n'a pas de source (l'y écrire demande d'étendre la
règle 7 : décision du mainteneur) ; une figure copiée dans un autre document y perd la sienne. Plus tard : rendre la source
exacte dans « Enregistrer en .md » au lieu de `[drawing: …]`.

## État du code (2026-12-13, fin de session)

**Fait et testé** (`npm run smoke` du site, `test/diagram-source.test.mjs`) : option `markSources` du moteur (le commentaire
survit à Pandoc ; toujours un seul paragraphe par dessin, donc `<!--md2n-source:n-->` suffit, `n` = rang dans `sources`) ;
messages du worker `draw-diagram` et `read-diagram` (`packages/web/src/word-diagram.mjs`) ; `diagram-source.mjs` (étiquette,
partie XML, contrôle `w:sdt`, texte voisin, mise en forme du paragraphe).

**Écrit, jamais exécuté** : `diagram-store.mjs` (parties XML, remise en accord après Ctrl+Z), `diagram-editor.mjs`.
À corriger dans ce dernier : « Relire le diagramme » relit la sélection au lieu du dessin en cours ; refuser dès l'ouverture
un paragraphe qui contient aussi du texte ; `languageOf` reçoit le flat OPC (`documentLanguage()`), pas une plage.

**Reste** : `pane.mjs` (fonction `ask`, `placeOf` sorti de `captureTarget`, ids et parties dans `insertAt`, vue, bandeau
« Un diagramme est sélectionné », `tidy` après un changement), `pane.html` (ids `diagram-*` attendus par l'éditeur,
`frame-src 'self'`), CSS, réglage `keepSources` et « Retirer les sources », textes en six langues (`t.diagram.*`,
`t.verbs.update`) ; puis Word réel, ADR 0016, UX_SPEC (§2.4, §2.15, D11, nouveau §2.16).

**Écarts avec la conception ci-dessus** : pas d'empreinte gardée dans le document ; à l'ouverture, la source est redessinée et
comparée au dessin par ce qu'il dit (`mergeDiagram`). Une partie orpheline n'est retirée que si cette session l'a vue
servir (coédition). Le core ne refuse presque aucune source, il ignore des lignes avec un avertissement : l'éditeur
montre ces avertissements et bloque un dessin vide (`empty`).

**À mesurer en plus** : `tidy` après Ctrl+Z vide-t-il la pile de Ctrl+Y ; où tombe le curseur quand un collage finit par un
diagramme (dans le contrôle ?) ; un `w:sdt` en dernière place d'une cellule.

## Refaire les mesures, sans cliquer à l'écran

1. Construire core, clipboard, site et add-in, puis `npm run dev -w packages/word-addin`.
2. Document converti par le CLI (copie jetable, `word-select.ps1 save` l'enregistre), puis `python add-pane.py base.docx essai.docx`.
3. Lancer `WINWORD.EXE /w essai.docx` avec
   `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9444 --remote-allow-origins=*`.
4. Ouvrir le volet : `InvokePattern` de UI Automation sur le bouton « Réglages » du ruban (le groupe apparaît grâce à
   `add-pane.py` ; l'ouverture automatique du volet échoue, notre manifeste n'ayant pas de `ShowTaskpane`).
5. `node pane-cdp.mjs 9444 selection.js` (Node 22 ou plus) exécute de l'Office.js dans le volet ; `word-select.ps1 inline1`,
   `shape1`, `item1`, `undo`… agissent par COM. `replace.js` attend un contrôle étiqueté `md2n:test4`.
   En COM, `.InlineShapes.Item(1)`, pas `.InlineShapes(1)` : la seconde forme a figé PowerShell.
