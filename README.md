# SokeriMenu

**Understand your food before your first bite.**

SokeriMenu is a local-first web app that helps people living with type 1 diabetes read restaurant menus, identify ingredients, estimate a carbohydrate range and compare dishes. It is an educational food tool, not a medical device.

Part of the [Sokeri Labs](https://erdalbirinci.github.io/SokeriLabs/) family. MIT licensed.

![SokeriMenu dashboard](docs/screenshots/dashboard.png)

## Why it exists

A menu rarely states portion weights, sauces or added sugar. SokeriMenu makes those gaps visible instead of hiding them behind one confident number. Every estimate shows a range, a confidence level and the information that is missing.

## Features

- **Menu scanner** — camera, multiple images or a PDF. Local OCR extracts text, then a deterministic parser finds sections, dishes, prices and descriptions. Scanned PDF pages are rendered locally and read by OCR.
- **Turkish menu text recognition** — bundled Turkish OCR data and Turkish section headers such as Başlangıçlar and Ana Yemekler. The interface stays English and dish names are never translated.
- **Food photo analyser** — optional external AI separates visible components and returns ranges. Every component can be corrected. Photos are never sent without confirmation.
- **Manual entry** — search a local reference table, enter grams, servings and custom values. All arithmetic is deterministic and local.
- **Portion adjuster** — half, standard, double, grams or a custom factor. Values recalculate immediately, with a note that proportional scaling is an assumption.
- **Comparison** — up to four dishes side by side, per serving or per 100 g, with neutral sorting by carbohydrate, protein, energy or fibre. Nothing is ranked as medically safer.
- **Meal view** — combine up to eight dishes into one carbohydrate range and one confidence. Missing values are never counted as zero, and every dish stays visible.
- **Food library** — saved dishes, restaurant names, notes, tags, favourites, reuse and corrections. JSON and CSV export, JSON import, per-record and full deletion.
- **Estimate versus outcome** — a private note after a meal (more, about the same or less carbohydrate than the estimate), summarised only after three notes with the sample size and a plain caveat.
- **Shared comparisons** — a link that carries dish names, carbohydrate ranges and confidence only. No photos, no notes, no health data.
- **Saved menus** — keep the recognised text of a restaurant menu on this device, reopen it to rebuild the same dishes without another OCR pass, and delete it per record.
- **Question card** — a printable English or Turkish card of seven questions a menu rarely answers, with the reason each one matters.
- **Custom foods** — add your own per-100 g values with a source name, URL and date. They appear in the ingredient search.
- **Printable summary** — print an analysis or a meal with its ranges, confidence and assumptions.
- **Plate handoff** — download the meal's carbohydrate range as a small JSON file for SokeriPlate. The range stays a range and nothing is uploaded.
- **Ingredient intelligence** — reference values plus common restaurant uses, hidden carbohydrate notes and explicit allergen labels.
- **Local assistant** — answers about the current dish from local rules. External AI answers are optional, text-only and require a fresh consent for every request.
- **Privacy controls** — no account, no server, no analytics, no trackers. API keys live in memory only.
- **English interface** — clear, plain English throughout. Metric units by default; imperial display optional.
- **PWA and offline** — installable, with an offline shell, local text recognition files and a notice when a new version is ready. Local records stay available offline.
- **Data safety** — a local backup reminder after a few days without an export. The JSON backup carries saved dishes, history, custom foods, the saved-menu shelf and the outcome notes.

![Analysis view](docs/screenshots/analysis.png)

## Screenshots

| Menu scanner | Comparison | Meal total | Mobile |
| --- | --- | --- | --- |
| ![Scanner](docs/screenshots/scanner.png) | ![Comparison](docs/screenshots/comparison.png) | ![Meal total](docs/screenshots/meal.png) | ![Mobile](docs/screenshots/mobile-dashboard.png) |

## Landing page

A standalone product page is included at `public/landing.html` and is copied to `/landing.html` in the production build. Start a development or preview server, then open:

```text
http://127.0.0.1:5173/landing.html
```

On GitHub Pages it is available at `/SokeriMenu/landing.html`. The page links into the app with relative URLs and uses real app screenshots. Fraunces and Manrope are bundled locally in `public/landing/fonts/` under the SIL Open Font License; the licence texts are in `public/landing/fonts/LICENSES.txt`.

![SokeriMenu landing page](docs/screenshots/landing.jpg)

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A modern browser with IndexedDB and WebAssembly support

## Install and develop

```bash
npm install
npm run dev
```

Open the printed local URL. Data is stored in this browser only.

```bash
npm run typecheck   # TypeScript, no emit
npm run lint        # ESLint
npm test            # Vitest unit tests
npm run test:e2e    # Playwright end-to-end tests
```

For end-to-end tests, install the browser once:

```bash
npx playwright install chromium
npm run test:e2e
```

## Build and preview

```bash
npm run build
npm run preview
```

The production build is written to `dist/`.

For a GitHub Pages project site, set the base path:

```bash
SITE_BASE=/SokeriMenu/ npm run build
```

`GITHUB_ACTIONS=true` also selects `/SokeriMenu/` automatically.

## Deployment to GitHub Pages

Target URL: <https://erdalbirinci.github.io/SokeriMenu/>

1. Push the repository to GitHub.
2. In **Settings → Pages**, set the source to **GitHub Actions**.
3. Push to `main`. The workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) installs dependencies, type-checks, lints, runs unit tests, builds and deploys.

Routing uses `HashRouter` (`/#/scan`, `/#/results`). This makes every route load correctly from a static host without server rewrites. Assets are loaded from the configured base path.

`dist/` is a static site. No server, database or environment secrets are needed.

## AI provider setup (optional)

SokeriMenu works without AI. To enable external AI:

