# Privacy

SokeriMenu is designed so that your food records do not leave your device unless you explicitly send them.

## What is stored, and where

| Data | Storage | Purpose |
| --- | --- | --- |
| Saved dishes, including restaurant, ingredients, estimates and your notes | IndexedDB (`sokerimenu`, stores `dishes` and `history`) | Food library and recent analyses |
| Saved menu text, restaurant name and dish count | IndexedDB (`sokerimenu`, store `menus`) | Reopen a scanned menu without another OCR pass |
| Private notes on how a meal compared with its estimate | IndexedDB (`sokerimenu`, store `outcomes`) | The note and its sample count on the dish |
| Last 50 analyses | IndexedDB (`history`) | History page |
| Units, carbohydrate display, provider and model names | LocalStorage (`sokerimenu.preferences.v1`) | Preferences |
| Current draft dish and comparison selection | LocalStorage (same key) | Preserve work if the tab closes |
| API key | Memory only | External AI requests for this tab |

The API key is not written to LocalStorage, IndexedDB, cookies or the application bundle. A page reload clears it.

No account, profile, email address, location or device identifier is collected.

## What the app does not do

- No analytics, telemetry, crash reporting or advertising.
- No third-party fonts, icons or scripts on page load.
- No cloud backup or synchronisation.
- No cookies for tracking.
- No automatic upload of images, menu text or records.
- No server-side processing by Sokeri Labs. There is no SokeriMenu backend.

## External network requests

### 1. Static files

The app and its assets load from the same origin that hosts it (for example GitHub Pages). The service worker caches them for offline use.

### 2. OCR engine (first use only)

Local OCR uses tesseract.js with files served from the same origin as the app:

- the Tesseract worker,
- the Tesseract WebAssembly core,
- the text-recognition data for the language you choose (English or Turkish).

These files contain no menu text and no user image. OCR itself runs on your device. The browser caches the files, and Settings can prepare them for offline use. If they cannot load, OCR is unavailable but manual entry, calculations, the library and the assistant continue to work.

### 3. PDF handling

PDF text extraction and page rendering use pdf.js. Its worker is included in the application build and is loaded from the same origin.

### 4. External AI (optional, off by default)

When you configure a provider and confirm a request, data goes directly from your browser to that provider. Sokeri Labs does not receive it. What is sent:

| Action | Data sent |
| --- | --- |
| Menu extraction | The menu text produced by OCR or pasted by you |
| Food photo analysis | One compressed JPEG of the meal, plus your optional note |
| Assistant answer | Your question and a text summary of the current analysis (dish name, ingredients, weights, ranges). No image. |
| Connection test | A short fixed test prompt. No user data. |

Each external request shows a consent dialog first. Consent is not remembered between requests. Providers process the data under their own terms and retention policies.

## Your controls

- **Export** — JSON backup of all dishes, history, settings, custom foods, saved menus and outcome notes; CSV of dishes.
- **Import** — restore a JSON backup. Invalid records are skipped and reported.
- **Delete a dish** — removes it from IndexedDB immediately.
- **Delete a saved menu** — removes that menu's text and name from IndexedDB. Its dishes remain only if you saved them separately in the library.
- **Delete all app data** also removes the private comparison notes in the `outcomes` store.
- **Delete history** — removes all history entries; saved dishes stay.
- **Delete all app data** — clears IndexedDB records and local preferences from this browser.
- **Clear AI key** — removes the key from memory.
- **Clear uploaded files** — closing the page or choosing "Remove all files" drops previews; images are never persisted.

Deleting browser site data also removes SokeriMenu records. Export a backup first if you want to keep them.

## Storage failure

If IndexedDB is blocked, the app falls back to memory for the current session and shows a warning. In that mode records are lost when the tab closes. No data is sent anywhere as a fallback.

## Children and sensitive data

SokeriMenu does not knowingly collect personal data because it has no server and no accounts. Saved notes may contain personal information; they stay in your browser until you delete them or clear site data.

## Changes

This document describes version 1.0.0. Material changes to data handling will be noted in the repository and in this file.
