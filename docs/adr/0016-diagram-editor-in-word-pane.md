# ADR 0016 — Modifier un diagramme depuis le volet Word, son texte gardé dans le document

- **Statut :** **Accepté** (accord du mainteneur, 2026-12-13). Fait le même jour, essayé dans Word 16.0.20625 (Windows).
- **Lié :** `docs/specs/UX_SPEC.md` §2.16, D11 et D12 ; ADR 0008 (add-in), ADR 0014 (lecture de Word), ADR 0015 (fusion) ;
  mesures : `docs/adr/spikes/spike-word-diagram-editor/README.md`.

## Contexte

Un diagramme collé dans Word se retouche avec les outils de Word, mais ajouter une étape au milieu d'un flowchart ou un
message dans une séquence demandait de retrouver le Markdown d'origine et de tout recoller. La spec disait « jamais
d'éditeur dans le volet ». Le mainteneur est revenu dessus : un éditeur du **texte** du diagramme, pas de ses formes.

## Décision

1. **Le texte est gardé dans le document, au collage.** Le paragraphe du dessin est dans un contrôle de contenu que Word ne
   montre pas, dont l'étiquette (`md2nativedocx:<id>`) nomme une partie XML personnalisée (`customXml/`, une par diagramme)
   qui porte le texte Mermaid ou PlantUML. Ce texte part avec le fichier : le réglage le dit, se coupe (activé par
   défaut), et « Retirer les textes de ce document » les enlève tous.
2. **Tout passe par Office.js** (`insertOoxml`, `customXmlParts`) : aucune opération nouvelle sur un paquet, la règle 7
   d'`AGENTS.md` ne change pas. Conséquence : un `.docx` écrit par le CLI, VS Code, le site ou « Ouvrir un fichier .md » ne
   porte pas ces textes. Les y écrire étendrait la règle 7 : décision du mainteneur, pas prise ici.
3. **Un id neuf à chaque version d'un diagramme.** Ctrl+Z rend le dessin et son étiquette, pas la partie XML. Le volet garde en
   mémoire chaque texte vu ; 2 s après un changement, il remet les parties en accord avec les dessins présents : celle
   d'un dessin supprimé quitte le document, celle d'un dessin rétabli y revient. Seuls les textes que cette session a vus
   servir sont retirés : une partie inconnue peut être celle d'un autre auteur, en cours de synchronisation.
4. **À l'ouverture, les retouches faites dans Word comptent.** Le texte gardé est redessiné et comparé au dessin par ce qu'il
   dit ; la fusion de l'ADR 0015 y reporte les changements, et ce qui ne s'y reporte pas est signalé. Sans texte gardé, un
   flowchart est relu de ses formes ; un autre type dit qu'il n'a pas pu l'être.
5. **La mise à jour remplace ce seul dessin**, par le même chemin qu'un collage, à la largeur de sa place (section ou cellule), en
   gardant la mise en forme de son paragraphe. Un seul Ctrl+Z l'annule. Si le dessin a changé dans Word depuis l'ouverture, le
   volet demande avant. Les places et les tailles changées à la main sont perdues, et le volet le dit toujours.

Écarté : garder une empreinte du dessin dans le document. Word réécrit un dessin à sa façon à chaque enregistrement.

## Sécurité

- Le document peut venir de n'importe qui. Une partie n'est lue que sous la forme exacte que le projet écrit : `<!` refusé (ni
  DTD ni entité), 200 000 caractères au plus, id de 16 chiffres hexadécimaux. Le dessin est lu dans les limites de l'ADR 0014.
- L'aperçu est le `preview.html` du site, dans un cadre `sandbox` sans script ni requête. La politique de `pane.html` gagne
  `frame-src 'self'`, rien d'autre.
- Le texte gardé peut en dire plus que le dessin : un commentaire Mermaid (`%%`), par exemple. D'où les mots du réglage.

## Vérifié dans Word (2026-12-13)

Collage, modification, annulation et rétablissement ; textes changés dans un SmartArt et reportés ; conflit ; cellule de tableau ;
légende et mise en forme gardées ; texte voisin intact ; document protégé ; document venu du CLI ; enregistrement, fermeture,
réouverture ; suppression d'un dessin ; retrait de tous les textes ; PlantUML ; texte invalide.

Corrigé en route : un collage qui finissait par un diagramme le fondait dans le paragraphe suivant (avant l'éditeur aussi).

Ajouté le 2026-12-14 : vrais clics de souris (SmartArt, graphique, formes) et document de 30 diagrammes (collé en 3 s). Deux
défauts trouvés et corrigés :

- **Un clic sur le texte d'une forme met le curseur dans ce texte**, et Word dit alors seulement « dans une forme », pas
  laquelle : rien n'était proposé. Le volet compare la sélection au texte des formes des canevas (`selectedPlace`,
  WordApiDesktop 1.2 ; 0,2 à 0,5 s la première fois pour 30 diagrammes, puis gardé par paragraphe).
- **Les flèches se détachaient** d'un diagramme mis à jour, ou collé dans un document qui en contenait déjà : quand un id de
  dessin est pris, Word renumérote les formes sans suivre les connecteurs. Chaque insertion prend des ids neufs
  (`withFreshDrawingIds`).

## Pas encore vérifié

Word sur le web, Word pour Mac, coédition.

## Limites connues

- Une figure copiée dans un autre document y perd son texte.
- Le Markdown du document montre encore `[drawing: …]` là où un texte est gardé : à relier ensuite.
- Il faut WordApi 1.4 ; sur un Word plus ancien, ni réglage ni bandeau, et le collage marche comme avant.
