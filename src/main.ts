import { loadSinners } from "./loader.js";
import type { Look, Rarity, SinnerID, Skill, UptieKey } from "./type.js";

interface SinnerMenuData {
    name: string;
    ids: SinnerID[];
    equippedID: SinnerID;
    equippedUptie: UptieKey; // which version of the equipped ID was equipped
}

// Filled from IDs/sinners.json + IDs/<Sinner>/ids.json (see loadData below).
let sinners: SinnerMenuData[] = [];

const sinnerGrid = document.getElementById("sinnerGrid")! as HTMLDivElement;
const mainMenu = document.getElementById("mainMenu")! as HTMLDivElement;
const idMenu = document.getElementById("idMenu")! as HTMLDivElement;
const idViewer = document.getElementById("idViewer")! as HTMLDivElement;
const selectedSinnerName = document.getElementById("selectedSinnerName")! as HTMLParagraphElement;
const idGrid = document.getElementById("idGrid")! as HTMLDivElement;
const backToMainButton = document.getElementById("backButton")! as HTMLButtonElement;
const backToIDMenuButton = document.getElementById("backButton2")! as HTMLButtonElement;
const equippedIDPortrait = document.getElementById("equippedIDPortrait")! as HTMLImageElement;
const equippedIDName = document.getElementById("equippedIDName")! as HTMLParagraphElement;
const equippedRarity = document.getElementById("equippedRarity")! as HTMLSpanElement;

const fullArt = document.getElementById("FullArt")! as HTMLImageElement;
const idSinnerName = document.getElementById("idSinnerName")! as HTMLSpanElement;
const idRarity = document.getElementById("idRarity")! as HTMLSpanElement;
const idSeason = document.getElementById("idSeason")! as HTMLSpanElement;
const idNameText = document.getElementById("idNameText")! as HTMLHeadingElement;
const quoteText = document.getElementById("quoteText")! as HTMLParagraphElement;
const skillGrid = document.getElementById("skillGrid")! as HTMLDivElement;
const voiceline = document.getElementById("voiceline")! as HTMLAudioElement;
const playVoiceline = document.getElementById("playVoiceline")! as HTMLButtonElement;
const stopVoiceline = document.getElementById("stopVoiceline")! as HTMLButtonElement;
const equipID = document.getElementById("equipID")! as HTMLButtonElement;
const uptieToggle = document.getElementById("uptieToggle")! as HTMLDivElement;
const uptieOptions = uptieToggle.querySelectorAll<HTMLButtonElement>(".uptie-option");

const filterChips = document.querySelectorAll<HTMLButtonElement>(".filter-chip");
const sortSelect = document.getElementById("sortSelect")! as HTMLSelectElement;
const idCount = document.getElementById("idCount")! as HTMLSpanElement;

// Every ID can have a pre-uptie ("base") and a max-uptie ("max") version. Pre-uptie is what's shown
// by default (menus and when an ID is first opened); IDs without one just show max.
function defaultUptie(id: SinnerID): UptieKey {
    return id.looks.base ? "base" : "max";
}

// The version chosen with the switch on the ID page is remembered per ID (until the page is reloaded),
// so the ID list shows, and re-opening the ID starts on, whichever version you last picked.
const chosenUptie = new Map<SinnerID, UptieKey>();

function uptieFor(id: SinnerID): UptieKey {
    return chosenUptie.get(id) ?? defaultUptie(id);
}

/** "base" only counts if the ID really has a pre-uptie version; otherwise it's max. */
function effectiveUptie(id: SinnerID, uptie: UptieKey): UptieKey {
    return id.looks[uptie] ? uptie : "max";
}

function lookOf(id: SinnerID, uptie: UptieKey = uptieFor(id)): Look {
    return id.looks[uptie] ?? id.looks.max;
}

