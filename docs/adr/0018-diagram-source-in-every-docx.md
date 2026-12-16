# ADR 0018 — Garder le texte des diagrammes dans tous les `.docx`, pas seulement ceux de l'add-in

- **Statut :** **Accepté** (accord du mainteneur, 2026-12-15 : « d'accord en tout point »). La règle 7 d'`AGENTS.md` porte la
  ligne nouvelle. **Écriture codée** (branche `feat/diagram-source-parts`, 2026-12-15) pour le CLI, `convert()`, le site et
  « Ouvrir un fichier .md » de l'add-in ; restent le réglage VS Code et Obsidian, la lecture (point 6) et la doc : voir
  « État » en fin de fichier.
- **Lié :** `AGENTS.md` règles 2, 3, 5 et 7 ; ADR 0012 (extraire avant d'abstraire), ADR 0014 (lecture de Word), ADR 0015 (fusion),
  ADR 0016 (éditeur dans le volet, où la question a été laissée ouverte) ; `VISION.md` (principes 1 et 2) ; `TODO.md` §0bis.

## Contexte

Depuis l'ADR 0016, le texte Mermaid ou PlantUML d'un diagramme est gardé dans le document : un contrôle de contenu invisible
porte une étiquette `md2nativedocx:<id>`, qui nomme une partie XML personnalisée (`customXml/`, espace de noms
`https://md2nativedocx.com/ns/diagram-source`) contenant le texte. Mais **un seul chemin l'écrit** : l'add-in Word, à travers
Office.js (`packages/word-addin/src/diagram-source.mjs`). Aucune opération n'est faite sur un paquet, donc la règle 7 n'a pas
bougé.

Conséquence : un `.docx` écrit par le CLI, par VS Code, par le site, par le plugin Obsidian (même moteur que le site) ou par
« Ouvrir un fichier .md » **ne porte pas** le texte de ses diagrammes. Pour ces documents :

- l'éditeur du volet Word n'a pas le texte exact du diagramme à rouvrir ;
- la fusion de l'ADR 0015 ne retrouve les nœuds que pour les flowcharts, et se rabat sur la comparaison du texte des formes,
  avec avertissement, pour les autres types ;
- « Enregistrer en .md » écrit `[drawing: …]` au lieu du texte.

Cela va contre le principe 2 de `VISION.md` (aucun éditeur obligatoire) : le seul chemin qui garde la source est un add-in.

## Décision

1. **Tous les producteurs de `.docx` du projet écrivent la même partie**, sous la forme exacte de l'ADR 0016 : une partie
   `customXml/` par diagramme (élément, propriétés, relations), son entrée dans `[Content_Types].xml` et dans
   `word/_rels/document.xml.rels`, et l'étiquette du contrôle de contenu dans `word/document.xml`. Aucun autre changement.
2. **La règle 7 gagne une ligne** dans sa liste : « ajouter des parties sous `customXml/` portant le texte des diagrammes
   (ADR 0018), avec les entrées de `.rels` et de `[Content_Types].xml` ». Elle reste une liste fermée ; la partie vit sous un
   chemin de plus, pas sous un nouveau type d'opération. Aucune relation `External`, jamais (règle 3) : l'espace de noms est un
   identifiant, rien n'y est jamais chargé.
3. **Un seul code, au bon endroit.** Écrire et lire la partie sort de `packages/word-addin` vers le point d'entrée de
   bibliothèque de `packages/cli` (là où vit `convert()`, ADR 0012), et l'add-in le réimporte. Pas de deuxième implémentation :
   ADR 0012 demande d'abstraire seulement quand deux usages réels existent, et il y en aurait deux. Le moteur du site et d'Obsidian
   (`pandoc.wasm` + `core`) ne passe pas par le CLI : il écrit la partie par l'étape de `packages/web` qui retouche déjà
   `word/document.xml`, avec la même fonction partagée. **À vérifier au code avant d'estimer** : la place exacte du module commun.
4. **Activé par défaut, avec une sortie nette.** Le texte gardé peut en dire plus que le dessin (un commentaire `%%` Mermaid, par
   exemple : ADR 0016, « Sécurité »). Donc : option `--no-diagram-source` (CLI), réglage `md2nativedocx.diagramSource.enabled` (VS Code, nommé comme les autres booléens de l'extension ;
   Obsidian, site), et l'outil « Retirer les textes de ce document » de l'add-in reste. Le défaut « activé » est celui de l'ADR 0016.
5. **Lecture inchangée et durcie comme avant** : partie lue seulement sous la forme que le projet écrit, `<!` refusé (règle 5),
   200 000 caractères au plus, id de 16 chiffres hexadécimaux. Un document qui porte une partie mal formée la perd, avec un avertissement.
6. **Ce que la lecture y gagne.** Word → Markdown et la fusion lisent d'abord la partie quand elle existe et que son diagramme n'a pas
   été retouché dans Word (comparaison au texte des formes, comme pour les diagrammes de l'add-in), au lieu de `[drawing: …]`.

## Options écartées

- **Statu quo (l'add-in seul).** Coût nul, mais la devise « aucun éditeur préféré » devient fausse : la source n'est gardée que si on
  est passé par Word.
- **Fichier compagnon à côté du `.docx`.** Évite la règle 7, mais se perd à la première copie ou à la première pièce jointe, et
  contredit « un document, un fichier ».
- **Commentaire dans le Markdown seulement.** Ne sert pas à un `.docx` reçu seul, et pollue le texte que les agents doivent lire
  (`VISION.md`).

## Sécurité

- Ligne du tableau d'`AGENTS.md` concernée : *Hostile or oversized Word content read back* (la partie est une entrée non fiable
  à la lecture), et le tableau d'injection XML (le texte du diagramme est échappé avant d'entrer dans la partie, règle 2).
- Aucune relation `External`, aucune macro, aucun lien : la partie n'est que du texte dans un élément.
- Test par règle : échappement de `& < > " '` et des caractères de contrôle ; partie avec `<!DOCTYPE` refusée ; partie trop grande
  refusée ; id hors format refusé ; fuzz sur `readSourcePart`.
- `test:oxml-validate` doit rester sans erreur nouvelle sur les parties `customXml/`.

## À vérifier dans Word avant d'accepter

Un `.docx` écrit par le CLI avec ces parties : ouverture sans réparation (Word 16.0.20625, Windows), enregistrement et réouverture
sans perte des parties, ouverture de l'éditeur du volet sur un document venu du CLI, et un collage qui ajoute des diagrammes à un
document qui en contient déjà (ids de parties distincts). Le « document venu du CLI » de l'ADR 0016 a été essayé sans partie.

## Décisions prises (2026-12-15)

- **D1.** L'extension de la règle 7 est acceptée, telle qu'écrite au point 2 ; `AGENTS.md` est à jour.
- **D2.** Activé par défaut pour toutes les sorties, comme dans l'add-in ; `--no-diagram-source` et le réglage le coupent.
- **D3.** `.odt` et `.pptx` : hors de cet ADR (l'ODF n'autorise aucune opération sur le paquet, ADR 0013 ; le `.pptx` est assemblé par
  `packages/pptx`, ADR 0010). À rouvrir séparément si besoin.

## État (2026-12-15)

- **Module commun** : `packages/cli/src/word/diagram-source.mjs` (sorti de l'add-in ; `sourceMark()` y vit aussi). Ce qui ne
  sert qu'à l'insertion par Office.js reste dans `packages/word-addin/src/diagram-ooxml.mjs`.
- **Étape de paquet** : `packages/cli/src/diagramSourceParts.mjs`, forme relevée sur un document enregistré par Word 16
  (`CustomXMLParts.Add`) : `customXml/itemN.xml`, `itemPropsN.xml`, sa relation, la relation `customXml` du document,
  le type de contenu des propriétés. Le pont (`MD2NATIVEDOCX_SOURCE_DIR`) écrit chaque source sous un id tiré au hasard et
  la marque après le paragraphe ; le site marque par index. CLI `--no-diagram-source`, `MD2NATIVEDOCX_DIAGRAM_SOURCE=0`,
  `convert({ diagramSource: false })`, case à cocher du site (6 langues).
- **Vérifié** : `test:oxml-validate` sans erreur nouvelle (CLI : mêmes erreurs connues de Pandoc avec ou sans les parties ;
  site : 0 erreur) ; Word 16 (Windows, COM) ouvre les fichiers du CLI et du site, lit les parties par leur espace de noms,
  voit les contrôles masqués, et les garde après enregistrement et réouverture ; ids distincts.
- **Limite constatée** : `Range.InsertFile` d'un `.docx` dans un autre copie les contrôles mais pas les parties
  `customXml/` : l'étiquette reste sans source (lue comme « pas de source »). Le collage de l'add-in n'est pas concerné.
- **VS Code** : réglage `md2nativedocx.diagramSource.enabled` (section *Diagrammes*, panneau, 6 langues), passé au CLI par
  `MD2NATIVEDOCX_DIAGRAM_SOURCE=0` quand il est éteint.
- **Obsidian** : réglage *Garder le texte des diagrammes* (6 langues), passé au moteur du site (`diagramSource`).
- **Point 6, Word → Markdown** (CLI, VS Code par le CLI, `.docx` déposé sur le site) : `packages/cli/src/word/kept-diagrams.mjs`.
  Le contrôle de contenu qui entoure un dessin (un seul dessin dedans) donne l'id ; chaque source gardée est redessinée par le
  moteur de l'appelant (`convert()`, ou `pandoc.wasm` sur le site), un document par sorte d'objet (formes, SmartArt,
  graphique), puis comparée au dessin par `mergeDiagram`, comme l'éditeur du volet. Rien de changé : la source ; des
  retouches qu'elle peut prendre : la source avec elles ; sinon la lecture du dessin quand il en a une, la source sans la
  retouche autrement, avec un avertissement. Une partie hors forme est écartée, avec un avertissement. Un bloc PlantUML
  revient en ```` ```plantuml ````. Tests : `docx-to-markdown.test.mjs` (texte exact, retouche reportée, retouche refusée,
  id hors forme), smoke test du site.
  Coût : seules les sources dont un dessin est encore dans le document sont redessinées, au plus deux fois chacune (le lot,
  puis seule si le lot se décale) ; la taille reste celle que l'ADR 0014 accepte. Le serveur MCP ne lit pas de `.docx`.
- **Fusion (ADR 0015)** : inchangée. Elle part du Markdown de l'auteur, qui a déjà le texte exact ; la partie ne l'aiderait
  qu'à apparier un diagramme à la fois déplacé et retouché dans Word (`TODO.md`).
- **Add-in, « Copier / Couper en Markdown » et « Enregistrer en .md »** : `getOoxml()` ne contient pas les parties
  `customXml/` ; le volet les lit par Office.js (`sourcePartsXml()`, `diagram-store.mjs`) et les donne au worker à côté du
  contenu (`sourceParts` de `keptDiagramSources()`), qui les vérifie comme celles d'un `.docx`. Le Markdown en direct du
  volet reste lu depuis les dessins (il est relu à chaque frappe). Test : smoke test du site (mêmes sources, parties
  données à part).
- **Essayé dans Word 16 (Windows, 2026-12-15)**, sur un document du CLI (organigramme avec commentaire `%%`, séquence,
  PlantUML), volet piloté par CDP et Word par COM : le chemin d'« Enregistrer en .md » rend les trois textes exacts
  (sans les parties : deux `[drawing: …]`) ; un libellé SmartArt renommé dans Word est reporté, commentaire conservé ;
  l'éditeur du volet s'ouvre sur le texte gardé par le CLI, la mise à jour donne un nouvel id et retire l'ancienne partie.
- **Reste** : la fusion par la partie (`TODO.md`).
