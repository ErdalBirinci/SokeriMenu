# Security

## Reporting a vulnerability

Do not open a public issue for a security problem. Contact the maintainer through the repository's private security advisory feature or the contact details on the Sokeri Labs portfolio.

Include:

- affected version or commit,
- steps to reproduce,
- impact, for example data exposure or key leakage,
- any suggested fix.

You can expect an initial reply within a reasonable time. This is a volunteer project, so no formal SLA is offered.

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x | Yes |

## Security model

SokeriMenu is a static browser application. It has:

- no backend and no database,
- no accounts or sessions,
- no server-side secrets,
- no analytics or third-party scripts.

### API keys

When external AI is enabled, you supply your own key. The key:

- is held in React memory for the current tab,
- is never written to LocalStorage, IndexedDB or cookies,
- is never included in builds or logs,
- can be cleared from Settings at any time.

### Limits of a browser-only key

A key used in a browser page can be read by:

- malicious or over-privileged browser extensions,
- anyone with access to the unlocked device or browser developer tools,
- injected code if the hosting origin is compromised.

This architecture cannot protect against those threats. Use a key with a spending limit, restrict it where the provider allows origin restrictions, and revoke it when it is no longer needed. Do not use a shared production key.

### External provider requests

Data is sent directly from the browser to the provider you choose. Sokeri Labs does not proxy it. The provider's own security and retention policy applies. Consent is requested for every external request, and the assistant never sends images.

### AI output handling

- AI responses are parsed as JSON and validated. Out-of-range or malformed values are rejected.
- Model output is rendered as text, never as HTML.
- The assistant answer is filtered for insulin dosing language and refused when detected.
- No AI output is used as a verified nutrition value.

### Local data

- Records live in IndexedDB and preferences in LocalStorage on this origin.
- Any script running on the same origin can read them. This is inherent to a static site without a backend.
- The app does not use `dangerouslySetInnerHTML`.
- Imported JSON is validated. Unknown or malformed records are skipped.

### Service worker

The service worker caches same-origin static files only. It does not intercept or cache requests to AI providers, which are on other origins. It is served from the deployment origin and updates when the cache version changes.

## Hardening recommendations

- Host on HTTPS (GitHub Pages does this).
- Use a dedicated AI key with a low spending limit.
- Clear the key and delete local data on shared devices.
- Keep your browser and extensions up to date.

## Out of scope

- Attacks that require a compromised device, browser or extension.
- Provider outages, pricing or policy changes.
- Accuracy of nutritional estimates. This is a product and safety issue, documented in README.md.
- GitHub Pages platform vulnerabilities.
