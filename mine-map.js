const { db } = require('./db');

const MINE_WIDTH = 7;

const BLOCK_HITS = {
    dirt: 1,
    stone: 1,
    coal: 1,
    copper: 1,
    silver: 2,
    gold: 3,
    bedrock: 999
};

const DEPTH_CHANCES = {
    shallow: { dirt: 60, stone: 25, coal: 10, copper: 5 },
    middle: { dirt: 35, stone: 30, coal: 10, copper: 12, silver: 6, bedrock: 7 },
    deep: { dirt: 20, stone: 30, coal: 8, copper: 10, silver: 12, gold: 8, bedrock: 12 }
};

function getZone(y) {
    if (y < 10) return 'shallow';
    else if (y < 30) return 'middle';
    else return 'deep';
}

function pickWeighted(chances) {
    let total = 0;
    for (const count of Object.values(chances)) {
        total = total + count;
    }

    let roll = Math.random() * total;

    for (const [type, count] of Object.entries(chances)) {
        roll -=count;
        if (roll < 0) return type;
    }

    return 'dirt';
}

function generateRow(guildId, userId, mine, y) {
    const zone = getZone(y);
    const chances = DEPTH_CHANCES[zone];

    const insert = db.prepare(
        'INSERT OR IGNORE INTO mine_blocks (guild_id, user_id, mine, x, y, type, hits_left) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    let bedrockCount = 0;
    for (let x = 0; x < MINE_WIDTH; x++) {
        let type = pickWeighted(chances);
        if (type === 'bedrock' && bedrockCount >= 3) { type = 'stone' };
        insert.run(guildId, userId, mine, x, y, type, BLOCK_HITS[type]);
    }
}

module.exports = { MINE_WIDTH, BLOCK_HITS, DEPTH_CHANCES, getZone, pickWeighted, generateRow };