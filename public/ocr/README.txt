Local text recognition files for SokeriMenu.

These files are served from this folder so menu photos can be read on the
device without a network request to a third-party CDN.

- worker.min.js: tesseract.js 5.1.1 (Apache-2.0)
- tesseract-core-*.wasm.js: tesseract.js-core (Apache-2.0)
- eng.traineddata: tessdata_fast (Apache-2.0)

The browser caches these files after the first preparation or scan.
Licenses are in worker.min.js.LICENSE.txt, TESSERACT-CORE-LICENSE.txt and
TESSDATA-LICENSE.txt.
