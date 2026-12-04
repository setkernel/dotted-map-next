# AGENTS.md

What anyone, person or coding agent, needs to know to work in **this** repository.
`CLAUDE.md` only points here. Org-wide rules (tracking work on the board, when to stop and ask,
secrets, branches and commits, the end-of-run report) come from setkernel's central agent setup
(https://github.com/setkernel/hq/blob/main/docs/repo-standard.md); don't repeat them here.

## What this repo is
`@setkernel/dotted-map-next`: a JavaScript library that generates SVG maps filled with dots or
hexagons (world or per-country), a maintained fork of `dotted-map`. Published to npm and GitHub
Packages. See `README.md` for the API and `CHANGELOG.md` for history.

## Commands
```sh
# install:    npm ci                  (develop on Node 26, see .nvmrc; the package needs 22.12+; CI tests 22.x, 24.x and 26.x)
# dev:        npm run dev             (reruns tsup when src/ changes)
# format:     npm run format:check    (prettier on src/**/*.ts and the root *.ts/*.mts; npm run format to fix)
# lint:       npm run lint            (ESLint, eslint.config.mjs)
# typecheck:  npm run typecheck       (tsc --noEmit)
# test:       npm test                (Vitest, test/**/*.test.ts; test:all, test:enhanced and test:vitest are the same run)
# coverage:   npm run test:vitest:coverage   (fails below 95% statements, branches, functions or lines)
# build:      npm run build           (tsup: index.js/.mjs, without-countries.js/.mjs and their .d.ts/.d.mts)
# smoke:      npm run smoke           (packs the package, installs it in a temp project, imports and requires both entries, checks the types)
# size:       npm run size            (after build: fails when a built file's gzip grows over 10% past size-baseline.json)
# numbers:    node scripts/measure.mjs   (after build: writes docs/numbers.md, the only numbers the README and site quote; needs the npm registry)
# site:       npm run site            (after build: builds the site into _site/)
```
CI (`.github/workflows/ci.yml`) runs, on Node 22, 24 and 26: `npm ci`, format:check, lint,
typecheck, test:vitest:coverage, build, smoke and size. `dependencies.yml` runs `npm audit`
weekly.

## Deploy
No app deploy; this is an npm package. Releases go out only through the
"Release & Publish Package" workflow (`.github/workflows/release-and-publish.yml`,
`workflow_dispatch`, owner only), which bumps the version, tags, creates the GitHub release and
publishes to npm and GitHub Packages. It runs only from the default branch or a release tag, and
the npm publish job waits for Raghav's approval in the `npm` environment. npm uses trusted publishing (OIDC) and GitHub Packages the built-in `GITHUB_TOKEN`, so
there are no publish secrets (and nothing in Infisical). Never `npm publish` by hand.

## Layout
- `src/`: library source in TypeScript. `with-countries.ts` is the main entry, `without-countries.ts`
  the light one, `projection.ts` the Web Mercator maths, `countries.ts` the encoder for the outlines
  and `countries.geo.json` the map data. The published types are generated from it.
- `test/`: Vitest tests (`*.test.ts`) and `__snapshots__/`.
- `scripts/`: `smoke-pack.mjs`, `check-size.mjs`, `measure.mjs` (writes `docs/numbers.md`),
  `render-gallery.mjs` (writes `images/`), `render-candidates.mjs` (writes `docs/design/renders/`),
  `build-site.mjs`; `fonts/` holds the pinned font and fontconfig for the renders.
- `site/`: the dotted-world-map.com page, built by `npm run site` and deployed by `pages.yml`.
- `docs/`: `numbers.md` (generated), `design/options-2.0.md` (the 2.0 option set) and its renders.
- `tsup.config.ts`, `tsconfig.json`, `vitest.config.mts`, `eslint.config.mjs`, `size-baseline.json`.
- `.github/workflows/`: `ci.yml`, `pages.yml` (site), `dependencies.yml` (weekly audit) and
  `release-and-publish.yml`; `.github/dependabot.yml`.
- `.github/WORKFLOWS.md`, `.github/WORKFLOW_DIAGRAM.md`, `.github/ACTION_STANDARDS.md`: CI/release docs

## Traps and don't-touch
- The build writes to the repository root: `index.js`, `index.mjs`, `without-countries.js`,
  `without-countries.mjs` and their `.d.ts`/`.d.mts` are build output (git-ignored); edit `src/`.
  `package.json` `main`/`exports` point at them, so build before `smoke`, `size`, the scripts or
  anything that imports the package. Never set `clean` in `tsup.config.ts`: with `outDir: '.'` it
  would delete the repository.
- `src/countries.geo.json` is large map data; do not reformat or hand-edit it. tsup ships it encoded
  by `src/countries.ts`, not as JSON.
- Generated files: `docs/numbers.md`, `images/*.svg` and `docs/design/renders/*.svg`. Re-run their
  script instead of editing them. `.gitignore` ignores `*.svg`, so add a new one with `git add -f`.
- A number in the README or on the site comes from `docs/numbers.md`; run `node scripts/measure.mjs`
  again when a change moves it.
- `size-baseline.json` changes only when a size change is meant: copy the gzip column of `npm run size`.
- `package.json` `version` is bumped by the release workflow, not by hand.
- `release-and-publish.yml` publishes to npm; change it only with the owner.
- This repository is public: workflows run on GitHub-hosted runners (`ubuntu-latest`), never a
  self-hosted runner. Actions are pinned to a full commit SHA with the version in a comment.
