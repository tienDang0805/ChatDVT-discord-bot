import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { summarizeAiAttempts } from '../../shared/services/ai-usage';
import { WEB_CHAT_MODEL_FALLBACKS } from '../../config/constants';

const filters = z.object({
    days: z.enum(['1', '7', '30']).default('7'),
    guildId: z.string().regex(/^\d{17,20}$/).optional(),
});

export const discordAiUsageRoutes = Router();

discordAiUsageRoutes.get('/ai-usage', async (req, res) => {
    const parsed = filters.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: 'Choose a valid server and period.' });
    const until = new Date();
    const since = new Date(until.getTime() - Number(parsed.data.days) * 86_400_000);
    try {
        const [rows, first] = await Promise.all([
            prisma.discordAiAttempt.findMany({
                where: { createdAt: { gte: since, lte: until }, guildId: parsed.data.guildId },
                select: { guildId: true, entryPoint: true, model: true, durationMs: true, error: true,
                    inputTokens: true, outputTokens: true, totalTokens: true },
            }),
            prisma.discordAiAttempt.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
        ]);
        res.set('Cache-Control', 'private, no-store');
        return res.json({
            ...summarizeAiAttempts(rows),
            since, until, firstRecordedAt: first?.createdAt ?? null,
            textModelOrder: WEB_CHAT_MODEL_FALLBACKS,
        });
    } catch {
        return res.status(503).json({ error: 'AI usage storage is unavailable.' });
    }
});
