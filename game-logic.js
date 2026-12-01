const { db, getUser } = require('./db');
const { ensureRows, getBlock, hasOpenNeighbor } = require('./mine-map');

const UPGRADE_BASE_COST = 200;
const SHARD_PRICE = 2;
const MAX_ENERGY = 10;
const REGEN_MS = 30 * 1000; // one energy every 30 sec
const ORE_TYPES = ['coal', 'copper', 'silver', 'gold'];
const ORE_PRICES = {
    'coal': 2,
    'copper': 5,
    'silver': 12,
    'gold': 30
}
const PICKAXE_RECIPES = {
    2: { coal: 10, copper: 5 },
    3: { copper: 20, silver: 5 },
    4: { silver: 10, gold: 3 },
    5: { silver: 20, gold: 10 },
}
const LOOKAHEAD_ROWS = 20;

function refreshEnergy(guildId, userId) {
    const user = getUser(guildId, userId);
    const now = Date.now();

    if (user.energy >= MAX_ENERGY) {
        db.prepare(
            'UPDATE users SET energy_updated = ? WHERE guild_id = ? AND user_id = ?'
        ).run(now, guildId, userId);
    } else {
        const gained = Math.floor((now - user.energy_updated) / REGEN_MS);
        if (gained > 0) {
            const newEnergy = Math.min(MAX_ENERGY, user.energy + gained);
            const newUpdated = newEnergy >= MAX_ENERGY ? now : user.energy_updated + gained * REGEN_MS;
            db.prepare(
                'UPDATE users SET energy = ?, energy_updated = ? WHERE guild_id = ? AND user_id = ?'
            ).run(newEnergy, newUpdated, guildId, userId);
        }
    }

    return getUser(guildId, userId);
}

function mineShards(guildId, userId) {
    const user = refreshEnergy(guildId, userId);
    if (user.energy < 1) {
        return { ok: false, reason: 'no_energy', user };
    }

    const found = Math.floor(Math.random() * 3) + 1 + (user.pickaxe - 1);

    db.prepare(
        'UPDATE users SET shards = shards + ?, energy = energy - 1 WHERE guild_id = ? AND user_id = ?'
    ).run(found, guildId, userId);

    return { ok: true, found, user: getUser(guildId, userId) };
}

function sellShards(guildId, userId) {
    const user = getUser(guildId, userId);
    if (user.shards === 0) {
        return { ok: false, reason: 'no_shards', user };
    }

    const sold = user.shards;
    const earned = sold * SHARD_PRICE;

    db.prepare(
        'UPDATE users SET coins = coins + ?, shards = 0 WHERE guild_id = ? AND user_id = ?'
    ).run(earned, guildId, userId);

    return { ok: true, sold, earned, user: getUser(guildId, userId) };
}

function upgradePickaxe(guildId, userId) {
    const user = getUser(guildId, userId);
    const cost = UPGRADE_BASE_COST * user.pickaxe;

    if (user.coins < cost) {
        return { ok: false, reason: 'not_enough_coins', cost, user };
    }

    db.prepare(
        'UPDATE users SET coins = coins - ?, pickaxe = pickaxe + 1 WHERE guild_id = ? AND user_id = ?'
    ).run(cost, guildId, userId);

    return { ok: true, cost, user: getUser(guildId, userId) };
}

function addOre(guildId, userId, ore, amount) {
    db.prepare(
        'INSERT INTO inventory (guild_id, user_id, ore, amount) VALUES (?, ?, ?, ?) ON CONFLICT (guild_id, user_id, ore) Do UPDATE SET amount = amount + excluded.amount'
    ).run(guildId, userId, ore, amount);
}

function getInventory(guildId, userId) {
    const rows = db.prepare(
        'SELECT ore, amount FROM inventory WHERE guild_id = ? AND user_id = ?'
    ).all(guildId, userId);

    const inventory = {};
    for (const row of rows) {
        inventory[row.ore] = row.amount;
    }

    return inventory;
}

