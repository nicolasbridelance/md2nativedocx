# Fiche d'essai : le complément md2nativedocx sur Mac

Pour la personne qui teste sur son Mac. Aucune connaissance technique n'est nécessaire. Comptez environ
45 minutes. Pourquoi ces essais : Microsoft vérifie un complément sur Windows, sur Mac et dans le
navigateur avant de l'accepter dans sa boutique. Windows et Chrome sont faits. Il reste Word pour Mac et
Word dans Safari.

**Ce qu'il faut renvoyer** : le tableau de résultats en fin de fiche, rempli, avec les captures d'écran.
Pour une capture, appuyez sur `Cmd ⌘ + Maj ⇧ + 4`, puis tracez un cadre. L'image arrive sur le Bureau.
Pour chaque essai qui ne donne pas le résultat attendu, une capture et une phrase suffisent : « j'ai
fait ceci, j'ai obtenu cela ».

Le complément n'envoie rien sur Internet. Il ne lit que ce que vous collez. Aucun compte n'est à créer,
en dehors de votre compte Microsoft 365 habituel.

---

## Avant de commencer

1. **Version de Word.** Ouvrez Word, menu **Word › À propos de Word**. Notez la version (par exemple
   `16.92`) dans le tableau. Il faut **16.61 ou plus récent** pour le complément, **16.88 ou plus récent**
   pour les raccourcis clavier. Si la version est plus ancienne, faites d'abord **Aide › Rechercher les
   mises à jour**.
2. **Version de macOS** : menu  › **À propos de ce Mac**. Notez-la.
3. **Le texte d'essai.** Ouvrez l'application **TextEdit**. Faites **Format › Convertir au format texte**
   (important : sinon TextEdit ajoute sa mise en forme). Collez-y le texte ci-dessous, puis enregistrez-le
   sur le Bureau sous le nom `essai.md`. Si TextEdit propose d'ajouter `.txt`, refusez.

````markdown
# Liste de vérification

Un paragraphe avec du **gras**, de l'*italique* et un [lien](https://md2nativedocx.com).

- premier point
- second point

| Étape | Responsable |
|---|---|
| Construction | Intégration |
| Relecture | Équipe |

```mermaid
flowchart LR
  A[Construire] --> B{Tests OK ?}
  B -- oui --> C[Publier]
  B -- non --> A
```

```mermaid
pie title Répartition
  "Rédaction" : 50
  "Relecture" : 30
  "Mise en page" : 20
```
````

---

## Partie 1 : Word pour Mac

### 1.1 Installer le complément

1. Ouvrez Safari et allez à <https://md2nativedocx.com/word/manifest.xml>.
   Faites **Fichier › Enregistrer sous…**, format **Source de la page**, nom `manifest.xml`, sur le
   Bureau. Si Safari affiche une page de texte au lieu d'enregistrer, c'est normal.
2. **Quittez Word** complètement (`Cmd ⌘ + Q`).
3. Dans le Finder, appuyez sur `Cmd ⌘ + Maj ⇧ + G` et collez ce chemin, puis **Entrée** :

   ```
   ~/Library/Containers/com.microsoft.Word/Data/Documents/
   ```

4. Dans ce dossier, s'il n'y a pas de dossier nommé `wef`, créez-le (**Fichier › Nouveau dossier**, nom
   `wef`, en minuscules).
