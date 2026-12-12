---
name: release
description: Release Internet Stuff — commit with the right semver bump marker (major / minor / patch) and push to main; the GitHub Actions pipeline then deploys to Cloudflare Pages and tags vX.Y.Z. Use whenever the user asks to deploy, release, publish, "push và deploy", "đưa lên", or otherwise ship this app; never deploy or push this project any other way.
---

# Release Internet Stuff

Shipping = pushing to `main`. The pipeline `.github/workflows/deploy.yml` then:
works out the next version from the latest `vX.Y.Z` tag + the commit messages (`scripts/version.mjs`),
builds with it, deploys `dist/` to the `internet-stuff` Cloudflare Pages production branch, and pushes the tag.
So the footer version (`vX.Y.Z · © …`) always matches a git tag. **Don't tag or bump versions by hand.**

Only run this when the user asked to deploy / release / push. It publishes to a **public** site and a
**public** GitHub repo (`Nhannguyenus24/internet-stuff`).

## 1. Check the starting point

```bash
git status --short
git branch --show-current
git fetch origin --tags
git status -sb | head -1                     # ahead/behind origin/main
node scripts/version.mjs                      # last tag, commits since, what auto would pick
```

- Releases go out from `main`. If the current branch is not `main`, stop and ask the user how to proceed.
- If `origin/main` has commits that aren't local, stop and tell the user; don't merge or rebase on your own.
- Never stage secrets: `.env`, `.env.local`, anything with real tokens. If one shows up in `git status`, stop.
- A pipeline run already in progress? `gh run list --workflow=deploy.yml --limit 3`. It's fine to push —
  runs queue (concurrency group) — but mention it.

## 2. Decide the bump level

Look at everything that will ship: commits since the last tag plus uncommitted work
(`git log --oneline $(git describe --tags --abbrev=0 --match 'v*')..HEAD`, `git status --short`, `git diff --stat`).

| Level | When | Marker in the commit message |
|---|---|---|
| major (X.0.0) | Very large change: whole-UI redesign, new URL structure, removing a whole tool group, breaking saved links / settings | `[major]` |
| minor (x.Y.0) | Adding, removing or changing a feature: new tool, new option or mode, removing a tool, changed output, new language | `[minor]` |
| patch (x.y.Z) | Small change only: bug fix, wording / translation, colour or spacing, performance, docs | none needed (`[patch]` optional) |

The pipeline takes the **highest** marker among all commits since the last tag, reading **only the subject line**
(`feat:` also counts as minor, `type!:` as major, plus a body line starting with `BREAKING CHANGE:`). Put the marker
in the subject; never start a body line with `BREAKING CHANGE:` unless you mean major. Tell the user the level and a one-line reason. If it's ambiguous
between two levels, or you're about to pick major, ask first.

If earlier unreleased commits already carry a marker that's higher than you want, say so — the pipeline will
use it; the only override is pushing with `[skip ci]` and then running the workflow by hand with a level
(`gh workflow run deploy.yml -f level=patch`).

## 3. Commit and push

```bash
git add -A
git status --short            # re-check: no secrets, no stray files
git commit -m "<summary> [minor]

<bullet list of what changed>

<attribution trailer from the system reminder, if any>"
git push origin main
```

Never force-push, never rewrite pushed history, never `git reset --hard`, never create `v*` tags yourself.
Changes touching only `*.md`, `docs/` or `.claude/` don't trigger a deploy (by design).

## 4. Watch the pipeline and verify

```bash
gh run list --workflow=deploy.yml --limit 1
gh run watch <run-id> --exit-status       # or poll `gh run view <run-id>`
git fetch --tags && git describe --tags --abbrev=0
curl -s -o /dev/null -w "%{http_code}\n" https://internet-stuff.pages.dev/en/
```

Then load the live site (e.g. headless Chrome) and confirm the footer reads the new `vX.Y.Z`.
If the run failed, show the failing step's log (`gh run view <id> --log-failed`), fix, and push again —
a failed run creates no tag, so no number is skipped.

Report to the user in Vietnamese: the version and level with the reason, the live URL, the commit pushed,
the pipeline result, and anything that failed or was skipped.

## Fallback (pipeline unavailable)

`npm run deploy -- --<level>` deploys from this machine using the same version logic and creates the tag
locally; then push the commit with `[skip ci]` and `git push origin vX.Y.Z`. Only use this if the user agrees.
