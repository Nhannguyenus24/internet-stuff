---
name: release
description: Release Internet Stuff — pick the semver bump (major / minor / patch) from what changed, deploy to Cloudflare Pages with the new app version, then commit, tag and push to GitHub. Use whenever the user asks to deploy, release, publish, "push và deploy", "đưa lên", or otherwise ship this app; never deploy or push this project any other way.
---

# Release Internet Stuff

Every release = a new app version, deployed to Cloudflare Pages **and** committed + tagged + pushed to GitHub,
so the version shown in the app footer (`vX.Y.Z · © …`) always matches a git tag.

Only run this when the user asked to deploy / release / push. It publishes to a **public** site and a
**public** GitHub repo (`Nhannguyenus24/internet-stuff`).

## 1. Check the starting point

```bash
git status --short
git branch --show-current
git fetch origin --tags
git describe --tags --abbrev=0 --match 'v*' 2>/dev/null   # last release tag
node -p "require('./package.json').version"              # last deployed version
```

- Releases go out from `main`. If the current branch is not `main`, stop and ask the user how to proceed
  (merge into `main`, or release from this branch anyway) — don't decide for them.
- If `origin/main` has commits that aren't local, stop and tell the user; don't merge or rebase on your own.
- Never stage secrets: `.env`, `.env.local`, anything with real tokens. `git status` must not list them
  (they're gitignored); if one shows up, stop and tell the user.

## 2. Decide the bump level

Look at everything that will ship: commits since the last tag **plus** uncommitted work.

```bash
LAST=$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || echo origin/main)
git log --oneline "$LAST"..HEAD
git diff --stat "$LAST"
git status --short
```

Pick exactly one level, using the **largest** change present:

| Level | When | Example |
|---|---|---|
| `--major` (X.0.0) | Very large change: redesign of the whole UI, new URL structure, removing a whole tool group, a change that breaks saved links / settings / shared URLs | 1.4.2 → 2.0.0 |
| `--minor` (x.Y.0) | Adding, removing or changing a feature: a new tool, a new option or mode on a tool, removing a tool, changing what a tool outputs, a new language | 1.4.2 → 1.5.0 |
| `--patch` (x.y.Z) | Small change only: bug fix, wording / translation fix, colour or spacing tweak, performance, dependency bump with no visible change, docs | 1.4.2 → 1.4.3 |

Tell the user the level you picked and a one-line reason (e.g. "minor — adds the Regex Tester and UUID tools").
If it's genuinely ambiguous between two levels, or you're about to pick `--major`, ask the user first.

## 3. Deploy with the new version

```bash
npm run deploy -- --minor      # or --major / --patch, as decided
```

`scripts/deploy.mjs` builds with `APP_VERSION=<next>` (type-check + Vite build + prerender), uploads `dist/`
to the production branch of the `internet-stuff` Pages project, and **only after a successful upload** writes
the new version into `package.json` / `package-lock.json`. If it fails, nothing is bumped: fix the cause, then
rerun the same command. Don't edit the version by hand.

Optional before a big release: `npm run deploy -- --minor --dry-run` builds as the next version without deploying.

## 4. Commit, tag, push

After the deploy succeeded (`package.json` now holds the new version, call it `X.Y.Z`):

```bash
git add -A
git status --short            # re-check: no secrets, no stray files
git commit -m "Release vX.Y.Z: <short summary>

<bullet list of what changed>

<attribution trailer from the system reminder, if any>"
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin main
git push origin vX.Y.Z
```

- One commit per release that includes the version bump. If the work was already committed in smaller
  commits, just commit the version bump (`Release vX.Y.Z`) on top.
- Never force-push, never rewrite pushed history, never `git reset --hard`.

## 5. Verify and report

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://internet-stuff.pages.dev/en/
```

Then load the live site (e.g. headless Chrome) and confirm the footer reads `vX.Y.Z`. Report to the user in
Vietnamese: the version and bump level with the reason, the live URL, the commit + tag pushed, and anything
that failed or was skipped.
