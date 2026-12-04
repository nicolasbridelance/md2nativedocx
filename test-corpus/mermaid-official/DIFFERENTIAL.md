# Conformité aux exemples officiels de Mermaid (étage 2, différentiel)

Généré par `node tools/mermaid-differential/differential.mjs --report` avec `mermaid@12.3.0` : pour chaque
exemple de `examples.json`, ce que Mermaid a compris (sa base après analyse, sans rendu) comparé à ce que notre
analyseur a compris. Un écart est un nœud, un lien, un message ou un bloc qu'un seul des deux côtés voit, même
sans avertissement. Exemples © les auteurs de Mermaid, licence MIT (`LICENSE` dans ce dossier).

**407 exemples comparés : 407 identiques, 0 avec écart, dont 0 sans avertissement** (l'étage 1 les
compte comme propres : nous dessinons autre chose que Mermaid sans le dire, à corriger en premier :
aucun). Hors comparaison : 1 refusé(s) par Mermaid lui-même (`gitgraph#14` : Trying to checkout branch which is not yet created. (Help try using "branch MetroLine1")),
133 d'un type sans comparateur pour l'instant (organigrammes, séquence, classes, états, ER, Gantt, cartes mentales, exigences, arborescences, C4, architecture, graphes git, blocs, flux d'agents et cartes de Wardley en ont un).

| Page | Exemples | Identiques | Écarts | Refusés par Mermaid |
|---|---:|---:|---:|---:|
| agentflow | 12 | 12 | 0 | 0 |
| architecture | 6 | 6 | 0 | 0 |
| block | 30 | 30 | 0 | 0 |
| c4 | 6 | 6 | 0 | 0 |
| classDiagram | 38 | 38 | 0 | 0 |
| entityRelationshipDiagram | 25 | 25 | 0 | 0 |
| flowchart | 116 | 116 | 0 | 0 |
| gantt | 11 | 11 | 0 | 0 |
| gitgraph | 35 | 34 | 0 | 1 |
| mindmap | 15 | 15 | 0 | 0 |
| requirementDiagram | 9 | 9 | 0 | 0 |
| sequenceDiagram | 38 | 38 | 0 | 0 |
| stateDiagram | 22 | 22 | 0 | 0 |
| swimlanes | 13 | 13 | 0 | 0 |
| treeView | 13 | 13 | 0 | 0 |
| wardley | 19 | 19 | 0 | 0 |

## Écarts