5. Glissez `manifest.xml` du Bureau dans le dossier `wef`.
6. Ouvrez Word, puis un **document vierge**.
7. Onglet **Accueil** : cherchez un groupe **Markdown** avec les boutons *Coller du Markdown*, *Copier en
   Markdown*, *Couper en Markdown*, *Fichier .md* et *Réglages*.
   - S'il n'y est pas, cliquez sur **Compléments** (à droite de l'onglet Accueil), puis sur
     **md2nativedocx** dans la liste. Notez dans le tableau s'il a fallu passer par là.

**Résultat attendu** : le groupe Markdown est visible dans l'onglet Accueil, avec des icônes nettes.

### 1.2 Coller du Markdown

1. Ouvrez `essai.md` dans TextEdit, sélectionnez tout (`Cmd ⌘ + A`), copiez (`Cmd ⌘ + C`).
2. Dans Word, cliquez sur **Coller du Markdown**.
3. Si Word demande l'accès au presse-papiers, acceptez. Si un volet s'ouvre à droite avec une zone
   « Collez du Markdown ici », cliquez dans cette zone et collez avec `Cmd ⌘ + V`.
4. La première fois, le volet télécharge son moteur (63 Mo, une seule fois). Attendez la fin.

**Résultat attendu** :
- Un titre, un paragraphe avec gras, italique et lien, une liste à puces et un tableau à deux colonnes
  dont les mots ne sont pas coupés.
- Le premier diagramme en formes Word ou en SmartArt : des cases avec « Construire », « Tests OK ? »,
  « Publier ».
- Le second en **graphique en secteurs** de Word.
- Le volet affiche un bilan, par exemple « Collé : 2 diagrammes ».

À noter aussi : le volet dit-il « Ctrl+V » alors que sur Mac c'est `Cmd ⌘ + V` ? Notez ce que vous lisez.

### 1.3 Modifier ce qui a été collé

1. Cliquez dans la case « Publier » et changez le mot en « Livrer ».
2. Si le diagramme est en formes (cases séparées reliées par des flèches) : déplacez une case à la
   souris. Les flèches doivent la suivre.
3. Clic droit sur le graphique en secteurs : cherchez **Modifier les données**. Changez « 50 » en « 70 »
   dans la feuille qui s'ouvre, fermez-la.

**Résultat attendu** : le texte change, les flèches restent attachées, le graphique se redessine.

### 1.4 Copier en Markdown

1. Sélectionnez tout le document (`Cmd ⌘ + A`).
2. Cliquez sur **Copier en Markdown** dans le ruban.
   - Si le volet affiche un bouton *Copier en Markdown* et dit que Word ne le laisse pas écrire dans le
     presse-papiers, cliquez sur ce bouton.
3. Ouvrez un nouveau document TextEdit (en texte, voir « Avant de commencer »), collez.

**Résultat attendu** : du Markdown proche de `essai.md`, avec le mot « Livrer » et les deux diagrammes
redevenus des blocs ` ```mermaid `. Collez ce Markdown dans votre courriel de retour.

4. Refaites l'essai par le **clic droit** sur une sélection : cherchez *md2nativedocx : Copier en
   Markdown* dans le menu.

### 1.5 Couper en Markdown

Sélectionnez la liste à puces, cliquez sur **Couper en Markdown**. La liste doit disparaître du document,
et un collage dans TextEdit doit donner `- premier point` et `- second point`.

### 1.6 Fichier .md

1. **Fichier .md › Ouvrir un fichier .md…** : choisissez `essai.md` sur le Bureau.
   Attendu : un **nouveau** document Word s'ouvre avec le contenu.
2. Dans un document vierge, **Fichier .md › Insérer un fichier .md…** : même fichier.
   Attendu : le contenu arrive à l'endroit du curseur.
3. **Fichier .md › Enregistrer en .md…**.
   Attendu : un fichier `.md` est enregistré ou téléchargé (dossier Téléchargements). Notez lequel des
   deux, et où le fichier est arrivé.
4. Glissez `essai.md` depuis le Bureau sur la zone « Collez du Markdown ici » du volet.
   Attendu : le contenu arrive dans le document.

### 1.7 Markdown en direct

1. Le volet ouvert, regardez sous le titre *Word → Markdown* : le document doit y apparaître en Markdown.
2. Tapez une phrase dans le document. Le Markdown du volet doit suivre, dans les secondes qui viennent.
3. Cliquez sur une ligne du Markdown du volet : le curseur doit aller au paragraphe correspondant.
4. Cliquez sur **Tout copier**, puis collez dans TextEdit.

Notez si le Markdown suit votre frappe, avec retard ou pas du tout.

### 1.8 Raccourcis clavier (Word 16.88 ou plus récent)

Le complément prévoit trois raccourcis. Sur Mac, on ne sait pas encore lesquels des deux jeux marchent :
essayez **les deux** et notez le résultat de chacun.

| Action | Essai A | Essai B |
|---|---|---|
| Coller du Markdown | `Ctrl + Option ⌥ + Maj ⇧ + V` | `Cmd ⌘ + Option ⌥ + Maj ⇧ + V` |
| Copier en Markdown | `Ctrl + Option ⌥ + Maj ⇧ + C` | `Cmd ⌘ + Option ⌥ + Maj ⇧ + C` |
| Couper en Markdown | `Ctrl + Option ⌥ + Maj ⇧ + X` | `Cmd ⌘ + Option ⌥ + Maj ⇧ + X` |

Si Word affiche une fenêtre de **conflit de raccourcis**, faites une capture avant de répondre.

### 1.9 Sans souris ni clavier de raccourcis

Refaites 1.2 et 1.4 uniquement avec les boutons (aucun raccourci). Tout doit rester faisable.

---

## Partie 2 : Word dans Safari

1. Dans Safari, allez à <https://www.office.com>, connectez-vous, ouvrez **Word** et créez un
   **document vierge**.
2. Onglet **Accueil › Compléments › Autres compléments**. Dans la fenêtre, onglet **Mes compléments**,
   puis **Gérer mes compléments › Charger mon complément**. Choisissez `manifest.xml` sur le Bureau.
3. Attendu : le groupe **Markdown** apparaît dans l'onglet Accueil.
4. Refaites **1.2, 1.3, 1.4, 1.6 et 1.7**. Dans le navigateur, il est normal que le volet demande de
   coller dans sa zone (`Cmd ⌘ + V`) au lieu de lire le presse-papiers lui-même, et qu'il propose un
   bouton pour copier. Notez tout autre comportement.
5. Notez la version de Safari (menu **Safari › À propos de Safari**).

---

## Partie 3 : tout remettre en ordre

1. Word pour Mac : quittez Word, puis supprimez `manifest.xml` du dossier `wef` (même chemin qu'en 1.1).
2. Word dans Safari : **Compléments › Autres compléments › Mes compléments**, menu **…** à côté de
   md2nativedocx, **Supprimer**.
3. Vous pouvez supprimer `essai.md` et `manifest.xml` du Bureau.

---

## Tableau de résultats

Pour chaque ligne : **OK**, **KO** (avec une capture) ou **non fait**, et une remarque si besoin.

| Essai | Word pour Mac | Word dans Safari | Remarque |
|---|---|---|---|
| Versions (Word, macOS, Safari) | | | |
| 1.1 Groupe Markdown dans Accueil | | | |
| 1.2 Collage : texte et tableau | | | |
| 1.2 Collage : diagramme en cases | | | |
| 1.2 Collage : graphique en secteurs | | | |
| 1.2 Le volet dit « Ctrl+V » ou « Cmd+V » | | | |
| 1.3 Libellé modifié, flèches attachées | | | |
| 1.3 Modifier les données du graphique | | | |
| 1.4 Copier en Markdown (ruban) | | | |
| 1.4 Copier en Markdown (clic droit) | | | |
| 1.5 Couper en Markdown | | | |
| 1.6 Ouvrir un fichier .md | | | |
| 1.6 Insérer un fichier .md | | | |
| 1.6 Enregistrer en .md (où ?) | | | |
| 1.6 Fichier déposé sur la zone | | | |
| 1.7 Markdown en direct suit la frappe | | | |
| 1.7 Clic sur une ligne → paragraphe | | | |
| 1.8 Raccourcis, essai A (Ctrl) | | — | |
| 1.8 Raccourcis, essai B (Cmd) | | — | |
| 1.9 Tout faisable sans raccourci | | | |

Merci !
