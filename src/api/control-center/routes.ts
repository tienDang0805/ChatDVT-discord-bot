import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { bot } from '../../bot/client';
import { geminiBotService } from '../../bot/services/gemini-bot';
import { createChatDvtAdminRoutes } from '../routes/chatdvt-admin';
import { discordRootPromptRoutes } from '../routes/discord-root-prompt';
import { discordAiUsageRoutes } from '../routes/discord-ai-usage';
import { discordQuizAdminRoutes } from '../routes/discord-quiz-admin';
import { requireAdminSession } from './session';
import { report } from './website';
import { deviceExcluded, setDeviceExcluded } from './traffic-quality';
import { checkStorage } from './health';
import { careerRoutes } from './career';
import { handle } from './http';

export const controlCenterRoutes = Router();
controlCenterRoutes.use(requireAdminSession);
controlCenterRoutes.use('/chatdvt', createChatDvtAdminRoutes(bot, (guild, feature) => geminiBotService.previewSystemPrompt(guild, feature)));
controlCenterRoutes.use('/chatdvt', discordQuizAdminRoutes);
controlCenterRoutes.use('/chatdvt', discordAiUsageRoutes);
controlCenterRoutes.use('/chatdvt', discordRootPromptRoutes);

for (const route of ['analytics', 'cv'] as const) {
    controlCenterRoutes.get(`/website/${route}`, handle(async (req, res) => {
        const result = await report(req.query, route === 'cv');
        return result ? res.json(result) : res.status(400).json({ error: 'Choose a valid date range of up to 366 days.' });
    }));
}

controlCenterRoutes.use('/website/career', careerRoutes);

controlCenterRoutes.get('/system/activity', handle(async (_req, res) => {
    res.json(await prisma.adminActivity.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100,
    }));
}));

const trackingPreference = z.object({ excluded: z.boolean() }).strict();
controlCenterRoutes.get('/website/tracking-preference', (req, res) => res.json({ excluded: deviceExcluded(req) }));
controlCenterRoutes.put('/website/tracking-preference', handle(async (req, res) => {
    const preference = trackingPreference.safeParse(req.body);
    if (!preference.success) return res.sendStatus(400);
    await setDeviceExcluded(req, res, preference.data.excluded);
    return res.json(preference.data);
}));

controlCenterRoutes.get('/system/health', async (_req, res) => {
    const storage = await checkStorage();
    const ping = bot.ws.ping;
    const connected = bot.isReady();
    res.json({
        api: 'reachable',
        ...storage,
        discord: connected ? 'connected' : 'disconnected',
        discordPingMs: connected && Number.isFinite(ping) && ping >= 0 ? Math.round(ping) : null,
        checkedAt: new Date().toISOString(),
    });
});

const guildId = z.string().regex(/^(?:global|\d{17,20})$/);
controlCenterRoutes.get('/chatdvt/configuration/credential', handle(async (req, res) => {
    const parsed = guildId.safeParse(req.query.guildId);
    if (!parsed.success) return res.sendStatus(400);
    const selected = parsed.data === 'global'
        ? await prisma.botConfig.findUnique({ where: { key: 'global' }, select: { geminiApiKey: true } })
        : await prisma.guildConfig.findUnique({ where: { guildId: parsed.data }, select: { geminiApiKey: true } });
    return res.json({ configured: Boolean(selected?.geminiApiKey) });
}));

const historyQuery = z.object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    search: z.string().trim().max(120).default(''),
});
controlCenterRoutes.get('/chatdvt/conversations/facebook', handle(async (req, res) => {
    const query = historyQuery.safeParse(req.query);
    if (!query.success) return res.sendStatus(400);
    const { page, search } = query.data;
    const where = search ? { OR: [{ message: { contains: search } }, { response: { contains: search } }] } : {};
    const [data, totalRecords] = await Promise.all([
        prisma.fbChatLog.findMany({
            where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 20, take: 20,
            select: { id: true, message: true, response: true, type: true, createdAt: true },
        }),
        prisma.fbChatLog.count({ where }),
    ]);
    res.json({ data, pagination: { current: page, total: Math.ceil(totalRecords / 20), totalRecords } });
}));
