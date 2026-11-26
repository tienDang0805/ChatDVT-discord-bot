import { DiscordAPIError } from 'discord.js';
import { Router } from 'express';
import { bot } from '../../bot/client';
import {
    canSendRikiNotification, discordId, getRikiSettings, rikiSettingsSchema, saveRikiSettings,
} from '../../bot/services/riki-class-monitor/settings';

const router = Router();
const base = '/admin/notifications/riki';

router.get(base, async (_req, res) => {
    try {
        res.json(await getRikiSettings());
    } catch {
        res.status(500).json({ error: 'SETTINGS_UNAVAILABLE' });
    }
});

router.get(`${base}/guilds/:guildId/channels`, async (req, res) => {
    const guildId = discordId.safeParse(req.params.guildId);
    if (!guildId.success) return res.status(400).json({ error: 'INVALID_DESTINATION' });
    if (!bot.isReady()) return res.status(503).json({ error: 'BOT_OFFLINE' });
    const guild = bot.guilds.cache.get(guildId.data);
    if (!guild) return res.status(404).json({ error: 'INVALID_DESTINATION' });

    try {
        if (!guild.members.me) await guild.members.fetchMe();
        const channels = await guild.channels.fetch();
        res.json([...channels.values()]
            .flatMap(channel => channel && canSendRikiNotification(channel)
                ? [{ id: channel.id, name: channel.name, category: channel.parent?.name ?? null }]
                : [])
            .sort((a, b) => (a.category ?? '').localeCompare(b.category ?? '') || a.name.localeCompare(b.name)));
    } catch {
        res.status(502).json({ error: 'CHANNELS_UNAVAILABLE' });
    }
});

router.put(base, async (req, res) => {
    const result = rikiSettingsSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ error: 'INVALID_DESTINATION' });
    const settings = result.data;

    try {
        const current = await getRikiSettings();
        const pausingCurrent = !settings.enabled && settings.guildId === current?.guildId &&
            settings.channelId === current.channelId;
        if (!pausingCurrent) {
            if (!bot.isReady()) return res.status(503).json({ error: 'BOT_OFFLINE' });
            const guild = bot.guilds.cache.get(settings.guildId);
            if (!guild) return res.status(422).json({ error: 'INVALID_DESTINATION' });
            if (!guild.members.me) await guild.members.fetchMe();
            const channel = await guild.channels.fetch(settings.channelId, { force: true });
            if (!channel || channel.guildId !== settings.guildId || !canSendRikiNotification(channel)) {
                return res.status(422).json({ error: 'INVALID_DESTINATION' });
            }
        }
        res.json(await saveRikiSettings(settings));
    } catch (error) {
        if (error instanceof DiscordAPIError) {
            const invalid = [403, 404].includes(error.status);
            return res.status(invalid ? 422 : 502).json({ error: invalid ? 'INVALID_DESTINATION' : 'CHANNELS_UNAVAILABLE' });
        }
        res.status(500).json({ error: 'SETTINGS_UNAVAILABLE' });
    }
});

export default router;
