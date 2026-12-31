# ADR 0023 — mdocx : ce que garantit la version 1.0.0

- **Statut :** **Accepté** (2026-12-29). Le mainteneur a décidé que la 1.0.0 est la première version de `mdocx`, la
  compatibilité « parfaite » entre Markdown et Word ; il a laissé à l'agent les réponses aux questions ouvertes (A à F).
- **Lié :** `VISION.md` (principe 1 et `mdocx`) ; `test-corpus/roundtrip/` ; ADR 0014 (lecture de Word), 0015 (fusion),
  0016 et 0018 (source des diagrammes dans le `.docx`) ; `AGENTS.md`, « Releases & versioning ».

## Contexte

Jusqu'ici rien ne disait ce qu'une 1.0.0 devait contenir. `mdocx` était défini depuis le 2026-12-25 : formellement un
`.docx`, ni format ni extension à part, restreint à ce que le projet convertit dans les deux sens sans perte. Restaient
ouverts : la place de la mise en forme, la façon de vérifier un document, et ce qui arrive quand Word y ajoute autre chose.

Le test d'aller-retour convertit et relit, sans que Word touche au fichier. Une première mesure avec Word au milieu
(Word 16, Windows, 338 documents ouverts, retouchés puis enregistrés, sur deux cycles) a trouvé ce qu'il ne pouvait pas voir :

| Ce que Word fait à l'enregistrement | Effet | Suite |
|---|---|---|
| Déplace le repère de la source d'un schéma dans son paragraphe, quand on tape après lui en fin de document | Le titre du schéma revenait aussi en paragraphe, une fois de plus à chaque cycle | corrigé |
| Écrit des fins de ligne Windows dans les textes d'un SmartArt | Le schéma passait pour modifié, et sa source était abandonnée | corrigé |
| Retire une mise en forme que le style donne déjà | Perdus : le gras dans un titre, l'italique dans une légende, l'alignement à gauche écrit `:---` | corrigé (2026-12-29) |
| Rend absolus les liens relatifs, à « Enregistrer sous » | `other.md` devenait un chemin du disque, que la lecture retire | corrigé (2026-12-29) |

## Décision

**La 1.0.0 sort quand la garantie ci-dessous est vraie et prouvée, pas à une date.**

### A. Ce qui est garanti

Le **contenu et la structure**. Pour un document du périmètre, Markdown → Word → Markdown rend le même document, y compris
quand il a été enregistré par Word entre-temps, autant de fois qu'on veut. « Le même document » a une seule définition, celle
du test (`comparable()` dans `packages/cli/src/sameDocument.mjs`, dont se sert aussi `--check`). Le périmètre est la liste des cas que le test déclare.

**La mise en forme n'en fait pas partie** : polices, couleurs, marges et tailles appartiennent au gabarit Word, et la place
d'une forme déplacée à la main au dessin. Un document dont on a changé la police reste conforme. Autrement, le Markdown
devrait porter ce qu'il n'a pas de mots pour dire.

### B. Ce qui se passe en dehors

Tout ce qui n'est pas dans le périmètre est accepté, gardé quand c'est possible, et **dit** quand ce ne l'est pas. Une perte
silencieuse est un défaut, dans le périmètre comme en dehors. Word peut donc tout ajouter : le document s'ouvre et se convertit
toujours, il n'est simplement plus conforme, et la personne sait où.

### C. Comment on le vérifie

Une commande de la CLI, `--check`, dit si un `.docx` est conforme et sinon liste les passages qui ne le sont pas. Conforme
veut dire : le lecteur n'a rien rencontré qu'il ne connaisse, rien laissé de côté, et le Markdown obtenu, converti puis relu,
se redonne lui-même. Elle ne modifie rien. Depuis le 2026-12-31, VS Code l'appelle, et le volet Word dit la même chose du
document ouvert, par le même jugement (`packages/cli/src/word/conformance.mjs`).

### D. La preuve

- `npm run test:roundtrip`, en CI : la conversion et la relecture.
- `npm run test:roundtrip:word`, à la main avant une version (Windows avec Word) : deux cycles passés par le vrai Word. La
  conversion étant déterministe, un texte qui revient identique au second cycle reviendra identique à tous les suivants.
- `test-corpus/roundtrip/expected-word.json` liste les cas que Word fait encore sortir du périmètre. Il doit être vide.

### E. Les conditions de sortie

1. `expected-word.json` est vide : chaque cas est corrigé, ou sorti du périmètre avec sa raison.
2. Chaque cas hors périmètre a un message pour la personne, ou une raison écrite de ne pas en avoir ; un test le vérifie.
3. `--check` existe et donne le résultat attendu sur le corpus, et sur des documents Word que le projet n'a pas écrits.
4. La fusion des retouches (ADR 0015) prend les tableaux aux cellules fusionnées, et l'identité stable des objets va au-delà
   des flowcharts : séquence, classes, états, ER.
5. Ce que la 1.0.0 fige est écrit : les options de la CLI, les réglages de VS Code, `convert()`, l'API publique de `core` et la
   forme de la source gardée dans le `.docx`. Écrit le 2026-12-31 : `docs/interfaces.md`.

La garantie porte sur Word pour Windows. Word pour Mac et Word sur le web y entrent quand le même essai y a été fait ; d'ici là,
on le dit.

### F. Les numéros

L'extension, la CLI et `core` passent ensemble en 1.0.0. Ensuite, SemVer : retirer une construction du périmètre ou changer
l'une des interfaces du point E.5 est une version majeure, en ajouter une est une version mineure.

## Écarté

- **Une extension ou un format `.mdocx`** : Word doit l'ouvrir sans rien savoir du projet.
- **Garantir la mise en forme** : voir A.
- **Une date** : le point E.4 est le plus long et n'est pas mesuré.
- **Attendre AppSource** : son calendrier dépend de Microsoft, et la garantie ne dépend pas du canal.

## Conséquences

Le reste à faire est suivi dans `TODO.md` (« mdocx, la 1.0.0 »). Rien n'est promis publiquement avant que la preuve existe.
