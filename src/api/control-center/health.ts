import { prisma } from '../../database/prisma';
import { visitMetadataFields } from './traffic-quality';

export async function checkStorage() {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    async function probe() {
        try {
            await prisma.$queryRaw`SELECT 1`;
        } catch {
            return { database: 'unreachable', analytics: 'unknown' };
        }
        try {
            await Promise.all([
                prisma.websiteEvent.findFirst({ select: { classified: true, ...visitMetadataFields, campaign: true, referrerHost: true } }),
                prisma.websiteVisitorExclusion.findFirst({ select: { visitorId: true } }),
                prisma.careerOutcome.findFirst({ select: { kind: true, date: true, source: true } }),
                prisma.adminActivity.findFirst({ select: { id: true } }),
            ]);
            return { database: 'reachable', analytics: 'ready' };
        } catch {
            return { database: 'reachable', analytics: 'unavailable' };
        }
    }
    try {
        return await Promise.race([probe(), new Promise<{ database: string; analytics: string }>(resolve => {
            timeout = setTimeout(() => resolve({ database: 'unknown', analytics: 'unknown' }), 2500);
        })]);
    } finally {
        clearTimeout(timeout);
    }
}
