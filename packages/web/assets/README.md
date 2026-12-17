# Site assets

`og-image.png` (1200 × 630) is the picture shown when a link to the site is shared (LinkedIn, Slack,
Discord…), named by the page's `og:image`. It is a screenshot of the top of the page itself, in English,
taken in a 1200 × 630 viewport. Retake it when the hero section (`src/index.html`, `src/styles.css`)
changes visibly: build and serve `dist/`, then capture that viewport with any browser's device toolbar.

`fonts/` holds the site's fonts and their license (`OFL.txt`): IBM Plex Sans, Plex Sans Arabic and Plex Mono, cut
into one WOFF2 per script and renamed "md2n" as the license asks. They are made by `scripts/build-fonts.py`
(Python with fontTools and brotli), never by hand; rerun it when the site's text gains a script or a character
it reports missing. `src/styles.css` names each file with the same `unicode-range` as the script.