// The sinner whose ID menu is open, and the ID currently shown in the viewer.
let currentSinner: SinnerMenuData | null = null;
let viewedID: SinnerID | null = null;
let viewedUptie: UptieKey = "max";
let swapToken = 0; // lets a newer switch cancel an older one that is still fading

// Filter / sort choices for the ID list. They stay as chosen while moving between sinners.
type SortMode =
    | "default" | "name" | "rarity-desc" | "rarity-asc"
    | "release-new" | "release-old" | "season-new" | "season-old";
let rarityFilter: "all" | number = "all";
let sortMode: SortMode = "default";

/* ---------- Tooltips ----------
   Any element with a data-tip attribute gets a styled tooltip on hover/focus.
   One shared element is positioned next to the target and kept inside the window. */
const tooltip = document.createElement("div");
tooltip.id = "tooltip";
tooltip.hidden = true;
document.body.appendChild(tooltip);

function showTooltip(target: HTMLElement): void {
    const text = target.dataset.tip;
    if (!text) {
        return;
    }

    tooltip.textContent = text;
    tooltip.style.left = "0px";
    tooltip.style.top = "0px";
    tooltip.hidden = false;

    const margin = 8;
    const targetRect = target.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();

    let left = targetRect.left + targetRect.width / 2 - tipRect.width / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));

    let top = targetRect.top - tipRect.height - margin;
    if (top < margin) {
        top = targetRect.bottom + margin;
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
}

function hideTooltip(): void {
    tooltip.hidden = true;
}

function updateTooltipFor(event: Event): void {
    const target = event.target;
    const tipTarget = target instanceof Element ? target.closest<HTMLElement>("[data-tip]") : null;
    if (tipTarget) {
        showTooltip(tipTarget);
    } else {
        hideTooltip();
    }
}

document.addEventListener("mouseover", updateTooltipFor);
document.addEventListener("focusin", updateTooltipFor);
document.addEventListener("focusout", hideTooltip);
document.addEventListener("click", hideTooltip);
document.addEventListener("scroll", hideTooltip, true);

/* ---------- Rarity ---------- */
function applyRarity(element: HTMLElement, rarity: Rarity): void {
    element.textContent = rarity;
    element.className = `rarity-badge rarity-${rarity.length}`;
}

function createRarityBadge(rarity: Rarity): HTMLSpanElement {
    const badge = document.createElement("span");
    applyRarity(badge, rarity);
    return badge;
}

function stopVoice(): void {
    voiceline.pause();
    voiceline.currentTime = 0;
}

backToMainButton.addEventListener("click", () => {
    idMenu.hidden = true;
    mainMenu.hidden = false;
});

backToIDMenuButton.addEventListener("click", () => {
    stopVoice();
    idViewer.hidden = true;
    idMenu.hidden = false;
    // Refresh so the equipped highlight/panel reflect any change made in the viewer.
    if (currentSinner) {
        renderIDMenu(currentSinner);
    }
});

// Registered once here (not inside viewIDDetails) so listeners don't stack up on every open.
playVoiceline.addEventListener("click", () => {
    voiceline.currentTime = 0;
    void voiceline.play().catch(() => {});
});

stopVoiceline.addEventListener("click", stopVoice);

equipID.addEventListener("click", () => {
    if (!currentSinner || !viewedID) {
        return;
    }
    currentSinner.equippedID = viewedID;
    currentSinner.equippedUptie = effectiveUptie(viewedID, viewedUptie);
    updateEquipButton();
    loadMainMenu();
    console.log(`Equipped ID: ${viewedID.idName}`);
});

function createSinnerCard(sinner: SinnerMenuData): HTMLDivElement {
    const card = document.createElement("div");
    card.className = "sinner-card";

    // The wrapper clips the image so it can zoom slightly on hover.
    const portrait = document.createElement("div");
    portrait.className = "sinner-portrait";

    const image = document.createElement("img");
    // Shows the sinner's currently equipped ID, so equipping updates this card.
    image.src = lookOf(sinner.equippedID, sinner.equippedUptie).portrait;
    image.alt = sinner.name;
    portrait.appendChild(image);

    const name = document.createElement("p");
    name.textContent = sinner.name;

    card.appendChild(portrait);
    card.appendChild(name);

    card.addEventListener("click", () => {
        openIDMenu(sinner);
    });

    return card;
}

