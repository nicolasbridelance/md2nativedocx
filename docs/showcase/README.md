# From Mermaid to editable Word diagrams

[Watch the edits in Word](wow-src/out/wow-en.mp4) · [Voir la vidéo en français](wow-src/out/wow-fr.mp4)

Download the sample documents and open them in desktop Word. The examples use French labels so you can also try translating them in place.

## Move a server and follow its connections

Start with the [Mermaid network diagram](wow-src/formes.md). Open the [picture version](wow-src/out/douleur.docx) and click **Serveur web 1**. Word selects the whole image.

Now open the [editable Word version](wow-src/out/formes.docx). Click inside the drawing, select **Serveur web 1** and rename it **Web server 1**. Drag that box down. Check both ends of the route from **Répartiteur** through the server to **Base clients**. The arrows should follow the box.

## Restyle a cycle with SmartArt

The [source](wow-src/smartart.md) closes a loop with one last arrow.

```mermaid
flowchart LR
  P[Planifier] --> F[Faire]
  F --> V[Vérifier]
  V --> G[Agir]
  G --> P
```

Open the [Word cycle](wow-src/out/smartart.docx), select the diagram and choose **SmartArt Design → Change Colors**. Try changing **Planifier** to **Plan** in the text pane. The other three steps keep their labels.

To try your own diagram, [paste Mermaid into the browser converter](https://md2nativedocx.com/mermaid-to-word/). Conversion runs locally.