function hitBlock(guildId, userId, mine, x, y) {
    const user = refreshEnergy(guildId, userId);
    const block = getBlock(guildId, userId, mine, x, y);

    if (!block) {
        return { ok: false, reason: 'no_block', user };
    } else if (block.hits_left === 0) {
        return { ok: false, reason: 'already_dug', user };
    } else if (block.type === 'bedrock') {
        return { ok: false, reason: 'bedrock', user };
    } else if (!hasOpenNeighbor(guildId, userId, mine, x, y)) {
        return { ok: false, reason: 'not_reachable', user };
    } else if (user.energy < 1) {
        return { ok: false, reason: 'no_energy', user };
    }

    const newHits = Math.max(0, block.hits_left - user.pickaxe);

    db.prepare (
        'UPDATE mine_blocks SET hits_left = ? WHERE guild_id = ? AND user_id = ? AND mine = ? AND x = ? AND y = ?'
    ).run(newHits, guildId, userId, mine, x, y);
    db.prepare (
        'UPDATE users SET energy = energy - 1 WHERE guild_id = ? AND user_id = ?'
    ).run(guildId, userId);

    const broken = newHits === 0;
    const ore = broken && ORE_TYPES.includes(block.type) ? block.type : null;

    if (ore) {
        addOre(guildId, userId, ore, 1);
    }

    if (broken) {
        ensureRows(guildId, userId, mine, y + LOOKAHEAD_ROWS);
    }

    return {
        ok: true,
        block: { x, y, type: block.type, hitsLeft: newHits, dug: broken },
        broken,
        ore,
        user: getUser(guildId, userId)
    };
}

function sellOre(guildId, userId, ore, amount) {
    const user = getUser(guildId, userId);

    if (!ORE_PRICES[ore]) { return { ok: false, reason: 'unknown_ore', user }; }

    const row = db.prepare(
        'SELECT amount FROM inventory WHERE guild_id = ? AND user_id = ? AND ore = ?'
    ).get(guildId, userId, ore);

    const have = row ? row.amount : 0;
    if (have < amount) {
        return { ok: false, reason: 'not_enough_ore', user };
    }
    const earned = amount * ORE_PRICES[ore];

    db.prepare(
        'UPDATE inventory SET amount = amount - ? WHERE guild_id = ? AND user_id = ? AND ore = ?'
    ).run(amount, guildId, userId, ore);

    db.prepare(
        'UPDATE users SET coins = coins + ? WHERE guild_id = ? AND user_id = ?'
    ).run(earned, guildId, userId);

    return {
        ok: true,
        ore,
        sold: amount,
        earned,
        inventory: getInventory(guildId, userId),
        user: getUser(guildId, userId),
    };
}

function upgradePickaxeWithOre(guildId, userId) {
    const user = getUser(guildId, userId);
    const inventory = getInventory(guildId, userId);
    const nextLevel = user.pickaxe + 1;

    const recipe = PICKAXE_RECIPES[nextLevel];
    if (!recipe) {
        return { ok: false, reason: 'max_level', user };
    }

    for (const [ore, need] of Object.entries(recipe)) {
        const have = inventory[ore] || 0;

        if (have < need) {
            return { ok: false, reason: 'not_enough_ore', recipe, inventory, user };
        }
    }

    for (const [ore, need] of Object.entries(recipe)) {
        db.prepare(
            'UPDATE inventory SET amount = amount - ? WHERE guild_id = ? AND user_id = ? AND ore = ?'
        ).run(need, guildId, userId, ore);
    }

    db.prepare(
        'UPDATE users SET pickaxe = pickaxe + 1 WHERE guild_id = ? AND user_id = ?'
    ).run(guildId, userId);

    return {
        ok: true,
        level: nextLevel,
        spent: recipe,
        inventory: getInventory(guildId, userId),
        user: getUser(guildId, userId),
    };
}

module.exports = {
    UPGRADE_BASE_COST,
    SHARD_PRICE,
    MAX_ENERGY,
    REGEN_MS,
    ORE_PRICES,
    refreshEnergy,
    mineShards,
    sellShards,
    upgradePickaxe,
    hitBlock,
    getInventory,
    sellOre,
    PICKAXE_RECIPES,
    upgradePickaxeWithOre,
};