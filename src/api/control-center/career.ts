import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { dateOnly, recruitingSources, websiteDateRange } from './website';
import { handle } from './http';

const placement = z.enum([...recruitingSources, 'google', 'other']);
const careerOutcome = z.object({
    id: z.string().uuid(),
    kind: z.enum(['recruiter_contact', 'interview']),
    date: dateOnly.refine(value => value <= new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)),
    source: placement.nullable(),
}).strict();

const portfolioPages = ['/', '/en', '/en/', '/me', '/me/', '/en/me', '/en/me/'];
const filters = z.object({
    tagged: z.enum(['true', 'false']).optional(),
    source: z.string().max(100).regex(/^[a-z0-9.-]+$/).optional(),
});

type Counts = { source: string; visits: bigint; downloads: bigint; contacts: bigint };
type Journey = {
    id: number; entry: string; source: string; campaign: string | null; referrerHost: string | null;
    network: string | null; locationCity: string | null; locationRegion: string | null; locationCountry: string | null;
    deviceType: string | null; operatingSystem: string | null; browser: string | null;
    startedAt: bigint; portfolio: string; downloaded: number; contacted: number;
};

async function careerReport(query: unknown) {
    const dates = websiteDateRange(query);
    const parsed = filters.safeParse(query);
    if (!dates || !parsed.success) return null;

    const taggedOnly = parsed.data.tagged === 'true' ? Prisma.sql`WHERE "campaign" = 'recruiting'` : Prisma.empty;
    const sourceFilter = parsed.data.source ? Prisma.sql`WHERE source = ${parsed.data.source}` : Prisma.empty;
    const sessions = Prisma.sql`
        WITH events AS (
            SELECT id, "visitorId", "sessionId", "createdAt", kind, path, source, network, campaign, "referrerHost",
                "locationCity", "locationRegion", "locationCountry", "deviceType", "operatingSystem", browser
            FROM "WebsiteEvent" e
            WHERE "classified" = true AND "createdAt" >= ${dates.startMs} AND "createdAt" < ${dates.endMs}
              AND kind IN ('page_view', 'cv_download', 'contact_click')
              AND NOT EXISTS (SELECT 1 FROM "WebsiteVisitorExclusion" x WHERE x."visitorId" = e."visitorId")
        ), activity AS (
            SELECT "visitorId", "sessionId",
                MIN(CASE WHEN kind = 'page_view' AND path IN (${Prisma.join(portfolioPages)}) THEN id END) AS portfolioId,
                MAX(kind = 'cv_download') AS downloaded, MAX(kind = 'contact_click') AS contacted
            FROM events GROUP BY "visitorId", "sessionId" HAVING portfolioId IS NOT NULL
        ), landing AS (
            SELECT *, ROW_NUMBER() OVER (
                PARTITION BY "visitorId", "sessionId" ORDER BY "createdAt", id
            ) AS pageNumber
            FROM events WHERE kind = 'page_view'
        ), journeys AS (
            SELECT l.id, l.path entry, p.path portfolio, l."createdAt" startedAt, l.network, l.campaign,
                l."locationCity", l."locationRegion", l."locationCountry", l."deviceType", l."operatingSystem", l.browser,
                COALESCE(l."referrerHost", CASE WHEN l.campaign IS NULL AND l.source <> 'direct' THEN l.source END) AS "referrerHost",
                CASE
                    WHEN l.campaign = 'recruiting' THEN l.source
                    WHEN l.source IN ('linkedin.com', 'lnkd.in') OR l.source LIKE '%.linkedin.com' THEN 'linkedin'
                    WHEN l.source = 'github.com' OR l.source LIKE '%.github.com' THEN 'github'
                    WHEN l.source IN ('google.com', 'google.com.vn', 'google.co.uk', 'google.ca', 'google.fr', 'google.de')
                      OR l.source LIKE '%.google.com' OR l.source LIKE '%.google.com.vn' OR l.source LIKE '%.google.co.uk' THEN 'google'
                    ELSE l.source
                END AS source, a.downloaded, a.contacted
            FROM activity a
            JOIN landing l USING ("visitorId", "sessionId")
            JOIN events p ON p.id = a.portfolioId
            WHERE l.pageNumber = 1
        ), scoped AS (SELECT * FROM journeys ${taggedOnly})
    `;

    const [counts, recent, outcomeCounts, outcomes] = await prisma.$transaction([
        prisma.$queryRaw<Counts[]>`${sessions}
            SELECT source, COUNT(*) visits, SUM(downloaded) downloads, SUM(contacted) contacts
            FROM scoped GROUP BY source ORDER BY visits DESC, source`,
        prisma.$queryRaw<Journey[]>`${sessions}
            SELECT * FROM scoped ${sourceFilter} ORDER BY startedAt DESC, id DESC LIMIT 25`,
        prisma.$queryRaw<{ kind: string; count: bigint }[]>`
            SELECT kind, COUNT(*) count FROM "CareerOutcome"
            WHERE date >= ${dates.from} AND date <= ${dates.to} GROUP BY kind`,
        prisma.careerOutcome.findMany({
            where: { date: { gte: dates.from, lte: dates.to } }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 25,
            select: { id: true, date: true, kind: true, source: true },
        }),
    ]);
    return {
        sources: counts.map(row => ({
            source: row.source, visits: Number(row.visits), downloads: Number(row.downloads), contacts: Number(row.contacts),
        })),
        journeys: recent.map(row => ({
            ...row,
            startedAt: new Date(Number(row.startedAt)).toISOString(),
            downloaded: Boolean(row.downloaded),
            contacted: Boolean(row.contacted),
        })),
        outcomeCounts: Object.fromEntries(outcomeCounts.map(row => [row.kind, Number(row.count)])),
        outcomes,
    };
}

export const careerRoutes = Router();
careerRoutes.get('/', handle(async (req, res) => {
    const result = await careerReport(req.query);
    return result ? res.json(result) : res.status(400).json({ error: 'Choose a valid date range of up to 366 days.' });
}));

careerRoutes.post('/outcomes', handle(async (req, res) => {
    const parsed = careerOutcome.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const record = await prisma.careerOutcome.upsert({ where: { id: parsed.data.id }, create: parsed.data, update: {} });
    return res.json(record);
}));

careerRoutes.delete('/outcomes/:id', handle(async (req, res) => {
    const id = z.string().uuid().safeParse(req.params.id);
    if (!id.success) return res.sendStatus(400);
    await prisma.careerOutcome.deleteMany({ where: { id: id.data } });
    return res.sendStatus(204);
}));
