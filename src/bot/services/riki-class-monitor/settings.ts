import { ChannelType, GuildBasedChannel, PermissionFlagsBits } from 'discord.js';
import { z } from 'zod';
import { prisma } from '../../../database/prisma';

export const discordId = z.string().regex(/^\d{17,20}$/);
export const rikiSettingsSchema = z.object({
    enabled: z.boolean(),
    guildId: discordId,
    channelId: discordId,
});
export type RikiSettings = z.infer<typeof rikiSettingsSchema>;

export async function getRikiSettings(): Promise<RikiSettings | null> {
    const saved = await prisma.rikiNotificationSetting.findUnique({
        where: { id: 1 },
        select: { enabled: true, guildId: true, channelId: true },
    });
    if (saved) return saved;
    const legacy = rikiSettingsSchema.safeParse({
        enabled: true,
        guildId: process.env.RIKI_MONITOR_GUILD_ID?.trim(),
        channelId: process.env.RIKI_MONITOR_CHANNEL_ID?.trim(),
    });
    return legacy.success ? legacy.data : null;
}

export async function saveRikiSettings(settings: RikiSettings) {
    await prisma.rikiNotificationSetting.upsert({
        where: { id: 1 }, create: { id: 1, ...settings }, update: settings,
    });
    return settings;
}

export function canSendRikiNotification(channel: GuildBasedChannel) {
    const me = channel.guild.members.me;
    return me !== null &&
        (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement) &&
        channel.permissionsFor(me).has([
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.EmbedLinks,
        ]);
}
