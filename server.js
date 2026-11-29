const express = require('express');
const { refreshEnergy, MAX_ENERGY } = require('./game-logic');

const app = express();
const PORT = 3000;

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/api/player', (req, res) => {
    const { guildId, userId } = req.query;
    if (!guildId || !userId) {
        return res.status(400).json({ error: 'guildId and userId are required '});
    }

    const user = refreshEnergy(guildId, userId);
    res.json({
        coins: user.coins,
        energy: user.energy,
        maxEnergy: MAX_ENERGY,
        pickaxe: user.pickaxe,
        shards: user.shards,
    })
})

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});