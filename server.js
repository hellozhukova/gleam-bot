const express = require('express');
const path = require('path');
const { refreshEnergy, MAX_ENERGY, hitBlock, getInventory, sellOre, PICKAXE_RECIPES, upgradePickaxeWithOre } = require('./game-logic');
const { getBlocks, MINE_WIDTH } = require('./mine-map');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


const PORT = 3000;
const MAX_MAP_ROWS = 50;

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/api/player', (req, res) => {
    const { guildId, userId } = req.query;
    if (!guildId || !userId) {
        return res.status(400).json({ error: 'guildId and userId are required' });
    }

    const user = refreshEnergy(guildId, userId);
    res.json({
        coins: user.coins,
        energy: user.energy,
        maxEnergy: MAX_ENERGY,
        pickaxe: user.pickaxe,
        shards: user.shards,
        inventory: getInventory(guildId, userId),
        nextUpgrade: PICKAXE_RECIPES[user.pickaxe + 1] || null,
    });
});

app.get('/api/map', (req, res) => {
    // 1. take the order: read all parameters
    const { guildId, userId } = req.query;
    const mine = req.query.mine || 'copper_cave';
    const from = Number(req.query.from || 0);
    const to = Number(req.query.to || from + 19);

    // 2. check the order
    if (!guildId || !userId) {
        return res.status(400).json({ error: 'guildId and userId are required' });
    }
    if (!Number.isInteger(from) || !Number.isInteger(to)) {
        return res.status(400).json({ error: 'from and to must be whole numbers' });
    }
    if (from < 0) {
        return res.status(400).json({ error: 'from must be 0 or more' });
    }
    if (to < from) {
        return res.status(400).json({ error: 'to must be greater than or equal to from' });
    }
    if (to - from + 1 > MAX_MAP_ROWS) {
        return res.status(400).json({ error: `You can load at most ${MAX_MAP_ROWS} rows at once` });
    }

    // 3. kitchen: get the blocks
    const blocks = getBlocks(guildId, userId, mine, from, to);

    // 4. serve the answer
    res.json({
        mine,
        width: MINE_WIDTH,
        from,
        to,
        blocks,
    });
});

app.post('/api/hit', (req, res) => {
    const { guildId, userId, x, y } = req.body;
    const mine = req.body.mine || 'copper_cave';

    if (!guildId || !userId) {
        return res.status(400).json({ error: 'guildId and userId are required' });
    }
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
        return res.status(400).json({ error: 'x and y must be whole numbers' });
    }

    const result = hitBlock(guildId, userId, mine, x, y);
    if (!result.ok) {
        return res.status(400).json({ error: result.reason });
    }

    res.json({
        block: result.block,
        broken: result.broken,
        ore: result.ore,
        energy: result.user.energy,
        maxEnergy: MAX_ENERGY,
    });
});

app.post('/api/sell', (req, res) => {
    const { guildId, userId, ore, amount } = req.body;

    if (!guildId || !userId) {
        return res.status(400).json({ error: 'guildId and userId are required' });
    }
    if (typeof ore !== 'string') {
        return res.status(400).json({ error: 'ore is required' });
    }
    if (!Number.isInteger(amount) || amount < 1) {
        return res.status(400).json({ error: 'amount must be a whole number greater than 0' });
    }

    const result = sellOre(guildId, userId, ore, amount);
    if (!result.ok) {
        return res.status(400).json({ error: result.reason });
    }

    res.json({
        ore: result.ore,
        sold: result.sold,
        earned: result.earned,
        coins: result.user.coins,
        inventory: result.inventory,
    });
});

app.post('/api/upgrade', (req, res) => {
    const { guildId, userId } = req.body;

    if (!guildId || !userId) {
        return res.status(400).json({ error: 'guildId and Userid are required' });
    }

    const result = upgradePickaxeWithOre(guildId, userId);
    if (!result.ok) {
        return res.status(400).json({ error: result.reason });
    }

    res.json({
        level: result.level,
        spent: result.spent,
        inventory: result.inventory,
    })
})

app.use((req, res) => {
    return res.status(404).json({ error: 'not_found' });
})

app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'invalid_json' });
    }

    console.log(err);
    return res.status(500).json({ error: 'server_error' });
})

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});