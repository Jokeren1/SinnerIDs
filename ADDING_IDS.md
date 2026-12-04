# Adding and editing IDs

## Layout

```
IDs/
  sinners.json                  the 12 sinners: folder name + display name (menu order)
  _placeholders/                shared stand-in art/portrait/voice/icon for unfinished IDs
  YiSang/
    ids.json                    text data for every Yi Sang ID (name, rarity, quotes, skill names)
    lcb/                        one folder per ID; the folder name is the ID's "slug"
      art-max.webp   portrait-max.jpg   voice-max.ogg
      art-base.webp  portrait-base.jpg  voice-base.ogg      (pre-uptie, optional)
      skills/
        skill1.webp  skill2.webp  skill3.webp  defense.webp
```

File paths are never written in the JSON. They are built from the sinner folder, the slug and these
fixed names, so you can't mistype one. Default formats: art `.webp`, portrait `.jpg`, voice `.ogg`, icons `.webp`.

## Add a new ID

1. Make the folder `IDs/<Sinner>/<slug>/` (lowercase letters, numbers and hyphens, e.g. `noir`).
2. Drop in `art-max.webp`, `portrait-max.jpg`, `voice-max.ogg` and a `skills/` folder with one icon per skill.
3. Add a record to that sinner's `ids.json`:
   ```json
   {
     "slug": "noir",
     "name": "The ID's Full Name",
     "rarity": 3,
     "max": { "quote": "What they say." },
     "skills": [
       { "slot": "skill1", "name": "First Skill" },
       { "slot": "skill2", "name": "Second Skill" },
       { "slot": "skill3", "name": "Third Skill" },
       { "slot": "defense", "name": "Guard" }
     ]
   }
   ```
4. Run `node scripts/check.mjs`. It lists any missing file, wrong capitalisation, duplicate slug and so on.

Records appear in the ID list in the order they are written (that's the "Default order").

## Record fields

| field | notes |
|---|---|
| `slug` | folder name, unique within the sinner |
| `name` | display name |
| `rarity` | `1`, `2` or `3` (shown as Ø, ØØ, ØØØ) |
| `max` | the fully upgraded version: `quote` plus optional format overrides below |
| `base` | optional pre-uptie version, same shape as `max` (see below) |
| `skills` | in display order. `slot` names the icon file; `defense...` slots are shown under Defense |
| `released` | optional, `"2024-03-28"`. Unused by the UI so far; ready for a release-order sort |
| `passives` | optional, `[{ "name": "…", "text": "…" }]`. Unused by the UI so far |

### Only when a file isn't in the default format

`max`/`base`: `"artExt": "png"`, `"portraitExt": "png"`, `"voiceExt": "wav"`.
A skill: `"ext": "png"`. If a skill shares another skill's icon file, `"icon": "skill3"` (the file name without extension).

### Unfinished IDs

`"placeholder": true` on `max` uses the shared placeholder art, portrait and voiceline. On a skill, it uses the placeholder icon.
Remove the flag once the real files are in.

## Adding the pre-uptie version of an ID

1. Add `art-base.webp`, `portrait-base.jpg` and `voice-base.ogg` to the ID's folder.
2. Add `"base": { "quote": "The pre-uptie quote." }` next to `max`.

The skill icons are shared by both versions. The site shows `max` for now; `main.ts` already has a
`currentUptie` setting (`"max"` or `"base"`) ready for a toggle button.

## Check

`node scripts/check.mjs` (or `npm run check` if you added the script). It also warns about files nothing uses,
for example `art-base.webp` with no `base` record.
