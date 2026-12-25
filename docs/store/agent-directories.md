# Dossier : annuaires de plugins pour agents (Claude, ChatGPT et Codex)

Préparé le 2026-12-24 d'après les pages citées, lues ce jour-là. L'envoi revient au mainteneur : il accepte des
conditions en son nom.

## État

| | Claude | ChatGPT et Codex |
|---|---|---|
| Où | `claude.ai/directory/manage` | `platform.openai.com/plugins` |
| Ce qu'on envoie | le dépôt GitHub, dossier `plugin`, branche `main` | une archive ZIP de `plugin/` |
| Compte | offre payante : en place | organisation avec « Apps Management » en écriture, identité vérifiée : **à faire** |
| Accord préalable | **statut « Verified » nécessaire** (vu dans le formulaire le 2026-12-25) | **sans doute nécessaire** : les plugins qui lancent des programmes locaux passent par une voie réservée aux partenaires autorisés |
| Prêt | après le statut « Verified » | après la réponse d'OpenAI |

## Claude

**Validation essayée le 2026-12-25** (rien n'a été envoyé), sur `main` : 6 contrôles sur 7 réussis, un point bloquant et deux
« sera refusé ».

- Bloquant : scripts, programmes et fichiers hors liste (`md2nativedocx.opendocument`, le CLI) ne sont acceptés que des
  organisations « Verified ». Pour les autres, 500 Kio au plus hors images.
- Sera refusé : `reference.docx`, que le contrôle ne peut pas lire. Son message renvoie au point bloquant : à revoir une fois
  le statut obtenu.
- Sera refusé : « May use a credential from the user's machine » (`MCP_FORWARDS_CREDENTIAL_ENV`, affiché sur `plugin.json`).
  Le détail, à déplier, associe une variable d'environnement lue par `criticmarkup.lua` (la seule est `SOURCE_DATE_EPOCH`,
  une date) et un « envoi » vers `http://www.w3.org/1999/xlink`, qui est un espace de noms XML de `md2nativedocx.opendocument`.
  Faux positif : sans le dossier `cli/`, il disparaît ; écrire autrement les lectures de variables n'y change rien (essayé
  le 2026-12-25). S'il reste après le statut, faire appel, avec ce texte :

> This finding pairs two things that are not a credential and not a network call. The environment variable read in
> `criticmarkup.lua` is `SOURCE_DATE_EPOCH`, the reproducible-builds timestamp, used to date tracked changes.
> `http://www.w3.org/1999/xlink` in `md2nativedocx.opendocument` is an XML namespace declaration required by the
> OpenDocument format; nothing ever connects to it. The plugin reads no credential.

**Domaine prouvé le 2026-12-25** : `ennead-studio.fr`, par un enregistrement TXT à garder dans la zone DNS. Le statut se
demande dans *Help and appeals* : nom légal, site web, message facultatif, aucune condition à accepter. Une personne
d'Anthropic vérifie ensuite que le nom légal et le site correspondent au domaine. Le statut atteste une **vraie entreprise**,
pas la qualité du plugin.

Ensuite, l'envoi :

1. Ouvrir `claude.ai/directory/manage`, nouveau plugin.
2. Dépôt : `nicolasbridelance/md2nativedocx`. Chemin du plugin : `plugin`. Branche : `main`. Puis *Validate*.
3. La fiche est lue dans `plugin.json` et `plugin/README.md` : rien à saisir.
4. Données :
   - données personnelles lues ou conservées : le plugin lit les documents que la personne lui désigne, sur son
     ordinateur, et ne conserve rien ailleurs que dans les fichiers qu'il écrit ;
   - envoi à d'autres services : aucun par défaut. Sans `--sandbox`, Pandoc va chercher une image dont le Markdown donne
     l'adresse web ;
   - destiné aux moins de 18 ans : non.
5. Contact : l'adresse du mainteneur. Mises à jour : par GitHub.

À prévoir : une relecture humaine. Deux fichiers dépassent 256 Kio (`cli/bin/md2nativedocx.mjs`, 2,3 Mo, et
`cli/pandoc-filter/bin/md2nativedocx-core.mjs`, 1,3 Mo), et les modèles `.docx` et `.odt` sont des binaires. Réponse prête :

> The two large files are the project's own command line and diagram engine, bundled with esbuild and not minified, so that
> the plugin downloads nothing at run time. They are built from the same public repository by `npm run build:plugin`
> (`scripts/build-plugin.mjs`), and CI rebuilds them and compares them with the committed copy for each new version.
> `reference.docx` and `reference.odt` are blank style templates written by the project; they contain no macro.

Sources : [envoi](https://claude.com/docs/plugins/submit),
[liste de contrôle](https://claude.com/docs/plugins/pre-submission-checklist),
[politique](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy).

## ChatGPT et Codex

Message à envoyer avant tout, à son contact chez OpenAI ou au support de la plateforme, avec l'identifiant de l'organisation :

> Subject: Codex plugin that runs a bundled local program: is approval needed before submission?
>
> Hello,
>
> I maintain md2nativedocx, an open source (CC0) tool that turns Markdown into Word, LibreOffice and PowerPoint documents
> whose Mermaid and PlantUML diagrams are native, editable shapes. I would like to submit it to the plugin directory.
>
> It is a skills-only plugin: no MCP server, no app, no lifecycle hook. Its skill runs a command line that ships inside the
> plugin, on the user's machine, with Node.js and Pandoc already installed there. It downloads no code, needs no account,
> and has no server of ours.
>
> Your documentation says that plugins relying on local programs are limited to approved partners. Does that apply to a
> skills-only plugin like this one? If so, could my organization be approved? Organization ID: [org-…]
>
> Source: https://github.com/nicolasbridelance/md2nativedocx/tree/main/plugin
> It already installs in Codex with `codex plugin marketplace add nicolasbridelance/md2nativedocx`.
>
> Thank you,
> Nicolas Bridelance

Textes de la fiche (limites : nom affiché et sous-titre 30 caractères, demandes 128) :

| Champ | Texte |
|---|---|
| Display name | `md2nativedocx` |
| Short description | `Word docs, editable diagrams` |
| Developer name | `Nicolas Bridelance` |
| Website | `https://md2nativedocx.com/` |
| Support | `https://md2nativedocx.com/support/` |
| Privacy policy | `https://md2nativedocx.com/privacy/` |
| Terms of service | `https://md2nativedocx.com/terms/` |
| Prompts | les trois exemples de `plugin/README.md` |
| Icône | `plugin/.claude-plugin/icon.png` |

Long description :

> Ask for a report, a specification or a procedure, and get a real Word document. Mermaid and PlantUML diagrams become
> SmartArt, Word charts or shapes joined by connectors: click a box, change its text, move it, and the arrows follow. Also
> writes LibreOffice, PowerPoint, draw.io and PDF files. Everything runs on your computer, with Node.js and Pandoc.

Les champs propres à OpenAI vont dans `plugin.json`, sous `extensions.com.openai.interface` : à ajouter une fois leur accord
reçu, et à revérifier dans leur formulaire.

Sources : [envoi](https://developers.openai.com/plugins/deploy/submission),
[programmes locaux](https://developers.openai.com/plugins/deploy/desktop-only),
[règles](https://developers.openai.com/plugins/plugin-guidelines).
