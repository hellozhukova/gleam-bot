const GUILD_ID = 'test';
const USER_ID = 'test';
const MINE = 'copper_cave';

async function loadMap(from, to) {
    const url = `/api/map?guildId=${GUILD_ID}&userId=${USER_ID}&mine=${MINE}&from=${from}&to=${to}`;
    const response = await fetch(url);
    
    if (!response.ok) {
        console.error('Map request failed', response.status);
        return null;
    }

    return response.json();
}

async function start() {
    const map = await loadMap(0, 19);
    console.log(map);
}

start();