# Contributing

Bug fixes, translations and small useful tools are welcome. Issues and pull requests can be in Vietnamese or English.
For a large change, open an issue first so nobody's work is wasted.

## Setup

Node version is in `.nvmrc`.

```bash
npm ci
npm run dev
```

No keys are needed. `.env.example` lists the optional ones.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Make one change per pull request.
3. Run the same checks as CI:

```bash
npm run check                    # types, lint, translations, unit tests
npm run build && npm run smoke   # opens every tool in Chrome with the network blocked
```

4. Open the pull request against `main`. CI must be green. A first-time contributor's run waits for the owner to approve it.

Only the repo owner can merge. Merging to `main` deploys the public site, so expect questions before that happens.

## Rules the checks enforce

- **Text**: the Vietnamese source string is the key, written literally as `t('…')`. Every key needs an entry in all 9 files
  in `src/i18n/locales/`. Machine translation is fine; say so in the pull request.
- **New tool**: follow [Add your own tool](README.md#add-your-own-tool). Its path and id must be unique, it needs a section
  in `docs/tools/<group>.md`, and the tool count in `README.md` and `docs/tools/README.md` goes up.
- **Dependencies**: new packages with known high-severity vulnerabilities are rejected.

## Rules people check

- **Privacy comes first.** Process data in the browser whenever possible. Anything that sends user input elsewhere needs
  `online: true` and a clear note on the page. No new trackers.
- Prefer a few lines of code to a new dependency, and check the licence of any you add.
- Put calculations in plain `.ts` files and test them in `tests/`.

## Versions

The version comes from commit subjects: `[minor]` or `feat:` for features, `[major]` for breaking changes, anything else is
a patch. The owner sets this when merging; never create `v*` tags.

## Licence

The project is under the [GNU AGPL v3 or later](LICENSE). By opening a pull request you agree to publish your contribution
under the same licence.
