// Applies (or undoes) the file moves in migration/moves.json.
//
//   node scripts/apply-moves.mjs --dry-run     show what would happen, change nothing
//   node scripts/apply-moves.mjs               do it
//   node scripts/apply-moves.mjs --reverse     put every file back where it was
//
// Safe by design: it first checks that every source file exists and no destination exists yet.
// If anything is wrong it stops BEFORE touching a single file.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dryRun = process.argv.includes("--dry-run");
const reverse = process.argv.includes("--reverse");
const abs = (p) => path.join(root, p);

let ops = JSON.parse(fs.readFileSync(abs("migration/moves.json"), "utf8"));
if (reverse) {
    // undo in the opposite order: moves go back, copies are deleted
    ops = ops.map((o) => (o.op === "move" ? { op: "move", from: o.to, to: o.from } : { op: "delete", from: o.to })).reverse();
}

// ---- pre-flight (nothing is changed unless everything checks out)
const problems = [];
const seenDest = new Set();
for (const o of ops) {
    if (!fs.existsSync(abs(o.from))) problems.push(`missing source:        ${o.from}`);
    if (o.op !== "delete") {
        if (fs.existsSync(abs(o.to)) && o.to.toLowerCase() !== o.from.toLowerCase()) problems.push(`destination exists:   ${o.to}`);
        if (seenDest.has(o.to.toLowerCase())) problems.push(`duplicate destination: ${o.to}`);
        seenDest.add(o.to.toLowerCase());
    }
}
// Friendly special case: everything is already where it should be
const alreadyDone = ops.length > 0 && ops.every((o) => (o.op === "delete" ? !fs.existsSync(abs(o.from)) : !fs.existsSync(abs(o.from)) && fs.existsSync(abs(o.to))));
if (alreadyDone) {
    console.log(reverse ? "Nothing to undo: the migration has not been applied (or was already undone)." : "Nothing to do: the migration has already been applied. (Use --reverse to undo it.)");
    process.exit(0);
}

if (problems.length) {
    console.error(`Stopped before changing anything. ${problems.length} problem(s):\n  ` + problems.slice(0, 40).join("\n  "));
    if (problems.length > 40) console.error(`  ...and ${problems.length - 40} more`);
    console.error(reverse ? "\n(Has the migration been applied?)" : "\n(Has it already been applied? Use --reverse to undo.)");
    process.exit(1);
}

// ---- run
const counts = { move: 0, copy: 0, delete: 0 };
const touchedDirs = new Set();
for (const o of ops) {
    counts[o.op]++;
    touchedDirs.add(path.dirname(o.from));
    if (dryRun) continue;
    if (o.op === "delete") {
        fs.rmSync(abs(o.from));
    } else {
        fs.mkdirSync(path.dirname(abs(o.to)), { recursive: true });
        if (o.op === "copy") fs.copyFileSync(abs(o.from), abs(o.to));
        else fs.renameSync(abs(o.from), abs(o.to));
    }
}

// ---- tidy: remove folders that are now empty (deepest first)
let removedDirs = 0;
function pruneEmpty(dir) {
    const full = abs(dir);
    if (!fs.existsSync(full) || dir === "." || dir === "") return;
    if (fs.readdirSync(full).length === 0) {
        if (!dryRun) fs.rmdirSync(full);
        removedDirs++;
        pruneEmpty(path.dirname(dir));
    }
}
if (!dryRun) {
    [...touchedDirs].sort((a, b) => b.length - a.length).forEach(pruneEmpty);
}

console.log(`${dryRun ? "[dry run] would " : ""}${reverse ? "undo" : "apply"}: ${counts.move} moves, ${counts.copy} copies, ${counts.delete} deletes` +
    (dryRun ? "" : `, ${removedDirs} empty folders removed`));
if (dryRun) {
    console.log("Examples:");
    for (const o of ops.slice(0, 5)) console.log(`  ${o.op.padEnd(6)} ${o.from}${o.to ? "  ->  " + o.to : ""}`);
}
