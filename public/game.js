const GUILD_ID = 'test';
const USER_ID = 'test';
const MINE = 'copper_cave';
const MAX_HITS = { silver: 2, gold: 3 };

async function loadMap(from, to) {
    const url = `/api/map?guildId=${GUILD_ID}&userId=${USER_ID}&mine=${MINE}&from=${from}&to=${to}`;
    const response = await fetch(url);
    
    if (!response.ok) {
        console.error('Map request failed', response.status);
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

async function start() {
    const map = await loadMap(0, 19);
    if (!map) return;
    renderMap(map);
}

start();