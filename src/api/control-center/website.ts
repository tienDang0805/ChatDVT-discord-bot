import { createHash, randomUUID } from 'crypto';
import { readFileSync } from 'fs';
import path from 'path';
import { Router, type Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { createRateLimiter } from '../middleware/security';
import { readCookie } from '../middleware/auth';
import { eligibleTraffic, visitMetadataFields } from './traffic-quality';

const uuid = z.string().uuid();
const source = z.string().max(100).regex(/^[a-z0-9.-]+$/);
const hostname = z.string().max(100).regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/);
export const recruitingSources = ['linkedin', 'github', 'email', 'job-board'] as const;
const taggedSource = z.enum(recruitingSources);
const sitePath = z.string().max(180).regex(/^\/(?:en(?:\/|$))?(?:(?:me|blog(?:\/[a-zA-Z0-9_-]+)?|playground|apps(?:\/td-wallpaperengine)?|discord|chat|ecosystem)\/?)?$/);
const event = z.object({
    kind: z.enum(['page_view', 'project_view', 'contact_click', 'github_click', 'external_link_click']),
    path: sitePath,
    ipadDesktopMode: z.literal(true).optional(),
}).strict();

function visitor(req: Request) {
    const visitorId = uuid.safeParse(readCookie(req, 'dvt_visitor'));
    const sessionId = uuid.safeParse(readCookie(req, 'dvt_visit'));
    const attribution = source.safeParse(readCookie(req, 'dvt_source'));
    const tagged = readCookie(req, 'dvt_campaign') === 'recruiting' && taggedSource.safeParse(attribution.data).success;
    const referrer = hostname.safeParse(readCookie(req, 'dvt_referrer'));
    return {
        visitorId: visitorId.success ? visitorId.data : randomUUID(),
        sessionId: sessionId.success ? sessionId.data : randomUUID(),
        source: attribution.success && (tagged || hostname.safeParse(attribution.data).success) ? attribution.data : 'direct',
        campaign: tagged ? 'recruiting' : null,
        referrerHost: referrer.success ? referrer.data : null,
    };
}

const filename = 'Dang_Van_Tien_CV_Public.pdf';
export const cvPaths = ['/api/website/cv/download', `/downloads/${filename}`];
const cvFile = path.resolve(__dirname, '../../../client/public/downloads', filename);
const builtCvFile = path.resolve(__dirname, '../../../client/dist/downloads', filename);
let cv: { bytes: Buffer; version: string } | undefined;

export function currentCv() {
    if (!cv) {
        let bytes: Buffer;
        try {
            bytes = readFileSync(builtCvFile);
        } catch {
            bytes = readFileSync(cvFile);
        }
        cv = { bytes, version: createHash('sha256').update(bytes).digest('hex').slice(0, 16) };
    }
    return cv;
}

export const publicWebsiteRoutes = Router();
const limitEvents = createRateLimiter({ max: 180, windowMs: 60_000 });
publicWebsiteRoutes.post('/api/website/events', limitEvents, async (req, res) => {
    if (['cross-site', 'same-site'].includes(req.get('Sec-Fetch-Site') ?? '')) return res.sendStatus(403);
    const parsed = event.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const { ipadDesktopMode, ...data } = parsed.data;
    const quality = eligibleTraffic(req, ipadDesktopMode);
    if (!quality || !uuid.safeParse(readCookie(req, 'dvt_visit')).success || !uuid.safeParse(readCookie(req, 'dvt_visitor')).success) return res.sendStatus(204);
    try {
        await prisma.websiteEvent.create({ data: { ...data, ...visitor(req), ...quality } });
        return res.sendStatus(204);
    } catch {
        return res.sendStatus(503);
    }
});

publicWebsiteRoutes.get(cvPaths, (req, res) => {
    let document: ReturnType<typeof currentCv>;
    try {
        document = currentCv();
    } catch {
        return res.sendStatus(404);
    }
    const quality = eligibleTraffic(req);
    if (req.method === 'GET' && quality) {
        res.once('finish', () => {
            if (res.statusCode !== 200) return;
            let referrer = '/me';
            try {
                const referrerPath = new URL(req.get('Referer') ?? '').pathname;
                if (referrerPath === '/en/me') referrer = referrerPath;
            } catch { /* A direct download has no referring page. */ }
            void prisma.websiteEvent.create({
                data: { kind: 'cv_download', path: referrer, version: document.version, ...visitor(req), ...quality },
            }).catch(() => console.error('[Website] Could not record a CV download'));
        });
    }
    res.attachment(filename).set('Cache-Control', 'private, no-store').send(document.bytes);
});

