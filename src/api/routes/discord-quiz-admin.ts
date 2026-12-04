import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { quizStatuses } from '../../bot/services/quiz-history';
import { prisma } from '../../database/prisma';
import { handle } from '../control-center/http';

const snowflake = z.string().regex(/^\d{17,20}$/);
const scopeParams = z.object({ guildId: snowflake });
const detailParams = scopeParams.extend({ runId: snowflake });
const listQuery = z.object({
    days: z.coerce.number().refine(days => days === 7 || days === 30).default(30),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    status: z.enum(quizStatuses).optional(),
});
const pageSize = 15;
const dayMs = 86_400_000;
const utcOffsetMs = 7 * 3_600_000;
type Count = { count: bigint };

export const discordQuizAdminRoutes = Router();
discordQuizAdminRoutes.get('/servers/:guildId/quiz', handle(async (req, res) => {
    const scope = scopeParams.safeParse(req.params);
    const filter = listQuery.safeParse(req.query);
    if (!scope.success || !filter.success) return res.status(400).json({ error: 'Choose a valid server and Quiz filter.' });
    const { guildId } = scope.data;
    const { days, page, status } = filter.data;
    const now = new Date();
    const today = Math.floor((now.getTime() + utcOffsetMs) / dayMs) * dayMs - utcOffsetMs;
    const start = new Date(today - (days - 1) * dayMs);
    const period = { guildId, startedAt: { gte: start, lte: now } };
    const list = { ...period, status };
    const stateCounts = prisma.discordQuizRun.groupBy({ by: ['status'], where: period, _count: { _all: true } });
    const topicCounts = prisma.discordQuizRun.groupBy({ by: ['topic'], where: period, _count: { topic: true },
        orderBy: [{ _count: { topic: 'desc' } }, { topic: 'asc' }], take: 5 });
    const difficultyCounts = prisma.discordQuizRun.groupBy({ by: ['difficulty'], where: period, _count: { difficulty: true },
        orderBy: [{ _count: { difficulty: 'desc' } }, { difficulty: 'asc' }], take: 5 });
    const [states, [players], topics, difficulty, count, runs] = await prisma.$transaction([
        stateCounts,
        prisma.$queryRaw<Count[]>`
            SELECT COUNT(DISTINCT a."userId") AS count FROM "DiscordQuizAnswer" a
            JOIN "DiscordQuizQuestion" q ON q.id = a."questionId"
            JOIN "DiscordQuizRun" r ON r.id = q."runId"
            WHERE r."guildId" = ${guildId} AND r."startedAt" >= ${start} AND r."startedAt" <= ${now}`,
        topicCounts, difficultyCounts,
        prisma.discordQuizRun.count({ where: list }),
        prisma.discordQuizRun.findMany({ where: list, orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
            skip: (page - 1) * pageSize, take: pageSize, include: { _count: { select: { questions: true } } } }),
    ]);
    const runPlayers = new Map<string, number>();
    if (runs.length) {
        const rows = await prisma.$queryRaw<(Count & { runId: string })[]>`
            SELECT q."runId", COUNT(DISTINCT a."userId") AS count FROM "DiscordQuizAnswer" a
            JOIN "DiscordQuizQuestion" q ON q.id = a."questionId"
            WHERE q."runId" IN (${Prisma.join(runs.map(run => run.id))}) GROUP BY q."runId"`;
        for (const row of rows) runPlayers.set(row.runId, Number(row.count));
    }
    const byStatus = new Map(states.map(row => [row.status, row._count._all]));
    return res.json({
        totals: { started: states.reduce((sum, row) => sum + row._count._all, 0), active: byStatus.get('active') ?? 0,
            completed: byStatus.get('completed') ?? 0, cancelled: byStatus.get('cancelled') ?? 0,
            interrupted: byStatus.get('interrupted') ?? 0, players: Number(players.count) },
        topics: topics.map(row => ({ label: row.topic, count: row._count.topic })),
        difficulty: difficulty.map(row => ({ label: row.difficulty, count: row._count.difficulty })),
        runs: runs.map(({ _count, ...run }) => ({ ...run, questions: _count.questions, players: runPlayers.get(run.id) ?? 0 })),
        pagination: { page, pages: Math.ceil(count / pageSize), count },
    });
}));

discordQuizAdminRoutes.get('/servers/:guildId/quiz/:runId', handle(async (req, res) => {
    const scope = detailParams.safeParse(req.params);
    if (!scope.success) return res.status(400).json({ error: 'Choose a valid server and Quiz session.' });
    const { guildId, runId } = scope.data;
    const choiceCounts = prisma.discordQuizAnswer.groupBy({ by: ['questionId', 'choice'],
        where: { question: { runId, run: { guildId } } }, _count: { _all: true } });
    const [run, choices, [players], scores] = await prisma.$transaction([
        prisma.discordQuizRun.findFirst({ where: { id: runId, guildId }, include: { questions: { orderBy: { position: 'asc' } } } }),
        choiceCounts,
        prisma.$queryRaw<Count[]>`
            SELECT COUNT(DISTINCT a."userId") AS count FROM "DiscordQuizAnswer" a
            JOIN "DiscordQuizQuestion" q ON q.id = a."questionId"
            JOIN "DiscordQuizRun" r ON r.id = q."runId" WHERE r.id = ${runId} AND r."guildId" = ${guildId}`,
        prisma.$queryRaw<{ userId: string; username: string; correct: bigint; answers: bigint; elapsedMs: bigint }[]>`
            SELECT a."userId", MAX(a.username) AS username, COUNT(*) AS answers,
                SUM(CASE WHEN a.choice = q."correctAnswerIndex" THEN 1 ELSE 0 END) AS correct,
                SUM(CASE WHEN a.choice = q."correctAnswerIndex" THEN a."elapsedMs" ELSE 0 END) AS "elapsedMs"
            FROM "DiscordQuizAnswer" a JOIN "DiscordQuizQuestion" q ON q.id = a."questionId"
            JOIN "DiscordQuizRun" r ON r.id = q."runId"
            WHERE r.id = ${runId} AND r."guildId" = ${guildId} AND q."revealedAt" IS NOT NULL
            GROUP BY a."userId" ORDER BY correct DESC, "elapsedMs" ASC, a."userId" ASC LIMIT 100`,
    ]);
    if (!run) return res.status(404).json({ error: 'This Quiz session is unavailable for the selected server.' });
    const { questions, ...summary } = run;
    const byQuestion = new Map<string, Map<number, number>>();
    for (const choice of choices) {
        const counts = byQuestion.get(choice.questionId) ?? new Map<number, number>();
        counts.set(choice.choice, choice._count._all);
        byQuestion.set(choice.questionId, counts);
    }
    return res.json({
        run: { ...summary, questions: questions.length, players: Number(players.count) },
        questions: questions.map(row => {
            const options = JSON.parse(row.options) as string[];
            const counts = options.map((_, index) => byQuestion.get(row.id)?.get(index) ?? 0);
            return {
                id: row.id, position: row.position, question: row.question, options,
                responses: counts.reduce((sum, count) => sum + count, 0),
                correctAnswerIndex: row.revealedAt ? row.correctAnswerIndex : null,
                results: row.revealedAt ? { correct: counts[row.correctAnswerIndex], options: counts } : null,
            };
        }),
        leaderboard: scores.map(row => ({ ...row, correct: Number(row.correct), answers: Number(row.answers), elapsedMs: Number(row.elapsedMs) })),
    });
}));