function loadMainMenu(): void {
    sinnerGrid.innerHTML = "";

    for (const sinner of sinners) {
        const card = createSinnerCard(sinner);
        sinnerGrid.appendChild(card);
    }
}

async function fetchJson(path: string): Promise<unknown> {
    const response = await fetch(path);
    if (!response.ok) {
        throw new Error(`${path}: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

async function loadData(): Promise<void> {
    try {
        const loaded = await loadSinners(fetchJson);
        sinners = loaded.map((s) => {
            const first = s.ids[0]!;
            return { name: s.name, ids: s.ids, equippedID: first, equippedUptie: defaultUptie(first) };
        });
    } catch (error) {
        console.error(error);
        sinnerGrid.textContent = "Couldn't load the identity data. Open the site through a local web server and check the console.";
        return;
    }
    loadMainMenu();
}

await loadData();

function openIDMenu(sinner: SinnerMenuData): void {
    console.log(`Opening ID menu for ${sinner.name}`);
    currentSinner = sinner;
    mainMenu.hidden = true;
    idViewer.hidden = true;
    idMenu.hidden = false;

    renderIDMenu(sinner);
    idGrid.scrollTop = 0;
}

// Left: the sinner's equipped ID. Right: filter/sort bar and a grid of equally sized portraits.
function renderIDMenu(sinner: SinnerMenuData): void {
    selectedSinnerName.textContent = sinner.name;

    equippedIDPortrait.src = lookOf(sinner.equippedID, sinner.equippedUptie).portrait;
    equippedIDPortrait.alt = sinner.equippedID.idName;
    equippedIDName.textContent = sinner.equippedID.idName;
    applyRarity(equippedRarity, sinner.equippedID.rarity);

    refreshSortOptions(sinner);
    renderIDGrid(sinner);
}

// Compares two optional values. IDs that don't have the data yet always go last, in either direction.
function compareOptional<T extends string | number>(a: T | undefined, b: T | undefined, direction: 1 | -1): number {
    if (a === undefined && b === undefined) return 0;
    if (a === undefined) return 1;
    if (b === undefined) return -1;
    return a === b ? 0 : (a < b ? -1 : 1) * direction;
}

// Applies the current rarity filter and sort order. "Default" keeps the order in the data files.
// Whenever two IDs tie, the one earlier in the data files comes first.
function getVisibleIDs(sinner: SinnerMenuData): SinnerID[] {
    const indexed = sinner.ids.map((id, index) => ({ id, index }));

    const filtered = indexed.filter(({ id }) => rarityFilter === "all" || id.rarity.length === rarityFilter);

    filtered.sort((a, b) => {
        switch (sortMode) {
            case "name":
                return a.id.idName.localeCompare(b.id.idName) || a.index - b.index;
            case "rarity-desc":
                return b.id.rarity.length - a.id.rarity.length || a.index - b.index;
            case "rarity-asc":
                return a.id.rarity.length - b.id.rarity.length || a.index - b.index;
            case "release-new":
            case "release-old": {
                const direction = sortMode === "release-new" ? -1 : 1;
                return compareOptional(a.id.released, b.id.released, direction) || a.index - b.index;
            }
            case "season-new":
            case "season-old": {
                // within a season, order by release date in the same direction
                const direction = sortMode === "season-new" ? -1 : 1;
                return compareOptional(a.id.season, b.id.season, direction)
                    || compareOptional(a.id.released, b.id.released, direction)
                    || a.index - b.index;
            }
            default:
                return a.index - b.index;
        }
    });

    return filtered.map(({ id }) => id);
}

// Release / season sorting only makes sense once this sinner's IDs have that data, so grey those options out until then.
const sortOptions = [...sortSelect.options];
for (const option of sortOptions) {
    option.dataset.label = option.textContent ?? "";
}

function refreshSortOptions(sinner: SinnerMenuData): void {
    const available = {
        released: sinner.ids.some((id) => id.released !== undefined),
        season: sinner.ids.some((id) => id.season !== undefined),
    };

    for (const option of sortOptions) {
        const needs = option.dataset.needs as keyof typeof available | undefined;
        const missing = needs !== undefined && !available[needs];
        option.disabled = missing;
        option.textContent = missing ? `${option.dataset.label} – no data yet` : (option.dataset.label ?? "");
    }

    const current = sortOptions.find((option) => option.value === sortMode);
    if (current?.disabled) {
        sortMode = "default"; // the chosen sort has no data for this sinner
    }
    sortSelect.value = sortMode;
}

function renderIDGrid(sinner: SinnerMenuData): void {
    const visibleIDs = getVisibleIDs(sinner);

    idCount.textContent = visibleIDs.length === sinner.ids.length
        ? `${sinner.ids.length} identities`
        : `Showing ${visibleIDs.length} of ${sinner.ids.length}`;

    idGrid.innerHTML = "";

    if (visibleIDs.length === 0) {
        const empty = document.createElement("p");
        empty.className = "id-empty";
        empty.textContent = "No identities match this filter.";
        idGrid.appendChild(empty);
        return;
    }

    for (const id of visibleIDs) {
        const card = document.createElement("div");
        card.className = "id-card";
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", id.idName);
        if (id === sinner.equippedID) {
            card.classList.add("equipped");
        }

        const image = document.createElement("img");
        image.src = lookOf(id).portrait;
        image.alt = id.idName;

        // Name that slides up over the portrait on hover / keyboard focus.
        const nameTag = document.createElement("span");
        nameTag.className = "id-name-tag";
        nameTag.textContent = id.idName;

        card.appendChild(image);
        card.appendChild(createRarityBadge(id.rarity));
        card.appendChild(nameTag);

        const open = (): void => {
            console.log(`Viewing details for ID: ${id.idName}`);
            viewIDDetails(id);
        };
        card.addEventListener("click", open);
        card.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open();
            }
        });

        idGrid.appendChild(card);
    }
}

for (const chip of filterChips) {
    chip.addEventListener("click", () => {
        const value = chip.dataset.rarity;
        rarityFilter = value === "all" ? "all" : Number(value);

        for (const other of filterChips) {
            const isActive = other === chip;
            other.classList.toggle("active", isActive);
            other.setAttribute("aria-pressed", String(isActive));
        }

        if (currentSinner) {
            renderIDGrid(currentSinner);
        }
    });
}

sortSelect.addEventListener("change", () => {
    sortMode = sortSelect.value as SortMode;
    if (currentSinner) {
        renderIDGrid(currentSinner);
    }
});

function updateEquipButton(): void {
    const isEquipped =
        currentSinner !== null &&
        viewedID !== null &&
        currentSinner.equippedID === viewedID &&
        currentSinner.equippedUptie === effectiveUptie(viewedID, viewedUptie);
    equipID.textContent = isEquipped ? "Equipped" : "Equip ID";
    equipID.disabled = isEquipped;
}

/* ---------- Skills ----------
   Skills are grouped by their kind (derived from the slot name in the data):
   "defense..." -> Defense, "passive..." -> Passives, everything else -> Attack Skills. */
function createSkillCard(skill: Skill): HTMLDivElement {
    const skillCard = document.createElement("div");
    skillCard.className = "skill-card";
    skillCard.dataset.tip = skill.skillName; // full name on hover, even when the label is cut off

    const skillIcon = document.createElement("img");
    skillIcon.src = skill.icon;
    skillIcon.alt = skill.skillName;

    const skillName = document.createElement("p");
    skillName.textContent = skill.skillName;

    skillCard.appendChild(skillIcon);
    skillCard.appendChild(skillName);
    return skillCard;
}

function renderSkills(skills: Skill[]): void {
    skillGrid.innerHTML = "";

    const groups = [
        { label: "Attack Skills", skills: skills.filter((s) => s.kind === "attack") },
        { label: "Defense", skills: skills.filter((s) => s.kind === "defense") },
        { label: "Passives", skills: skills.filter((s) => s.kind === "passive") }
    ];

    for (const group of groups) {
        if (group.skills.length === 0) {
            continue;
        }

        const section = document.createElement("div");
        section.className = "skill-group";

        const label = document.createElement("h2");
        label.className = "section-label";
        label.textContent = group.label;

        const grid = document.createElement("div");
        grid.className = "skill-grid";
        for (const skill of group.skills) {
            grid.appendChild(createSkillCard(skill));
        }

        section.appendChild(label);
        section.appendChild(grid);
        skillGrid.appendChild(section);
    }
}

function preloadImage(src: string): Promise<void> {
    return new Promise((resolve) => {
        const probe = new Image();
        probe.onload = () => resolve();
        probe.onerror = () => resolve(); // don't hang the switch if a file is missing
        probe.src = src;
    });
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function updateUptieToggle(id: SinnerID): void {
    // Only IDs that have a pre-uptie version have anything to switch between.
    uptieToggle.hidden = !id.looks.base;
    for (const option of uptieOptions) {
        const isActive = option.dataset.uptie === viewedUptie;
        option.classList.toggle("active", isActive);
        option.setAttribute("aria-pressed", String(isActive));
    }
}

function playLook(look: Look): void {
    voiceline.src = look.voiceline;
    void voiceline.play().catch(() => {});
}

// Switch the viewer to the other version: the voiceline starts right away, the art cross-fades
// and the quote fades out and back in with the new text.
async function switchUptie(uptie: UptieKey): Promise<void> {
    if (!viewedID || uptie === viewedUptie || !viewedID.looks[uptie]) {
        return;
    }
    const id = viewedID;
    const look = lookOf(id, uptie);
    const token = ++swapToken;

    viewedUptie = uptie;
    chosenUptie.set(id, uptie);
    updateUptieToggle(id);
    updateEquipButton();
    playLook(look); // inside the click, so the browser allows the audio

    fullArt.classList.add("is-fading");
    quoteText.classList.add("is-fading");

    await Promise.all([preloadImage(look.image), wait(220)]);
    if (token !== swapToken) {
        return; // a newer switch took over
    }

    fullArt.src = look.image;
    quoteText.textContent = look.quote;
    fullArt.classList.remove("is-fading");
    quoteText.classList.remove("is-fading");
}

for (const option of uptieOptions) {
    option.addEventListener("click", () => {
        void switchUptie(option.dataset.uptie === "base" ? "base" : "max");
    });
}

// Left: full artwork. Right: name, quote, skill cards, voiceline + equip controls.
function viewIDDetails(id: SinnerID): void {
    viewedID = id;
    viewedUptie = uptieFor(id);
    swapToken++; // cancel any switch still in progress for the previous ID
    hideTooltip();
    mainMenu.hidden = true;
    idMenu.hidden = true;
    idViewer.hidden = false;

    const look = lookOf(id, viewedUptie);
    fullArt.classList.remove("is-fading");
    quoteText.classList.remove("is-fading");
    fullArt.src = look.image;
    fullArt.alt = id.idName;

    idSinnerName.textContent = id.sinner;
    applyRarity(idRarity, id.rarity);
    idSeason.hidden = id.season === undefined;
    idSeason.textContent = id.season === undefined ? "" : `Season ${id.season}`;
    idNameText.textContent = id.idName;
    quoteText.textContent = look.quote;

    renderSkills(id.skills);
    updateEquipButton();
    updateUptieToggle(id);

    playLook(look);
}