import {
    yiSangIDs, faustIDs, donIDs, ryoshuIDs, meursaultIDs, hongLuIDs, 
    heathcliffIDs, ishmaelIDs, rodionIDs, sinclairIDs, outisIDs, gregorIDs
} from "./data.js";
import type { Rarity, SinnerID, Skill } from "./type.js";

interface SinnerMenuData {
    name: string;
    portrait: string;
    ids: SinnerID[];
    equippedID: SinnerID;
}


const sinners: SinnerMenuData[] = [
    { name: "Yi Sang", portrait: "IDs/YiSang/Portraits/LCB_Yi_Sang.jpg", ids: yiSangIDs, equippedID: yiSangIDs[0]!},
    { name: "Faust", portrait: "IDs/Faust/Portraits/LCB_Faust.jpg", ids: faustIDs, equippedID: faustIDs[0]!},
    { name: "Don Quixote", portrait: "IDs/Don/Portraits/LCB_Don.jpg", ids: donIDs, equippedID: donIDs[0]!},
    { name: "Ryoshu", portrait: "IDs/Ryoshu/Portraits/LCB_Ryoshu.jpg", ids: ryoshuIDs, equippedID: ryoshuIDs[0]!},
    { name: "Meursault", portrait: "IDs/Meursault/Portraits/LCB_Meursault.jpg", ids: meursaultIDs, equippedID: meursaultIDs[0]!},
    { name: "Hong Lu", portrait: "IDs/HongLu/Portraits/LCB_HongLu.jpg", ids: hongLuIDs, equippedID: hongLuIDs[0]!},
    { name: "Heathcliff", portrait: "IDs/Heathcliff/Portraits/LCB_Heathcliff.jpg", ids: heathcliffIDs, equippedID: heathcliffIDs[0]!},
    { name: "Ishmael", portrait: "IDs/Ishmael/Portraits/LCB_Ishmael.jpg", ids: ishmaelIDs, equippedID: ishmaelIDs[0]!},
    { name: "Rodion", portrait: "IDs/Rodion/Portraits/LCB_Rodion.jpg", ids: rodionIDs, equippedID: rodionIDs[0]!},
    { name: "Sinclair", portrait: "IDs/Sinclair/Portraits/LCB_Sinclair.jpg", ids: sinclairIDs, equippedID: sinclairIDs[0]!},
    { name: "Outis", portrait: "IDs/Outis/Portraits/LCB_Outis.jpg", ids: outisIDs, equippedID: outisIDs[0]!},
    { name: "Gregor", portrait: "IDs/Gregor/Portraits/LCB_Gregor.jpg", ids: gregorIDs, equippedID: gregorIDs[0]!}
];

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
const idNameText = document.getElementById("idNameText")! as HTMLHeadingElement;
const quoteText = document.getElementById("quoteText")! as HTMLParagraphElement;
const skillGrid = document.getElementById("skillGrid")! as HTMLDivElement;
const voiceline = document.getElementById("voiceline")! as HTMLAudioElement;
const playVoiceline = document.getElementById("playVoiceline")! as HTMLButtonElement;
const stopVoiceline = document.getElementById("stopVoiceline")! as HTMLButtonElement;
const equipID = document.getElementById("equipID")! as HTMLButtonElement;

const filterChips = document.querySelectorAll<HTMLButtonElement>(".filter-chip");
const sortSelect = document.getElementById("sortSelect")! as HTMLSelectElement;
const idCount = document.getElementById("idCount")! as HTMLSpanElement;

// The sinner whose ID menu is open, and the ID currently shown in the viewer.
let currentSinner: SinnerMenuData | null = null;
let viewedID: SinnerID | null = null;

// Filter / sort choices for the ID list. They stay as chosen while moving between sinners.
type SortMode = "default" | "name" | "rarity-desc" | "rarity-asc";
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
    image.src = sinner.equippedID.portrait;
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

loadMainMenu();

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

    equippedIDPortrait.src = sinner.equippedID.portrait;
    equippedIDPortrait.alt = sinner.equippedID.idName;
    equippedIDName.textContent = sinner.equippedID.idName;
    applyRarity(equippedRarity, sinner.equippedID.rarity);

    renderIDGrid(sinner);
}

// Applies the current rarity filter and sort order. "Default" keeps the order in data.ts
// (Ø, then ØØ, then ØØØ, alphabetical within each tier). A "release" mode can be added once
// IDs have a release date.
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
            default:
                return a.index - b.index;
        }
    });

    return filtered.map(({ id }) => id);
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
        image.src = id.portrait;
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
    const isEquipped = currentSinner !== null && currentSinner.equippedID === viewedID;
    equipID.textContent = isEquipped ? "Equipped" : "Equip ID";
    equipID.disabled = isEquipped;
}

/* ---------- Skills ----------
   Skills are grouped by their skillNum: "Defense..." goes under Defense, "Passive..." under
   Passives (none in the data yet), and everything else is an attack skill. */
const isDefenseSkill = (skill: Skill): boolean => skill.skillNum.toLowerCase().startsWith("defense");
const isPassiveSkill = (skill: Skill): boolean => skill.skillNum.toLowerCase().startsWith("passive");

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
        { label: "Attack Skills", skills: skills.filter((s) => !isDefenseSkill(s) && !isPassiveSkill(s)) },
        { label: "Defense", skills: skills.filter(isDefenseSkill) },
        { label: "Passives", skills: skills.filter(isPassiveSkill) }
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

// Left: full artwork. Right: name, quote, skill cards, voiceline + equip controls.
function viewIDDetails(id: SinnerID): void {
    viewedID = id;
    hideTooltip();
    mainMenu.hidden = true;
    idMenu.hidden = true;
    idViewer.hidden = false;

    fullArt.src = id.image;
    fullArt.alt = id.idName;

    idSinnerName.textContent = id.sinner;
    applyRarity(idRarity, id.rarity);
    idNameText.textContent = id.idName;
    quoteText.textContent = id.quote;

    renderSkills(id.skills);
    updateEquipButton();

    voiceline.src = id.voiceline;
    void voiceline.play().catch(() => {});
}
