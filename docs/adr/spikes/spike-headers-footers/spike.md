# Spike — en-têtes, pieds de page, champs et tables des illustrations (2026-12-17)

Motive l'ADR 0021. Question : sans réécrire le paquet, que peut-on obtenir de Pandoc pour un en-tête, un pied « page X
sur Y », une première page sans numéro, et des tables des figures et des tableaux générées ? Et quels noms de variables
Pandoc a-t-il déjà pour cela ?

Fichiers : `build.py` (variantes du `reference.docx` du projet, conversion, relevé), `sample.md` (trois pages, YAML
`title`/`author`/`date`), `lof.md` (deux diagrammes et un tableau légendés, deux champs `TOC \c` en OpenXML brut). Les
`.docx` et PDF produits restent hors du dépôt (scratchpad), comme pour les autres spikes.

```bash
python -I build.py packages/cli/assets/reference.docx sample.md <dossier> pandoc <pandoc 3.14>
node packages/cli/bin/md2nativedocx.mjs lof.md -o <dossier>/lof.docx
```

## 1. Pandoc reprend l'en-tête, les pieds et la première page du gabarit

Gabarit = `packages/cli/assets/reference.docx` + `word/header1.xml` (champs `TITLE` et `AUTHOR`, texte fixe),
`word/footer1.xml` (« Page `PAGE` sur `NUMPAGES` »), et pour la variante `titlepg` un `word/footer2.xml` vide en
`footerReference w:type="first"` avec `<w:titlePg/>` dans le `w:sectPr` du gabarit.

| | Pandoc 3.1.3 (CLI, CI) | Pandoc 3.14 (`pandoc.wasm`, extension) |
|---|---|---|
| Parties `header1`, `footer1`, `footer2` dans le `.docx` | oui | oui |
| `headerReference`/`footerReference` du `w:sectPr` final | oui (ids renumérotés `rId9`…) | oui (ids gardés) |
| `<w:titlePg/>` | oui | oui |
| Champs gardés tels quels | oui | oui |
| `dc:title`, `dc:creator` remplis depuis le YAML | oui | oui |

Rendu (PDF par Word COM et par `soffice --convert-to pdf`) :

- **Word** : page 1 sans en-tête ni pied (bloc de titre seul) ; pages 2 et 3 : « Rapport d'essai — Camille Martin —
  Confidentiel » en tête, « Page 2 sur 3 », « Page 3 sur 3 » en pied. `TITLE` et `AUTHOR` sont recalculés par Word
  depuis les propriétés du document que Pandoc a écrites : la valeur affichée en cache (« Titre », « Auteur ») ne
  se voit pas.
- **LibreOffice** : même mise en page, numéros justes, `TITLE` recalculé, mais **`AUTHOR` affiche la valeur en cache**
  (« Auteur »). Conséquence : toujours écrire en cache la vraie valeur, comme `crossrefs.lua` le fait déjà pour ses
  numéros.

C'est le mécanisme déjà vérifié pour `word/footer1.xml` (numéro de page, `referenceDocBuilder.mjs`), étendu à un
en-tête et à un pied de première page.

## 2. Tables des figures et des tableaux : un champ `TOC \c` écrit par le filtre

Deux paragraphes OpenXML bruts (`TOC \h \z \c "Figure"` et `TOC \h \z \c "Tableau"`, le mot de légende que
`crossrefs.lua` écrit pour `lang: fr-FR`), convertis par le CLI actuel.

- **Word** : les deux champs sont des `TablesOfFigures` (2 comptées par COM). Après `Fields.Update()` : « Figure 1 : Le
  flux principal … 1 », « Figure 2 : Le second flux … 2 », « Tableau 1 : Les mesures … 2 ». Nos légendes (`SEQ` dans
  un signet) sont donc reconnues sans rien de plus.
- **LibreOffice** : les deux champs deviennent des `text:illustration-index` (séquences `Figure` et `Table` : il
  traduit le nom), mais il **montre la valeur en cache** (« (mettre à jour) ») tant qu'on ne met pas l'index à jour.
  Le filtre doit donc écrire en cache la liste qu'il connaît (numéro et légende ; pas la page, que seul le
  traitement de texte connaît), comme Pandoc devrait le faire pour sa table des matières.
- Le champ est écrit par le filtre, comme les `SEQ`/`REF` des légendes : Pandoc l'écrit dans `document.xml`, aucune
  opération sur le paquet. Seul `w:updateFields` (déjà posé pour `--toc`, `word/settings.xml`, permis par la règle 7)
  doit l'être aussi quand une liste est demandée.

## 3. Noms déjà en usage chez Pandoc (gabarits par défaut, 3.1.3 et 3.14)

| Variable | Où | Sens |
|---|---|---|
| `lof`, `lot` | LaTeX, ConTeXt | liste des figures, des tableaux, après la table des matières |
| `toc-title` | LaTeX, docx | titre de la table des matières |
| `headertext`, `footertext` | ConTeXt | texte d'en-tête, de pied ; répétable (jusqu'à quatre places) |
| `pagenumbering` | ConTeXt | place et forme du numéro de page |
| `page-numbering` | Typst (3.14) | motif du numéro (`"1"`, `"1 / 1"` = page sur total, `"i"`) ; absent = pas de numéro |

pandoc-crossref, dont `crossrefs.lua` reprend déjà la syntaxe, nomme les titres `lofTitle` et `lotTitle`.

## Ce qui reste ouvert (pour l'ADR)

- Le `.odt` : un en-tête propre à chaque document voudrait un `reference.odt` construit par document (styles de page),
  ce que la règle 7 n'autorise pas aujourd'hui (seul le `reference.odt` du projet).
- Le site : il n'a pas de constructeur de gabarit par document (les réglages de mise en page sont V C seulement).
- Pas vérifié ici : texte de droite à gauche dans l'en-tête, en-tête avec un gabarit d'entreprise qui en a déjà un,
  sections paysage (le pied doit suivre ; `shareHeaderFooterReferences` le fait déjà pour le pied).
