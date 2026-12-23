# Vidéo courte « on le modifie dans Word »

`../edit-in-word-en.mp4` et `../edit-in-word-fr.mp4` : 18 s, 1920×1080, sans son, avec leur image fixe (`.jpg`). Un diagramme
Mermaid, le même dans Word, une boîte sélectionnée, son texte changé, puis déplacée : ses flèches suivent.

**Ce qui est vrai à l'image.** Le document sort de la CLI et c'est Word pour Windows qui dessine tout. Les gestes sont faits par un
script (modèle objet de Word), pas par une main : aucun curseur n'est ajouté. Les images sont seulement recadrées et minutées. Les
lignes de couleur de la source sont résumées par « … ».

## Refaire la vidéo

Windows, Word fermé, Pandoc, ffmpeg, Python avec Pillow. Word s'ouvre hors de tous les écrans : la souris et le clavier restent
libres. Pour chaque langue (`en`, `fr`), depuis ce dossier :

```bash
mkdir -p raw
MD2NATIVEDOCX_ORIENTATION=landscape node ../../../packages/cli/bin/md2nativedocx.mjs demo-en.md --lang en -o raw/demo-en.docx
powershell -ExecutionPolicy Bypass -File shoot-edit.ps1 -Lang en
python build-edit.py en
python build-edit.py listing   # après « en » : ../before-after.png et ../edit-in-word.gif, pour les fiches et README
```

La version anglaise ne montre pas le ruban : sur le PC de tournage, Word est en français. La barre de titre, qui porte le compte,
est toujours hors cadre.
