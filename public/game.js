const GUILD_ID = 'test';
const USER_ID = 'test';
const MINE = 'copper_cave';
const MAX_HITS = { silver: 2, gold: 3 };

let player = null;
let map = null;

async function loadMap(from, to) {
    const url = `/api/map?guildId=${GUILD_ID}&userId=${USER_ID}&mine=${MINE}&from=${from}&to=${to}`;
    const response = await fetch(url);
    
    if (!response.ok) {
        console.error('Map request failed', response.status);
        return null;
    }

    return response.json();
}

async function loadPlayer(from, to) {
    const url = `/api/player?guildId=${GUILD_ID}&userId=${USER_ID}&mine=${MINE}&from=${from}&to=${to}`;
    const response = await fetch(url);

    if (!response.ok) {
        console.error('Player request failed', response.status);
        return null;
    }

    return response.json();
}

function renderMap(map) {
    const container = document.querySelector('#mine');
    container.innerHTML = '';
    container.style.gridTemplateColumns = `repeat(${map.width}, 1fr)`;

    for (const block of map.blocks) {
        const type = block.dug ? 'empty' : block.type;

        const cell = document.createElement('div');
        cell.classList.add('cell', `block-${type}`);
        cell.dataset.x = block.x;
        cell.dataset.y = block.y;

        if (MAX_HITS[type] && block.hitsLeft < MAX_HITS[type]) {
            cell.textContent = block.hitsLeft;
        }

        container.appendChild(cell);
    }
}

function getDepth(blocks) {
    let depth = 0;
    for (const block of blocks) {
        if (block.dug && block.y > depth) {
            depth = block.y;
        }
    }

    return depth;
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

async function start() {
    map = await loadMap(0, 19);
    player = await loadPlayer();
    if (!map || !player) return;

    renderMap(map);
    renderStats();
}

start();