const day = 86_400_000;
const offset = 7 * 60 * 60 * 1000;
export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const parsed = new Date(value);
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
});
const rangeQuery = z.object({ from: dateOnly, to: dateOnly });

export function websiteDateRange(query: unknown) {
    const parsed = rangeQuery.safeParse(query);
    if (!parsed.success) return null;
    const from = +new Date(parsed.data.from) - offset;
    const to = +new Date(parsed.data.to) - offset + day;
    if (from >= to || to - from > 366 * day) return null;
    return { ...parsed.data, startMs: from, endMs: to };
}

export async function report(query: unknown, downloads: boolean) {
    const dates = websiteDateRange(query);
    if (!dates) return null;
    const { startMs: from, endMs: to } = dates;
    const start = new Date(from).toISOString();
    const end = new Date(to).toISOString();
    const exclusions = await prisma.websiteVisitorExclusion.findMany({ select: { visitorId: true } });
    const excluded = exclusions.map(record => record.visitorId);
    const baseRange = Prisma.sql`"createdAt" >= ${from} AND "createdAt" < ${to}`;
    const visitorScope = excluded.length ? Prisma.sql`AND "visitorId" NOT IN (${Prisma.join(excluded)})` : Prisma.empty;
    const range = Prisma.sql`${baseRange} AND "classified" = true ${visitorScope}`;
    const kind = downloads ? 'cv_download' : 'page_view';
    const scope = Prisma.sql`${range} AND "kind" = ${kind}`;
    const where = { classified: true, ...(excluded.length ? { visitorId: { notIn: excluded } } : {}), createdAt: { gte: new Date(start), lt: new Date(end) }, ...(downloads ? { kind } : {}) };
    const [totals, daily, pages, sources, networks, recent, versions, unclassified] = await Promise.all([
        prisma.$queryRaw<Array<{ visitors: bigint; sessions: bigint; views: bigint }>>`
            SELECT COUNT(DISTINCT "visitorId") visitors, COUNT(DISTINCT "sessionId") sessions, COUNT(*) views
            FROM "WebsiteEvent" WHERE ${scope}`,
        prisma.$queryRaw<Array<{ date: string; count: bigint }>>`
            SELECT date("createdAt" / 1000, 'unixepoch', '+7 hours') date, COUNT(*) count
            FROM "WebsiteEvent" WHERE ${scope} GROUP BY 1 ORDER BY 1`,
        prisma.$queryRaw<Array<{ label: string; count: bigint }>>`
            SELECT "path" label, COUNT(*) count FROM "WebsiteEvent"
            WHERE ${scope} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10`,
        prisma.$queryRaw<Array<{ label: string; count: bigint }>>`
            SELECT "source" label, COUNT(*) count FROM "WebsiteEvent"
            WHERE ${scope} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10`,
        prisma.$queryRaw<Array<{ label: string; count: bigint }>>`
            SELECT "network" label, COUNT(*) count FROM "WebsiteEvent"
            WHERE ${scope} AND "network" IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10`,
        prisma.websiteEvent.findMany({
            where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 30,
            select: { id: true, kind: true, path: true, source: true, ...visitMetadataFields, version: true, createdAt: true },
        }),
        downloads ? prisma.websiteEvent.groupBy({
            by: ['version'], where, _count: { _all: true }, _max: { createdAt: true },
            orderBy: { _max: { createdAt: 'desc' } },
        }) : [],
        prisma.websiteEvent.count({ where: { ...where, classified: false, kind } }),
    ]);
    const counts = new Map(daily.map(entry => [entry.date, Number(entry.count)]));
    const trend = Array.from({ length: (to - from) / day }, (_, index) => {
        const date = new Date(from + offset + index * day).toISOString().slice(0, 10);
        return { date, count: counts.get(date) ?? 0 };
    });
    let currentVersion: string | null = null;
    if (downloads) {
        try { currentVersion = currentCv().version; } catch { /* The dashboard can still show download history. */ }
    }
    return {
        visitors: Number(totals[0].visitors), sessions: Number(totals[0].sessions), views: Number(totals[0].views),
        trend, pages: pages.map(row => ({ ...row, count: Number(row.count) })),
        sources: sources.map(row => ({ ...row, count: Number(row.count) })),
        networks: networks.map(row => ({ ...row, count: Number(row.count) })), recent, unclassified,
        currentVersion, versions: versions.map(row => ({ version: row.version, count: row._count._all, lastDownload: row._max.createdAt })),
    };
}
