# Rabatz

Brutal clone handball in a neon city, for adults. One player against the computer, or two phones. Phones upright.

## Verify every change

    npm ci
    npm test

## Rules

- `docs/architecture.md` is the contract between the parts. Change it together with the code.
- `src/sim` has no DOM, no `Math.random` and no clock. The same seed gives the same match.
- A new feature needs a test. A bug fix needs a test that fails before the fix.
- Rabatz is an original game. Names, places, figures, signs, rules and music are our own.
- Violence is over the top and hits clones in armour only.
- No fast full-screen flashing. "Reduced motion" switches off shaking and flying parts.
- Everything that comes from the other phone or from a QR code is checked before use.
- Every text needs German and English in `src/shared/i18n.js`. Short words.
- No servers, no remote resources, no ads, no tracking, no accounts.
- Raise the version for every release: `npm version minor --no-git-tag-version`. Both phones need the same version.
- `dist/` is generated. three.js stays at r128, the code uses its old colour handling.
- Documentation, comments and commit messages are in English. Commits may credit Claude, but never contain session links.
