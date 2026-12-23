// Validates all the identity data and files.   Run:  node scripts/check.mjs
//   - every record is well-formed (slug, rarity, skills, no duplicates)
//   - every file the site will request actually exists, with the EXACT capitalisation
//     (Windows ignores case, Linux/GitHub Pages doesn't, so a mismatch works for you but breaks online)
//   - warns about files inside ID folders that nothing uses
// Exits with an error code if anything is wrong, so it can also run in CI.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSinners, idFolder, IDS_ROOT, PLACEHOLDERS } from "../src/loader.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];

// ---- exact-case existence check (compares against the real directory listing)
const dirCache = new Map();
function listDir(rel) {
    if (!dirCache.has(rel)) {
        const full = path.join(root, rel);
        dirCache.set(rel, fs.existsSync(full) && fs.statSync(full).isDirectory() ? fs.readdirSync(full) : null);
    }
    return dirCache.get(rel);
}
function existsExact(rel) {
    let cur = "";
    for (const part of rel.split("/")) {
        const entries = listDir(cur || ".");
        if (!entries) return { ok: false };
        if (!entries.includes(part)) {
            const near = entries.find((e) => e.toLowerCase() === part.toLowerCase());
            return near ? { ok: false, caseOnly: path.posix.join(cur, near) } : { ok: false };
        }
        cur = cur ? `${cur}/${part}` : part;
    }
    return { ok: true };
}

const referenced = new Set();
function need(file, owner) {
    referenced.add(file);
    const r = existsExact(file);
    if (r.ok) return;
    errors.push(r.caseOnly ? `${owner}: wrong capitalisation  ${file}  (on disk: ${r.caseOnly})` : `${owner}: missing  ${file}`);
}

// ---- load + validate
const readJson = async (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8").replace(/^\uFEFF/, ""));
let sinners = [];
try {
    sinners = await loadSinners(readJson);
} catch (e) {
    console.error("Could not load the data:", e.message);
    process.exit(1);
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
let idCount = 0;
for (const sinner of sinners) {
    const slugs = new Set();
    for (const id of sinner.ids) {
        idCount++;
        const owner = `${sinner.folder}/${id.slug}`;
        if (!SLUG.test(id.slug)) errors.push(`${owner}: slug must be lowercase letters, numbers and hyphens`);
        if (slugs.has(id.slug)) errors.push(`${owner}: duplicate slug`);
        slugs.add(id.slug);
        if (!id.idName.trim()) errors.push(`${owner}: empty name`);
        if (id.released && !/^\d{4}-\d{2}-\d{2}$/.test(id.released)) errors.push(`${owner}: "released" must look like 2024-03-28`);

        for (const [key, look] of Object.entries(id.looks)) {
            if (!look.quote.trim()) errors.push(`${owner} (${key}): empty quote`);
            need(look.image, `${owner} (${key})`);
            need(look.portrait, `${owner} (${key})`);
            need(look.voiceline, `${owner} (${key})`);
        }
        if (id.skills.length === 0) errors.push(`${owner}: no skills`);
        const seenSlots = new Set();
        for (const sk of id.skills) {
            if (seenSlots.has(sk.slot)) errors.push(`${owner}: duplicate skill slot "${sk.slot}"`);
            seenSlots.add(sk.slot);
            need(sk.icon, `${owner} skill "${sk.slot}"`);
        }
    }
}
need(`${IDS_ROOT}/sinners.json`, "data");
for (const p of Object.values(PLACEHOLDERS)) referenced.add(p);

// ---- warn about unused files inside ID folders
const folders = new Set(sinners.flatMap((s) => s.ids.map((i) => idFolder(s.folder, i.slug))));
function walk(rel) {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) return [];
    return fs.readdirSync(full, { withFileTypes: true }).flatMap((d) => {
        const r = `${rel}/${d.name}`;
        return d.isDirectory() ? walk(r) : [r];
    });
}
for (const s of sinners) {
    for (const f of walk(`${IDS_ROOT}/${s.folder}`)) {
        if (f.endsWith("/ids.json")) continue;
        const inKnownFolder = [...folders].some((d) => f.startsWith(d + "/"));
        if (!referenced.has(f)) {
            warnings.push(inKnownFolder ? `unused file: ${f}` : `file outside any ID folder (leftover from the old layout?): ${f}`);
        }
    }
}

// ---- report
console.log(`Checked ${sinners.length} sinners, ${idCount} IDs.`);
if (warnings.length) console.log(`\n${warnings.length} warning(s):\n  ` + warnings.slice(0, 30).join("\n  ") + (warnings.length > 30 ? `\n  ...and ${warnings.length - 30} more` : ""));
if (errors.length) {
    const limit = process.argv.includes("--all") ? Infinity : 40;
    console.error(`\n${errors.length} PROBLEM(S):\n  ` + errors.slice(0, limit).join("\n  ") +
        (errors.length > limit ? `\n  ...and ${errors.length - limit} more (run with --all to see every one)` : ""));
    process.exit(1);
}
console.log("\nAll good: every referenced file exists with exact capitalisation.");
