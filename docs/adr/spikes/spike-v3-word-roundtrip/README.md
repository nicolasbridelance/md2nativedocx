# Spike V3.0 : ce qui survit à une retouche dans Word

2026-12-12, Word 16.0 sous Windows, Pandoc 3.14, cli 0.13.0. Décision qui en découle : ADR 0015.

`source.md` est converti en formes (`MD2NATIVEDOCX_ENABLE_SMARTART=0`). `word-edits.ps1` fait une seule
retouche par scénario dans le vrai Word et enregistre. Chaque `.docx` est relu par
`md2nativedocx x.docx -o x.md`, puis comparé à la relecture du document **non retouché**.

## Retouches

| Retouche dans Word | Différence relue | Exact ? |
|---|---|---|
| Renommer une boîte | `pack["Préparer"]` → `pack["Préparer le colis"]` | oui |
| Renommer un libellé de flèche | `\|"oui"\|` → `\|"disponible"\|` | oui |
| Recolorer une boîte | `style order fill:#00b050` ajouté | oui |
| Déplacer une boîte | aucune | oui : Mermaid ne dit pas la position |
| Ajouter une boîte | `Rectangle["Facturer"]` ajouté | oui, mais l'id vient du nom que Word donne à la forme |
| Modifier la prose, ajouter un paragraphe | les deux lignes, et rien d'autre | oui (le paragraphe ajouté après une liste en est un élément, comme dans Word) |
| Supprimer une boîte | tout le diagramme devient `[drawing: …]` | **non** |
| Supprimer une flèche | tout le diagramme devient `[drawing: …]` | **non** |

Dans les huit fichiers, Word garde chaque `name` (id Mermaid de la boîte, `de--vers` de la flèche), chaque
`id` et chaque attache (`stCxn`, `endCxn`). Une boîte supprimée laisse ses flèches avec un bout libre ; une
flèche supprimée laisse son libellé orphelin. Le lecteur refuse alors le canevas entier
(`packages/cli/src/word/word-flowchart.mjs`, `flowchartSource`).

Piège repéré en lisant le code, pas encore reproduit : un libellé est rattaché à la flèche qui le **précède** dans le canevas. Si sa
flèche est supprimée et que la précédente n'a pas de libellé, il s'y colle sans avertissement.

**Corrigé le même jour** (ADR 0015, D2 et D3) : les huit retouches reviennent, et le libellé orphelin est compté.

## Faux positifs sur un long document

Le manuel (1952 lignes, 62 pages, 35 diagrammes) :

- converti deux fois puis relu : relectures identiques, octet pour octet ;
- ouvert et enregistré par Word sans retouche, puis relu : la seule différence est `:---` devenu `---` dans 36
  lignes de tableaux (Word n'écrit pas l'alignement à gauche, qui est sa valeur par défaut) ;
- la relecture ne compte que 1268 lignes et 4 blocs Mermaid, avec 27 dessins gardés en `[drawing: …]` :
  elle ne peut pas remplacer l'original.

## Pièges d'automatisation

- `SaveAs2` ne revient jamais (Word tourne à plein) quand le chemin sort de `Join-Path` : lui passer
  `[string]`. C'était la cause du blocage attribué d'abord à un ancien Word resté ouvert.
- PowerShell 5.1 lit un script sans BOM en ANSI : `word-edits.ps1` en a un, pour ses accents.
