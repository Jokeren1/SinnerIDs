# Migrating to the new ID layout

This moves every ID into its own folder with fixed file names, replaces `data.ts` and the
`SkillData/*.ts` files with one small JSON file per sinner, and adds a checker that catches
missing files and wrong capitalisation. The site looks and behaves the same afterwards.

It was generated from the exact `src` you sent. If you have changed `data.ts` or a SkillData
file since then, see "If your data changed" at the bottom.

## Steps

1. **Make a safety net.** Commit what you have, ideally on a new branch (`git checkout -b reorganize`).
2. **Copy this package over your repo.** Merge the folders when asked. It adds `scripts/`,
   `migration/`, `src/loader.*`, `IDs/sinners.json` and an `ids.json` in each sinner folder, and it
   replaces `src/main.ts`, `src/type.ts` and their compiled `.js` files.
3. **Preview, then move the files** (run from the repo root; needs Node, which you already have):
   ```
   node scripts/apply-moves.mjs --dry-run
   node scripts/apply-moves.mjs
   ```
   It checks everything first and stops without changing anything if something is off.
4. **Delete the old data files**, which are no longer used: `src/data.ts`, `src/data.js`,
   `src/data.js.map` and the whole `src/SkillData/` folder (`src/dist/` can go too if you don't use it).
5. **Rebuild and check:**
   ```
   npx tsc
   node scripts/check.mjs
   ```
   The checker should end with "All good". Then open the site through your usual local server.
   (The site now fetches its data from the JSON files, so it must be served, not opened as a file.)

Optional: add these to `scripts` in `package.json` so you can type `npm run check`:
`"build": "tsc"`, `"check": "node scripts/check.mjs"`.

## Undo

`node scripts/apply-moves.mjs --reverse` puts every file back exactly where it was. Keep
`migration/moves.json` until you're happy, since undo uses it. Then restore the old `src` files from git.
Once you are happy you can delete the `migration/` folder.

## What changed that you can see

- Ryōshū is now spelled the same everywhere. The main menu and ID menu used to say "Ryoshu" while the
  viewer said "Ryōshū". Change `name` in `IDs/sinners.json` if you prefer the other spelling.
- Placeholder files moved from `Concept/` to `IDs/_placeholders/` (your three mockup images stay in `Concept/`).
- One icon is shared between Yi Sang's Fell and Ryōshū's N Corp IDs, so it now exists as a copy in each folder.

## If your data changed

Before step 3, run `node migration/generate.mjs` (it reads the old `src/data.js`, so compile first
with `npx tsc` while `data.ts` still exists). It rewrites `migration/moves.json` and all the `ids.json`
files. Do this before editing any `ids.json` by hand, because it overwrites them.
