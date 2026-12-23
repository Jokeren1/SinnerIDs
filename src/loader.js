// Turns the JSON data (IDs/sinners.json + IDs/<Sinner>/ids.json) into the objects the UI uses.
// All file paths are built here from a fixed convention, so the JSON never contains a path:
//
//   IDs/<Sinner>/<slug>/art-max.webp      art-base.webp
//                       portrait-max.jpg  portrait-base.jpg
//                       voice-max.ogg     voice-base.ogg
//                       skills/<slot>.webp
//
// This file has no browser-only code, so scripts/check.mjs can reuse it.
export const IDS_ROOT = "IDs";
export const PLACEHOLDERS = {
    art: `${IDS_ROOT}/_placeholders/art.png`,
    portrait: `${IDS_ROOT}/_placeholders/portrait.png`,
    voice: `${IDS_ROOT}/_placeholders/voice.mp3`,
    skill: `${IDS_ROOT}/_placeholders/skill.png`,
};
const RARITY = { 1: "Ø", 2: "ØØ", 3: "ØØØ" };
export function idFolder(sinnerFolder, slug) {
    return `${IDS_ROOT}/${sinnerFolder}/${slug}`;
}
function buildLook(sinnerFolder, slug, key, rec) {
    if (rec.placeholder) {
        return { quote: rec.quote, image: PLACEHOLDERS.art, portrait: PLACEHOLDERS.portrait, voiceline: PLACEHOLDERS.voice };
    }
    const dir = idFolder(sinnerFolder, slug);
    return {
        quote: rec.quote,
        image: `${dir}/art-${key}.${rec.artExt ?? "webp"}`,
        portrait: `${dir}/portrait-${key}.${rec.portraitExt ?? "jpg"}`,
        voiceline: `${dir}/voice-${key}.${rec.voiceExt ?? "ogg"}`,
    };
}
function kindOf(slot) {
    if (slot.startsWith("defense"))
        return "defense";
    if (slot.startsWith("passive"))
        return "passive";
    return "attack";
}
function buildSkill(sinnerFolder, slug, rec) {
    const icon = rec.placeholder
        ? PLACEHOLDERS.skill
        : `${idFolder(sinnerFolder, slug)}/skills/${rec.icon ?? rec.slot}.${rec.ext ?? "webp"}`;
    return { slot: rec.slot, kind: kindOf(rec.slot), skillName: rec.name, icon };
}
export function buildSinnerID(sinner, rec) {
    const rarity = RARITY[rec.rarity];
    if (!rarity) {
        throw new Error(`${sinner.folder}/${rec.slug}: rarity must be 1, 2 or 3 (got ${String(rec.rarity)})`);
    }
    const looks = { max: buildLook(sinner.folder, rec.slug, "max", rec.max) };
    if (rec.base) {
        looks.base = buildLook(sinner.folder, rec.slug, "base", rec.base);
    }
    const passives = rec.passives ?? [];
    const id = {
        sinner: sinner.name,
        slug: rec.slug,
        idName: rec.name,
        rarity,
        looks,
        skills: rec.skills.map((s) => buildSkill(sinner.folder, rec.slug, s)),
        passives,
    };
    if (rec.released) {
        id.released = rec.released;
    }
    if (rec.season !== undefined) {
        id.season = rec.season;
    }
    return id;
}
/** readJson fetches/reads a JSON file by path, e.g. "IDs/sinners.json". */
export async function loadSinners(readJson) {
    const sinners = (await readJson(`${IDS_ROOT}/sinners.json`));
    return Promise.all(sinners.map(async (sinner) => {
        const records = (await readJson(`${IDS_ROOT}/${sinner.folder}/ids.json`));
        if (records.length === 0) {
            throw new Error(`${sinner.folder}/ids.json has no IDs`);
        }
        return {
            name: sinner.name,
            folder: sinner.folder,
            ids: records.map((rec) => buildSinnerID(sinner, rec)),
        };
    }));
}
//# sourceMappingURL=loader.js.map