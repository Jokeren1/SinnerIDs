// ===== What the UI works with =====

export type Rarity = "Ø" | "ØØ" | "ØØØ";

/** Which version of an ID is shown: fully upgraded ("max") or pre-uptie ("base"). */
export type UptieKey = "max" | "base";

export type SkillKind = "attack" | "defense" | "passive";

/** Everything that differs between pre-uptie and max uptie. */
export interface Look {
    quote: string;
    image: string;      // full artwork
    portrait: string;
    voiceline: string;
}

export interface Skill {
    slot: string;       // unique within the ID, e.g. "skill1", "skill3-2", "defense"
    kind: SkillKind;
    skillName: string;
    icon: string;
}

export interface Passive {
    name: string;
    text?: string;
}

export interface SinnerID {
    sinner: string;
    slug: string;
    idName: string;
    rarity: Rarity;
    released?: string;  // ISO date, e.g. "2024-03-28"
    season?: number;    // e.g. 3 for Season 3
    looks: { max: Look; base?: Look };
    skills: Skill[];
    passives: Passive[];
}

// ===== What the JSON files contain (text only, no file paths) =====

export interface LookRecord {
    quote: string;
    /** Use the shared placeholder art/portrait/voiceline until the real files exist. */
    placeholder?: boolean;
    /** Only needed when a file is NOT the default format (art: webp, portrait: jpg, voice: ogg). */
    artExt?: string;
    portraitExt?: string;
    voiceExt?: string;
}

export interface SkillRecord {
    slot: string;
    name: string;
    /** Use the shared placeholder icon. */
    placeholder?: boolean;
    /** File name (without extension) in skills/, if it differs from the slot, e.g. two skills sharing one icon. */
    icon?: string;
    /** Only needed when the icon is not a .webp. */
    ext?: string;
}

export interface IDRecord {
    slug: string;       // folder name for this ID: IDs/<Sinner>/<slug>/
    name: string;
    rarity: 1 | 2 | 3;
    released?: string;
    season?: number;
    max: LookRecord;
    base?: LookRecord;  // pre-uptie version, add when you have it
    skills: SkillRecord[];
    passives?: Passive[];
}

export interface SinnerRecord {
    folder: string;     // folder under IDs/
    name: string;       // display name
}