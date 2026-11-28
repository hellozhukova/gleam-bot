const { db, getUser } = require('./db');

const UPGRADE_BASE_COST = 200;
const SHARD_PRICE = 2;
const MAX_ENERGY = 10;
const REGEN_MS = 30 * 1000; // one energy every 30 sec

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

module.exports = {
    UPGRADE_BASE_COST,
    SHARD_PRICE,
    MAX_ENERGY,
    REGEN_MS,
    refreshEnergy,
    mineShards,
    sellShards,
    upgradePickaxe,
};