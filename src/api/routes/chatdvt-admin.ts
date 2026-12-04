import { Prisma } from '@prisma/client';
import { DiscordAPIError, type Client, type Guild } from 'discord.js';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { handle } from '../control-center/http';

const snowflake = z.string().regex(/^\d{17,20}$/);
const usageQuery = z.object({ days: z.coerce.number().refine(days => days === 7 || days === 30).default(7), guildId: snowflake.optional() });
const memberQuery = z.object({ after: snowflake.optional(), search: z.string().trim().max(100).default('') });
const promptQuery = z.object({
    guildId: z.union([snowflake, z.literal('global')]).default('global'),
    feature: z.enum(['global', 'quiz', 'catchTheWord', 'pet', 'pkGame', 'videoAnalysis', 'imageAnalysis']).default('global'),
});
const pageSize = 24;
const DAY_MS = 86_400_000;
const VIETNAM_OFFSET_MS = 7 * 3_600_000;

async function usageReport({ days, guildId }: z.infer<typeof usageQuery>, now: Date) {
    const today = Math.floor((now.getTime() + VIETNAM_OFFSET_MS) / DAY_MS) * DAY_MS;
    const firstDay = today - (days - 1) * DAY_MS;
    const start = new Date(firstDay - VIETNAM_OFFSET_MS);
    const scope = guildId ? Prisma.sql`AND "guildId" = ${guildId}` : Prisma.empty;
    const window = Prisma.sql`"createdAt" >= ${start} AND "createdAt" <= ${now}`;
    // Prisma stores SQLite DateTime values as Unix milliseconds.
    const localDay = Prisma.sql`date("createdAt" / 1000.0, 'unixepoch', '+7 hours')`;
    type DiscordDaily = { date: string; type: string; count: bigint };
    type FacebookDaily = { date: string; count: bigint };

    const [discordRows, [{ count: discordUsers }], facebookRows = []] = await prisma.$transaction([
        prisma.$queryRaw<DiscordDaily[]>`
            SELECT ${localDay} AS date, type, COUNT(*) AS count FROM "ChatLog"
            WHERE ${window} ${scope} GROUP BY date, type`,
        prisma.$queryRaw<{ count: bigint }[]>`
            SELECT COUNT(DISTINCT "userId") AS count FROM "ChatLog" WHERE ${window} ${scope}`,
        ...(guildId ? [] : [prisma.$queryRaw<FacebookDaily[]>`
            SELECT ${localDay} AS date, COUNT(*) AS count FROM "FbChatLog" WHERE ${window} GROUP BY date`]),
    ]);

    const trend = Array.from({ length: days }, (_, index) => ({
        date: new Date(firstDay + index * DAY_MS).toISOString().slice(0, 10), discord: 0, facebook: 0,
    }));
    const byDay = new Map(trend.map(day => [day.date, day]));
    const byType = new Map<string, number>();
    let discord = 0;
    let facebook = 0;
    for (const row of discordRows) {
        const count = Number(row.count);
        const day = byDay.get(row.date);
        if (day) day.discord += count;
        byType.set(row.type, (byType.get(row.type) ?? 0) + count);
        discord += count;
    }
    for (const row of facebookRows) {
        const count = Number(row.count);
        const day = byDay.get(row.date);
        if (day) day.facebook = count;
        facebook += count;
    }
    return {
        discord, facebook: guildId ? null : facebook, discordUsers: Number(discordUsers), trend,
        types: [...byType].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
            .map(([type, count]) => ({ type, count })),
    };
}

type Member = { id: string; displayName: string; username: string | null; avatar: string | null };

async function liveMembers(guild: Guild, { after, search }: z.infer<typeof memberQuery>) {
    if (search && snowflake.safeParse(search).success) {
        try {
            const member = await guild.members.fetch({ user: search, cache: false, force: true });
            return { members: [member], next: null, limited: false };
        } catch (error) {
            if (error instanceof DiscordAPIError && error.code === 10007) return { members: [], next: null, limited: false };
            throw error;
        }
    }
    const result = search
        ? await guild.members.search({ query: search, limit: pageSize + 1, cache: false })
        : await guild.members.list({ after, limit: pageSize + 1, cache: false });
    const members = [...result.values()].slice(0, pageSize);
    const hasMore = result.size > pageSize;
    return { members, next: !search && hasMore ? members[pageSize - 1].id : null, limited: Boolean(search && hasMore) };
}

async function recordedMembers(guildId: string, { after, search }: z.infer<typeof memberQuery>) {
    const recorded = await prisma.$queryRaw<{ id: string; username: string | null }[]>`
        WITH members AS (
            SELECT "userId" AS id FROM "ChatLog" WHERE "guildId" = ${guildId}
            UNION
            SELECT "userId" AS id FROM "DiscordMemberActivity" WHERE "guildId" = ${guildId}
        ), names AS (
            SELECT id, (SELECT username FROM "ChatLog" log
                WHERE log."guildId" = ${guildId} AND log."userId" = members.id AND log.username <> 'User'
                ORDER BY log."createdAt" DESC, log.id DESC LIMIT 1) AS username
            FROM members WHERE id > ${after ?? ''}
        )
        SELECT names.id, names.username FROM names
        LEFT JOIN "UserIdentity" profile ON profile."userId" = names.id
        WHERE ${search} = '' OR instr(names.id, ${search}) > 0 OR instr(lower(names.username), lower(${search})) > 0
            OR instr(lower(profile.nickname), lower(${search})) > 0
        ORDER BY names.id LIMIT ${pageSize + 1}`;
    return {
        members: recorded.slice(0, pageSize).map(({ id, username }) => ({ id, username, displayName: username ?? id, avatar: null })),
        next: recorded.length > pageSize ? recorded[pageSize - 1].id : null,
        limited: false,
    };
}

