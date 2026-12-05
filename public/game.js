const GUILD_ID = 'test';
const USER_ID = 'test';
const MINE = 'copper_cave';
const MAX_HITS = { silver: 2, gold: 3 };
const ERROR_MESSAGES = {
    not_reachable: 'Too far. Dig a path first.',
    bedrock: "This rock can't be broken.",
    no_energy: 'Out of energy.',
    already_dug: null,
    no_block: null,
};
const GENERIC_ERROR = 'Something went wrong. Try again.';
const ROWS_PER_LOAD = 20;
const LOAD_AHEAD = 10;

let player = null;
let map = null;
let isHitting = false;
let toastTimer = null;
let loadedTo = -1;
let isLoadingRows = false;
let miner = { x: 3, y: 0 };

// --- Server requests ---

async function loadMap(from, to) {
    const url = `/api/map?guildId=${GUILD_ID}&userId=${USER_ID}&mine=${MINE}&from=${from}&to=${to}`;
    const response = await fetch(url);

    if (!response.ok) {
        console.error('Map request failed', response.status);
        return null;
    }

    return response.json();
}

async function loadPlayer() {
    const url = `/api/player?guildId=${GUILD_ID}&userId=${USER_ID}`;
    const response = await fetch(url);

    if (!response.ok) {
        console.error('Player request failed', response.status);
        return null;
    }

    return response.json();
}

async function sendHit(x, y) {
    const response = await fetch('/api/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guildId: GUILD_ID, userId: USER_ID, mine: MINE, x, y }),
    });

    return { ok: response.ok, data: await response.json() };
}

// --- Drawing the mine ---

function createCell(block) {
    const type = block.dug ? 'empty' : block.type;

    const cell = document.createElement('div');
    cell.classList.add('cell', `block-${type}`);
    cell.dataset.x = block.x;
    cell.dataset.y = block.y;

    if (MAX_HITS[type] && block.hitsLeft < MAX_HITS[type]) {
        cell.textContent = block.hitsLeft;
    }

    return cell;
}

function renderMap(map) {
    const container = document.querySelector('#mine');
    container.innerHTML = '';
    container.style.gridTemplateColumns = `repeat(${map.width}, 1fr)`;

    for (const block of map.blocks) {
        container.appendChild(createCell(block));
    }
}

function appendRows(blocks) {
    const container = document.getElementById('mine');

    for (const block of blocks) {
        container.appendChild(createCell(block));
    }
}

// --- Stats bar ---

function getDepth(blocks) {
    let depth = 0;
    for (const block of blocks) {
        if (block.dug && block.y > depth) {
            depth = block.y;
        }
    }

    return depth;
}

async function loadMoreRowsIfNeeded() {
    if (isLoadingRows) return;
    if (getDepth(map.blocks) < loadedTo - LOAD_AHEAD) return;

    isLoadingRows = true;
    try {
        const from = loadedTo + 1;
        const to = loadedTo + ROWS_PER_LOAD;
        const newMap = await loadMap(from, to);
        if (!newMap) return;

        map.blocks.push(...newMap.blocks);
        appendRows(newMap.blocks);
        loadedTo = to;
    } finally {
        isLoadingRows = false;
    }
}

function renderStats() {
    const fill = document.getElementById('energy-fill');
    const energyText = document.getElementById('energy-text');
    const coins = document.getElementById('coins');
    const depth = document.getElementById('depth');

    const percent = player.energy / player.maxEnergy * 100;
    fill.style.width = `${percent}%`;
    energyText.textContent = `${player.energy}/${player.maxEnergy}`;
    coins.textContent = player.coins;
    depth.textContent = `${getDepth(map.blocks)} m`;
}

// --- Cells and miner ---

function updateBlock(newBlock) {
    const block = map.blocks.find((b) => b.x === newBlock.x && b.y === newBlock.y);
    if (block) {
        Object.assign(block, newBlock);
    }
}

function findCell(x, y) {
    return document.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
}

function scrollToCell(x, y) {
    const cell = findCell(x, y);
    if (!cell) return;

    cell.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function placeMiner() {
    const cell = findCell(miner.x, miner.y);
    if (!cell) return;

    const minerElement = document.getElementById('miner');
    minerElement.style.left = cell.offsetLeft + 'px';
    minerElement.style.top = cell.offsetTop + 'px';
    minerElement.style.width = cell.offsetWidth + 'px';
    minerElement.style.height = cell.offsetHeight + 'px';
}

// --- Messages ---

function showOrePopUp(x, y, ore) {
    const cell = findCell(x, y);
    if (!cell) return;

    const popup = document.createElement('div');
    popup.classList.add('ore-popup');
    popup.textContent = `+1 ${ore}`;

    cell.appendChild(popup);

    setTimeout(() => popup.remove(), 1000);
}

function showToast(text) {
    const toast = document.getElementById('toast');
    toast.textContent = text;
    toast.classList.add('visible');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('visible');
    }, 2500);
}

function showHitError(code) {
    const message = ERROR_MESSAGES[code];

    if (message === null) return;
    if (message === undefined) {
        showToast(GENERIC_ERROR);
        return;
    }

    showToast(message);
}

// --- Player actions ---

async function onCellClick(event) {
    if (isHitting) return;

    const cell = event.target.closest('.cell');
    if (!cell) return;

    const x = Number(cell.dataset.x);
    const y = Number(cell.dataset.y);

    isHitting = true;

    try {
        const result = await sendHit(x, y);
        if (!result.ok) {
            showHitError(result.data.error);
            return;
        }

        updateBlock(result.data.block);
        player.energy = result.data.energy;
        renderMap(map);
        placeMiner();
        renderStats();
        await loadMoreRowsIfNeeded();
        scrollToCell(x, y);

        if (result.data.ore) {
            showOrePopUp(x, y, result.data.ore);
        }
    } catch (error) {
        console.error(error);
        showToast(GENERIC_ERROR);
    } finally {
        isHitting = false;
    }
}

// --- Start ---

async function start() {
    map = await loadMap(0, ROWS_PER_LOAD - 1);
    if (!map) return;
    loadedTo = ROWS_PER_LOAD - 1;

    player = await loadPlayer();
    if (!player) return;

    renderMap(map);
    placeMiner();
    renderStats();

    document.getElementById('mine').addEventListener('click', onCellClick);
    window.addEventListener('resize', placeMiner);
}

start();