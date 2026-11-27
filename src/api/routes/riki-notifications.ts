import { DiscordAPIError, EmbedBuilder } from 'discord.js';
import { Router } from 'express';
import { bot } from '../../bot/client';
import { rikiScheduleButton } from '../../bot/services/riki-class-monitor/notification';
import {
    canSendRikiNotification, discordId, getRikiSettings, rikiSettingsSchema, saveRikiSettings,
} from '../../bot/services/riki-class-monitor/settings';

const router = Router();
const base = '/admin/notifications/riki';

async function findDestination(guildId: string, channelId: string) {
    const guild = bot.guilds.cache.get(guildId);
    if (!guild) return null;
    if (!guild.members.me) await guild.members.fetchMe();
    const channel = await guild.channels.fetch(channelId, { force: true });
    return channel?.isSendable() && channel.guildId === guildId && canSendRikiNotification(channel)
        ? channel : null;
}

router.post(`${base}/test`, async (req, res) => {
    const destination = rikiSettingsSchema.pick({ guildId: true, channelId: true }).safeParse(req.body);
    if (!destination.success) return res.status(400).json({ error: 'INVALID_DESTINATION' });
    if (!bot.isReady()) return res.status(503).json({ error: 'BOT_OFFLINE' });
    const { guildId, channelId } = destination.data;
    try {
        const channel = await findDestination(guildId, channelId);
        if (!channel) return res.status(422).json({ error: 'INVALID_DESTINATION' });
        const message = await channel.send({
            embeds: [new EmbedBuilder().setColor(0x0F9D85)
                .setTitle('Kiểm thử · Riki Class Monitor')
                .setDescription('ChatDVT đã gửi được thông báo tới kênh này.')
                .setFooter({ text: 'Lịch N5 · Quận 1, TP.HCM' })
                .setTimestamp()],
            components: [rikiScheduleButton()],
            allowedMentions: { parse: [] },
        });
        res.json({ messageId: message.id });
    } catch (error) {
        const invalid = error instanceof DiscordAPIError && [403, 404].includes(error.status);
        res.status(invalid ? 422 : 502).json({ error: invalid ? 'INVALID_DESTINATION' : 'TEST_SEND_FAILED' });
    }
});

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
            if (!(await findDestination(settings.guildId, settings.channelId))) {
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
