// Turns the JSON data (IDs/sinners.json + IDs/<Sinner>/ids.json) into the objects the UI uses.
// All file paths are built here from a fixed convention, so the JSON never contains a path:
//
//   IDs/<Sinner>/<slug>/art-max.webp      art-base.webp
//                       portrait-max.jpg  portrait-base.jpg
//                       voice-max.ogg     voice-base.ogg
//                       skills/<slot>.webp
//
// This file has no browser-only code, so scripts/check.mjs can reuse it.

import type {
    IDRecord, Look, LookRecord, Passive, Rarity, SinnerID, SinnerRecord, Skill, SkillKind, SkillRecord, UptieKey
} from "./type.js";

export const IDS_ROOT = "IDs";

export const PLACEHOLDERS = {
    art: `${IDS_ROOT}/_placeholders/art.png`,
    portrait: `${IDS_ROOT}/_placeholders/portrait.png`,
    voice: `${IDS_ROOT}/_placeholders/voice.mp3`,
    skill: `${IDS_ROOT}/_placeholders/skill.png`,
};

const RARITY: Record<number, Rarity> = { 1: "Ø", 2: "ØØ", 3: "ØØØ" };

export interface SinnerData {
    name: string;
    folder: string;
    ids: SinnerID[];
}

export function idFolder(sinnerFolder: string, slug: string): string {
    return `${IDS_ROOT}/${sinnerFolder}/${slug}`;
}

function buildLook(sinnerFolder: string, slug: string, key: UptieKey, rec: LookRecord): Look {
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

function kindOf(slot: string): SkillKind {
    if (slot.startsWith("defense")) return "defense";
    if (slot.startsWith("passive")) return "passive";
    return "attack";
}

function buildSkill(sinnerFolder: string, slug: string, rec: SkillRecord): Skill {
    const icon = rec.placeholder
        ? PLACEHOLDERS.skill
        : `${idFolder(sinnerFolder, slug)}/skills/${rec.icon ?? rec.slot}.${rec.ext ?? "webp"}`;
    return { slot: rec.slot, kind: kindOf(rec.slot), skillName: rec.name, icon };
}

export function buildSinnerID(sinner: SinnerRecord, rec: IDRecord): SinnerID {
    const rarity = RARITY[rec.rarity];
    if (!rarity) {
        throw new Error(`${sinner.folder}/${rec.slug}: rarity must be 1, 2 or 3 (got ${String(rec.rarity)})`);
    }

    const looks: SinnerID["looks"] = { max: buildLook(sinner.folder, rec.slug, "max", rec.max) };
    if (rec.base) {
        looks.base = buildLook(sinner.folder, rec.slug, "base", rec.base);
    }

    const passives: Passive[] = rec.passives ?? [];
    const id: SinnerID = {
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
export async function loadSinners(readJson: (path: string) => Promise<unknown>): Promise<SinnerData[]> {
    const sinners = (await readJson(`${IDS_ROOT}/sinners.json`)) as SinnerRecord[];

    return Promise.all(
        sinners.map(async (sinner) => {
            const records = (await readJson(`${IDS_ROOT}/${sinner.folder}/ids.json`)) as IDRecord[];
            if (records.length === 0) {
                throw new Error(`${sinner.folder}/ids.json has no IDs`);
            }
            return {
                name: sinner.name,
                folder: sinner.folder,
                ids: records.map((rec) => buildSinnerID(sinner, rec)),
            };
        })
    );
}