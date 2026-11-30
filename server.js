const express = require('express');
const { refreshEnergy, MAX_ENERGY, hitBlock } = require('./game-logic');
const { getBlocks, MINE_WIDTH } = require('./mine-map');

const app = express();
app.use(express.json());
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
    });
});

app.get('/api/map', (req, res) => {
    const { guildId, userId } = req.query;
    const mine = req.query.mine || 'copper_cave';
    const from = Number(req.query.from || 0);
    const to = Number(req.query.to || from + 19);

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

    const blocks = getBlocks(guildId, userId, mine, from, to);

    res.json({
        mine,
        width: MINE_WIDTH,
        from,
        to,
        blocks,
    });
});

app.post('/api/hit', (req, res) => {
    const { guildId, userId } = req.body;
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

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});