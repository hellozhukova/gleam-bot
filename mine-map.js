const { db } = require('./db');

const MINE_WIDTH = 7;

const BLOCK_HITS = {
    dirt: 1,
    stone: 1,
    coal: 1,
    copper: 1,
    silver: 2,
    gold: 3,
    bedrock: 999,
    empty: 0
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
        if (type === 'bedrock' && bedrockCount >= 3) { type = 'stone' }
        insert.run(guildId, userId, mine, x, y, type, BLOCK_HITS[type]);
        if (type === 'bedrock') { bedrockCount++ }
    }
}

function ensureRows(guildId, userId, mine, untilY) {
    const row = db.prepare(
        'SELECT MAX(y) AS maxY FROM mine_blocks WHERE guild_id = ? AND user_id = ? AND mine = ?'
    ).get(guildId, userId, mine);
    
    let lastY = row.maxY;

    if (lastY === null) {
        const insert = db.prepare(
            'INSERT OR IGNORE INTO mine_blocks (guild_id, user_id, mine, x, y, type, hits_left) VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        for (let x = 0; x < MINE_WIDTH; x++) {
            insert.run(guildId, userId, mine, x, 0, 'empty', BLOCK_HITS.empty);
        }
        lastY = 0;
    }

    for (let y = lastY + 1; y <= untilY; y++) {
        generateRow(guildId, userId, mine, y);
    }
}

function getBlocks(guildId, userId, mine, from, to) {
    ensureRows(guildId, userId, mine, to);

    const rows = db.prepare(
        'SELECT x, y, type, hits_left FROM mine_blocks WHERE guild_id = ? AND user_id = ? AND mine = ? AND y BETWEEN ? AND ? ORDER BY y, x'
    ).all(guildId, userId, mine, from, to);

    return rows.map((b) => ({
        x: b.x,
        y: b.y,
        type: b.type,
        hitsLeft: b.hits_left,
        dug: b.hits_left === 0,
    }));
}

function getBlock(guildId, userId, mine, x, y) {
    return db.prepare(
        'SELECT * FROM mine_blocks WHERE guild_id = ? AND user_id = ? AND mine = ? AND x = ? AND y = ?'
    ).get(guildId, userId, mine, x, y);
}

function hasOpenNeighbor(guildId, userId, mine, x, y) {
    const row = db.prepare(
        'SELECT COUNT(*) AS count FROM mine_blocks WHERE guild_id = ? AND user_id = ? AND mine = ? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND hits_left = 0'
    ).get(guildId, userId, mine, x - 1, x + 1, y - 1, y + 1);

    return row.count > 0;
}

module.exports = { MINE_WIDTH, BLOCK_HITS, DEPTH_CHANCES, getZone, pickWeighted, generateRow, ensureRows, getBlocks, getBlock, hasOpenNeighbor };