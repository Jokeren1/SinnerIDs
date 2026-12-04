// ONE-TIME migration generator.
// Reads the OLD data (src/data.js + src/SkillData/*.js, compiled from the .ts files) and writes:
//   IDs/sinners.json            list + order of sinners
//   IDs/<Folder>/ids.json       text-only records for that sinner's IDs
//   migration/moves.json        every file move/copy needed to reach the new folder layout
//   migration/report.txt        a human-readable summary
// Run from the repo root:  node migration/generate.mjs
import * as old from "../src/data.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SINNERS = [
    ["yiSangIDs", "YiSang", "Yi Sang"],
    ["faustIDs", "Faust", "Faust"],
    ["donIDs", "Don", "Don Quixote"],
    ["ryoshuIDs", "Ryoshu", "Ryōshū"],
    ["meursaultIDs", "Meursault", "Meursault"],
    ["hongLuIDs", "HongLu", "Hong Lu"],
    ["heathcliffIDs", "Heathcliff", "Heathcliff"],
    ["ishmaelIDs", "Ishmael", "Ishmael"],
    ["rodionIDs", "Rodion", "Rodion"],
    ["sinclairIDs", "Sinclair", "Sinclair"],
    ["outisIDs", "Outis", "Outis"],
    ["gregorIDs", "Gregor", "Gregor"],
];

// Shared placeholders (formerly Concept/WIP*.png + placeholder.mp3)
const PLACEHOLDER = {
    "Concept/WIP1.png": "IDs/_placeholders/art.png",
    "Concept/WIP2.png": "IDs/_placeholders/portrait.png",
    "Concept/placeholder.mp3": "IDs/_placeholders/voice.mp3",
    "Concept/WIP.png": "IDs/_placeholders/skill.png",
};