1. Open **Settings → External AI**.
2. Choose **OpenAI**, **Google Gemini** or an **OpenAI-compatible endpoint**.
3. Enter a model name and, for compatible endpoints, the base URL.
4. Paste your API key and choose **Save**. The key stays in memory for the current tab only.
5. Each request shows a consent dialog listing exactly what will be sent.

Provider requests go directly from your browser to the provider:

| Provider | Endpoint |
| --- | --- |
| OpenAI | `https://api.openai.com/v1/chat/completions` |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` |
| OpenAI-compatible | `{your base URL}/chat/completions` |

Notes:

- The provider must accept browser requests (CORS). Some providers require you to allow the browser origin on the key.
- Keys are never written to localStorage, IndexedDB or the bundle.
- A browser app with your own key cannot protect against malicious browser extensions, a compromised device or provider-side retention. See [SECURITY.md](SECURITY.md).
- AI responses are validated before use. Invalid responses are rejected, not displayed as facts.
- The assistant output is filtered for insulin dosing language and refuses dosing questions.

## Privacy architecture

- **No account and no backend.** There is nothing to sign in to.
- **IndexedDB** stores saved dishes, analysis history and saved menu text.
- **LocalStorage** stores preferences, the current draft and comparison IDs.
- **No analytics, advertising or tracking.** No third-party fonts.
- **Local processing first.** Image compression, cropping, PDF text extraction, OCR, parsing and all calculations run in the browser.
- **External AI is explicit.** A consent dialog precedes every request. Images are only sent from the photo analyser, never from the assistant.
- **User-controlled data.** Export JSON, export CSV, delete one record or delete everything.

Full request list and retention details: [PRIVACY.md](PRIVACY.md).

## Carbohydrate conventions

The reference table stores whether a carbohydrate value is total (includes fibre) or available (excludes fibre). The analysis engine:

- never adds fibre twice,
- marks mixed bases as unknown instead of guessing,
- shows missing values as unavailable, never as zero,
- keeps decimal precision internally and rounds ranges outward for display.

US/ANZ style labels use available carbohydrate; EU/UK style labels use total carbohydrate. Change the display in **Settings → Carbohydrate display**.

Ranges use fixed uncertainty bands:

| Confidence | Band |
| --- | --- |
| High | ±10 % |
| Medium | ±20 % |
| Low | ±35 % |

These bands are product decisions for transparency, not measured error rates.

## Medical disclaimer

SokeriMenu provides educational food information and approximate nutritional estimates. It is not a medical device, diagnostic tool, insulin calculator, or substitute for professional medical advice. Nutritional values may differ from actual restaurant recipes and portion sizes. Always verify important food information when accuracy matters.

The app never calculates or suggests insulin doses, ratios, correction doses, bolus timing, blood glucose predictions or treatment changes.

## Known limitations

- Reference values are approximate averages for typical foods, including common Turkish dishes, not restaurant-specific analysis.
- OCR accuracy depends on photo quality, lighting and menu layout. Every extracted dish can be edited.
- Turkish OCR reads the menu text. Food values still come from the English reference table, so a Turkish dish the table does not know stays marked as missing information.
- Menu OCR needs the local text-recognition files. The app ships them and Settings can prepare them for offline use. Without them, OCR is unavailable, but manual entry works.
- Photo analysis cannot reveal exact weight, hidden oils, sugar, recipe proportions or cooking methods. The UI says so next to the result.
- External AI availability depends on the provider, your key, CORS and your connection.
- Data is per browser profile. Export a JSON backup before clearing browser data or switching devices.
- Not validated against laboratory analysis. Do not use it as the only source for treatment decisions.
- GitHub Pages cannot set custom response headers (for example a strict CSP). The app avoids `innerHTML` for all user and AI content.

## Project structure

```
src/
  components/     layout, common, upload, food, analysis, nutrition
  pages/          Dashboard, MenuScanner, FoodAnalyzer, ManualAnalyzer,
                  AnalysisResults, MealComparison, MealBuilder, Favorites,
                  History, Settings, Assistant, Ingredients
  engines/        carbohydrateEngine, nutritionEngine, portionEngine,
                  confidenceEngine, units, analysisEngine, mealEngine
                  (+ unit tests)
  services/       ai, ocr, pdf, image, menu, nutrition, food, storage, assistant
  data/           ingredient reference table, demo data
  i18n/           English dictionary and translator
  styles/         design tokens and the full stylesheet
  types/          shared domain types
e2e/              Playwright journeys
docs/screenshots/ README images
public/landing.html standalone product landing page
public/landing/   landing styles, scripts, fonts and screenshots
public/ocr/       local tesseract worker, core and English language file
```

Calculation code is independent of React and of any AI provider. AI identifies and suggests; the engine calculates.

## Testing

- 56 unit tests cover nutrient maths, carbohydrate ranges, portion scaling, ingredient aggregation, confidence classification, unit conversions, menu parsing, AI response validation, carbohydrate conventions, meal totals, custom-food allergens and assistant safety.
- 11 Playwright tests cover manual entry, portion scaling, saving and reload, comparison, the meal view, menu text parsing, OCR from a generated menu image, PDF text extraction, custom foods, local assistant answers, JSON backup export/import, full data deletion and offline navigation.
- Pull requests run the type check, lint, unit tests, the Playwright journeys and a production build in GitHub Actions.
- OCR uses the worker, core and English language file in `public/ocr`. The browser caches them after the first preparation or scan, and Settings can prepare them for offline use. No image or text leaves the device.

Regenerate README screenshots from a running preview:

```bash
npm run build
npm run preview -- --port 4174
node scripts/screenshots.mjs http://127.0.0.1:4174
```

## Contributing and licence

Read [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).

MIT License © 2026 Erdal Birinci. See [LICENSE](LICENSE).