async function memberPage(guild: Guild | undefined, guildId: string, query: z.infer<typeof memberQuery>) {
    let directory: { members: Member[]; next: string | null; limited: boolean; source: 'discord' | 'recorded' } | undefined;
    if (guild?.available) {
        const live = await liveMembers(guild, query).catch(() => null);
        if (live) directory = { ...live, source: 'discord', members: live.members.filter(member => !member.user.bot).map(member => ({
            id: member.id, username: member.user.username, displayName: member.displayName, avatar: member.displayAvatarURL({ size: 64 }),
        })) };
    }
    directory ??= { ...await recordedMembers(guildId, query), source: 'recorded' };

    const ids = directory.members.map(member => member.id);
    const [profiles, counts] = await Promise.all([
        prisma.userIdentity.findMany({ where: { userId: { in: ids } }, select: { userId: true, nickname: true, signature: true } }),
        prisma.chatLog.groupBy({ by: ['userId'], where: { guildId, userId: { in: ids } }, _count: { _all: true }, _max: { createdAt: true } }),
    ]);
    const byId = new Map(profiles.map(profile => [profile.userId, profile]));
    const countsById = new Map(counts.map(count => [count.userId, count]));
    return {
        ...directory,
        members: directory.members.map(member => ({
            ...member,
            nickname: byId.get(member.id)?.nickname ?? '',
            signature: byId.get(member.id)?.signature ?? '',
            usage: countsById.get(member.id)?._count._all ?? 0,
            lastActivity: countsById.get(member.id)?._max.createdAt ?? null,
        })),
    };
}

export function createChatDvtAdminRoutes(
    bot: Pick<Client, 'guilds' | 'isReady'>,
    previewPrompt: (guildId: string, feature: string) => Promise<string>,
    now = () => new Date(),
) {
    const router = Router();
    router.get('/usage', handle(async (req, res) => {
        const query = usageQuery.safeParse(req.query);
        if (!query.success) return res.status(400).json({ error: 'Choose a valid server and period.' });
        return res.json(await usageReport(query.data, now()));
    }));

    router.get('/servers', handle(async (_req, res) => {
        const [logged, configured, quizServers] = await Promise.all([
            prisma.chatLog.groupBy({ by: ['guildId'], _count: { _all: true }, _max: { createdAt: true } }),
            prisma.guildConfig.findMany({ select: { guildId: true } }),
            prisma.discordQuizRun.groupBy({ by: ['guildId'] }),
        ]);
        const ready = bot.isReady();
        const counts = new Map(logged.map(item => [item.guildId, item]));
        const ids = new Set([...bot.guilds.cache.keys(), ...[...logged, ...configured, ...quizServers].map(item => item.guildId)]);
        const servers = [...ids].filter(id => snowflake.safeParse(id).success).map(id => {
            const guild = bot.guilds.cache.get(id);
            const stat = counts.get(id);
            return {
                id, name: guild?.name ?? null, icon: guild?.iconURL({ size: 64 }) ?? null,
                status: guild ? (ready && guild.available ? 'connected' : 'unavailable') : 'recorded',
                memberCount: ready && guild?.available ? guild.memberCount : null,
                usage: stat?._count._all ?? 0, lastActivity: stat?._max.createdAt ?? null,
            };
        }).sort((a, b) => Number(b.status === 'connected') - Number(a.status === 'connected') ||
            (a.name ?? a.id).localeCompare(b.name ?? b.id, 'vi'));
        return res.json({ ready, servers });
    }));

    router.get('/servers/:guildId/members', handle(async (req, res) => {
        const guildId = snowflake.safeParse(req.params.guildId);
        const query = memberQuery.safeParse(req.query);
        if (!guildId.success || !query.success) return res.status(400).json({ error: 'Choose a valid Discord server or search.' });
        const guild = bot.isReady() ? bot.guilds.cache.get(guildId.data) : undefined;
        return res.json(await memberPage(guild, guildId.data, query.data));
    }));

    router.get('/prompts/discord', handle(async (req, res) => {
        const query = promptQuery.safeParse(req.query);
        if (!query.success) return res.status(400).json({ error: 'Choose a valid Discord server and prompt.' });
        const { guildId, feature } = query.data;
        const scope = guildId === 'global' ? '' : guildId;
        const config = scope
            ? await prisma.guildConfig.findUnique({ where: { guildId }, select: { systemPrompts: true } })
            : await prisma.botConfig.findUnique({ where: { key: 'global' }, select: { systemPrompts: true } });
        let configured: unknown = null;
        if (config) {
            try {
                const value: unknown = JSON.parse(config.systemPrompts)?.[feature];
                if ((typeof value === 'string' && value.trim()) || (value && typeof value === 'object' && Object.keys(value).length)) configured = value;
            } catch {
                // The runtime preview applies the existing fallback for malformed stored data.
            }
        }
        return res.json({ configured, preview: await previewPrompt(scope, feature) });
    }));
    return router;
}
