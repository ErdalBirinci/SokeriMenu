# Contributing to SokeriMenu

Thank you for helping. This project serves people who make daily treatment decisions, so correctness and clear language matter more than feature count.

## Ground rules

1. **Never add insulin dosing, correction, timing or treatment advice.** Not in copy, examples, prompts or tests.
2. **Never present an estimate as a measured value.** Keep ranges, confidence and missing information visible.
3. **Local first.** Do not add a required server, account, analytics or tracker.
4. **AI stays optional.** No AI request may happen without an explicit user action and a consent dialog.
5. **Do not invent data.** No fabricated portion sizes, allergens or nutrient values.

## Setup

```bash
npm install
npm run dev
```

Before you open a pull request:

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e   # first run: npx playwright install chromium
npm run build
```

## Code conventions

- TypeScript strict mode. No `any`.
- Calculation logic belongs in `src/engines/` and must be independent of React and AI providers.
- Keep nutrient values nullable. Missing data is `null`, never `0`.
- Every new calculation or convention gets unit tests near the engine.
- UI text goes through `t()` and exists in `src/i18n/en.ts`, `fi.ts` and `tr.ts`.
- Prefer existing components and CSS classes over new dependencies.

## Adding a language

1. Copy `src/i18n/en.ts` and translate every value.
2. Add the language to `Language` in `src/types/index.ts`.
3. Register the dictionary and locale in `src/i18n/index.ts`.
4. Add the language name to `LANGUAGE_NAMES`.
5. Map the OCR language in `src/services/ocr/ocrService.ts`.
6. Type-check: a missing key is a compile error.

Do not translate medical terms mechanically. Check how each term is used by clinicians in that language.

## Adding a nutrition reference

Add an entry to `src/data/ingredients.ts` with:

- approximate values per 100 g,
- an explicit carbohydrate basis (`total` or `available`),
- aliases that help text matching,
- optional restaurant uses, hidden carbohydrate notes and a common allergen.

Keep values plausible averages and cite the kind of source in the reference table header. Do not add a value you cannot support.

## Pull request checklist

- [ ] The change is limited to the request.
- [ ] Type check, lint, unit tests, build and relevant end-to-end tests pass.
- [ ] New user-visible text exists in all three languages.
- [ ] No new external request without documentation in PRIVACY.md and README.md.
- [ ] No insulin or treatment advice anywhere.
- [ ] Missing data still displays as unavailable.
- [ ] Accessibility: labels, keyboard use, focus states, contrast.

## Medical safety review

Changes to prompts, assistant copy, disclaimers or confidence bands need an explicit note in the pull request explaining why they remain conservative. When in doubt, widen the range and say less.

## Licence

Contributions are accepted under the MIT License.