const ext = (p) => path.extname(p).slice(1).toLowerCase();
const strip = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const kebab = (s) => strip(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function aliasesFor(folder, name) {
    const set = new Set([folder.toLowerCase()]);
    for (const t of folder.replace(/([a-z])([A-Z])/g, "$1 $2").split(" ")) set.add(t.toLowerCase());
    for (const t of strip(name).split(" ")) set.add(t.toLowerCase());
    return set;
}

// "Skill 1.2" -> skill1_2, "Skill 3-2" -> skill3-2, "Defense.2" -> defense_2, "3-2" -> skill3-2
function slotOf(skillNum) {
    let s = skillNum.trim().toLowerCase().replace(/\s+/g, "").replace(/\./g, "_");
    if (/^\d/.test(s)) s = "skill" + s;
    return s;
}

// --- file move planning: source -> [destinations]
const dests = new Map();
const destOwner = new Map();
function plan(src, dest) {
    if (destOwner.has(dest) && destOwner.get(dest) !== src) throw new Error(`Destination collision: ${dest}`);
    destOwner.set(dest, src);
    if (!dests.has(src)) dests.set(src, []);
    if (!dests.get(src).includes(dest)) dests.get(src).push(dest);
}
function planPlaceholder(src) {
    if (!(src in PLACEHOLDER)) throw new Error(`Unknown placeholder source: ${src}`);
    plan(src, PLACEHOLDER[src]);
}

const sinnersOut = [];
const report = [];
let totalIDs = 0;

for (const [key, folder, name] of SINNERS) {
    const list = old[key];
    if (!Array.isArray(list)) throw new Error(`Missing export ${key}`);
    const aliases = aliasesFor(folder, name);
    const records = [];
    const slugs = new Set();

    for (const id of list) {
        totalIDs++;
        const isWip = id.image.startsWith("Concept/");
        if (isWip && !(id.portrait.startsWith("Concept/") && id.voiceline.startsWith("Concept/")))
            throw new Error(`Mixed placeholder/real assets: ${id.idName}`);

        // slug: from the existing art file name, minus the sinner's own name
        let slug;
        if (!isWip) {
            const stem = path.basename(id.image, path.extname(id.image));
            const toks = stem.split(/[_-]/).filter((t) => !aliases.has(strip(t).toLowerCase()));
            slug = kebab(toks.join("-")) || kebab(stem);
        } else {
            slug = kebab(id.idName);
        }
        if (!slug || slugs.has(slug)) throw new Error(`Bad/duplicate slug "${slug}" for ${id.idName}`);
        slugs.add(slug);

        const base = `IDs/${folder}/${slug}`;
        const max = { quote: id.quote };
        if (isWip) {
            max.placeholder = true;
            planPlaceholder(id.image); planPlaceholder(id.portrait); planPlaceholder(id.voiceline);
        } else {
            plan(id.image, `${base}/art-max.${ext(id.image)}`);
            plan(id.portrait, `${base}/portrait-max.${ext(id.portrait)}`);
            plan(id.voiceline, `${base}/voice-max.${ext(id.voiceline)}`);
            if (ext(id.image) !== "webp") max.artExt = ext(id.image);
            if (ext(id.portrait) !== "jpg") max.portraitExt = ext(id.portrait);
            if (ext(id.voiceline) !== "ogg") max.voiceExt = ext(id.voiceline);
        }

        // skills
        const owned = new Map(); // source file -> stem used inside this ID
        const slots = new Set();
        const skills = [];
        for (const sk of id.skills) {
            const slot = slotOf(sk.skillNum);
            if (slots.has(slot)) throw new Error(`Duplicate slot ${slot} in ${id.idName}`);
            slots.add(slot);
            const rec = { slot, name: sk.skillName };
            if (sk.icon.startsWith("Concept/")) {
                rec.placeholder = true;
                planPlaceholder(sk.icon);
            } else {
                const e = ext(sk.icon);
                if (owned.has(sk.icon)) {
                    rec.icon = owned.get(sk.icon); // same file already used by another skill of this ID
                } else {
                    owned.set(sk.icon, slot);
                    plan(sk.icon, `${base}/skills/${slot}.${e}`);
                }
                if (e !== "webp") rec.ext = e;
            }
            skills.push(rec);
        }

        records.push({
            slug, name: id.idName,
            rarity: id.rarity.length, // "Ø" / "ØØ" / "ØØØ" -> 1 / 2 / 3
            max, skills,
        });
    }
    sinnersOut.push({ folder, name });
    // text-only JSON, one skill per line
    const q = JSON.stringify;
    const lines = records.map((r) => {
        const maxStr = "{ " + Object.entries(r.max).map(([k, v]) => `${q(k)}: ${q(v)}`).join(", ") + " }";
        const sk = r.skills.map((s) => "      { " + Object.entries(s).map(([k, v]) => `${q(k)}: ${q(v)}`).join(", ") + " }").join(",\n");
        return `  {\n    "slug": ${q(r.slug)},\n    "name": ${q(r.name)},\n    "rarity": ${r.rarity},\n    "max": ${maxStr},\n    "skills": [\n${sk}\n    ]\n  }`;
    });
    fs.writeFileSync(path.join(root, "IDs", folder, "ids.json"), "[\n" + lines.join(",\n") + "\n]\n");
    report.push(`${folder.padEnd(10)} ${String(records.length).padStart(2)} IDs   slugs: ${records.map((r) => r.slug).join(", ")}`);
}

fs.writeFileSync(path.join(root, "IDs", "sinners.json"),
    "[\n" + sinnersOut.map((s) => `  { "folder": ${JSON.stringify(s.folder)}, "name": ${JSON.stringify(s.name)} }`).join(",\n") + "\n]\n");

// --- moves: for sources used more than once, copy to all but the last destination, then move
const ops = [];
for (const [src, ds] of [...dests.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    ds.forEach((d, i) => ops.push({ op: i < ds.length - 1 ? "copy" : "move", from: src, to: d }));
}
for (const o of ops) if (!fs.existsSync(path.join(root, o.from))) throw new Error(`Source missing: ${o.from}`);
fs.writeFileSync(path.join(root, "migration", "moves.json"), JSON.stringify(ops, null, 1) + "\n");

const copies = ops.filter((o) => o.op === "copy");
report.unshift(`IDs: ${totalIDs}   file operations: ${ops.length} (${ops.length - copies.length} moves, ${copies.length} copies)`);
if (copies.length) report.push("", "Files shared by more than one ID/skill (copied):", ...copies.map((c) => `  ${c.from}  ->  ${c.to}`));
fs.writeFileSync(path.join(root, "migration", "report.txt"), report.join("\n") + "\n");
console.log(report.join("\n"));
