const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { mineShards, sellShards, upgradePickaxe } = require('./game-logic');

function openMinePanel(interaction) {
    const mineButton = new ButtonBuilder()
        .setCustomId('mine')
        .setLabel('Mine')
        .setStyle(ButtonStyle.Primary);

    const sellButton = new ButtonBuilder()
        .setCustomId('sell')
        .setLabel('Sell shards')
        .setStyle(ButtonStyle.Success);

    const upgradeButton = new ButtonBuilder()
        .setCustomId('upgrade')
        .setLabel('Upgrade pickaxe')
        .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(mineButton, sellButton, upgradeButton);
    return interaction.reply({
        content: 'Tap Mine to dig for shards!',
        components: [row],
        flags: MessageFlags.Ephemeral,
    });
}

function mine(interaction) {
    const result = mineShards(interaction.guildId, interaction.user.id);

    if (!result.ok) {
        return interaction.update({ content: 'Out of energy!' });
    }

    return interaction.update({
        content: `You found ${result.found} shards. Total: ${result.user.shards}. Energy: ${result.user.energy}. Pickaxe: ${result.user.pickaxe}`,
    });
}

function sell(interaction) {
    const result = sellShards(interaction.guildId, interaction.user.id);

    if (!result.ok) {
        return interaction.update({ content: 'You have no shards to sell.' });
    }

    return interaction.update({
        content: `Sold ${result.sold} shards for ${result.earned} coins. Coins: ${result.user.coins}.`,
    });
}

function upgrade(interaction) {
    const result = upgradePickaxe(interaction.guildId, interaction.user.id);

    if (!result.ok) {
        return interaction.update({
            content: `You need ${result.cost} coins to upgrade (you have ${result.user.coins}).`,
        });
    }

    return interaction.update({
        content: `Pickaxe upgraded to level ${result.user.pickaxe}! Coins left: ${result.user.coins}.`,
    });
}

function handleButton(interaction) {
    if (interaction.customId === 'mine') {
        return mine(interaction);
    }

    if (interaction.customId === 'sell') {
        return sell(interaction);
    }

    if (interaction.customId === 'upgrade') {
        return upgrade(interaction);
    }
}

module.exports = { openMinePanel, handleButton };