import { createHash, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { Request, Response } from 'express';
import { JWT_SECRET, cookieOptions, getCookieOwner, readCookie } from '../middleware/auth';
import { prisma } from '../../database/prisma';

export const visitorIdSchema = z.string().uuid();
const deviceAudience = 'dvt-owner-analytics';
const exclusionAge = 365 * 24 * 60 * 60;
const bots = /bot[\s/;)]|bot$|crawler|spider|facebookexternalhit|headless|phantomjs|lighthouse|preview|curl\/|wget\/|python-requests|node-fetch/i;
const browsers = /(?:Chrome|CriOS|Firefox|FxiOS|Safari|EdgA?)\//i;

function deviceCookie(req: Request) {
    const options = { ...cookieOptions(req), path: '/', sameSite: 'lax' as const };
    return { name: options.secure ? '__Host-dvt-owner-device' : 'dvt-owner-device', options };
}

export function deviceExcluded(req: Request) {
    const token = readCookie(req, deviceCookie(req).name);
    if (!token) return false;
    try {
        jwt.verify(token, JWT_SECRET, { audience: deviceAudience, algorithms: ['HS256'] });
        return true;
    } catch {
        return false;
    }
}

export async function setDeviceExcluded(req: Request, res: Response, excluded: boolean) {
    const { name, options } = deviceCookie(req);
    if (excluded) {
        const id = visitorIdSchema.safeParse(readCookie(req, 'dvt_visitor'));
        if (id.success) await prisma.websiteVisitorExclusion.upsert({
            where: { visitorId: id.data }, create: { visitorId: id.data }, update: {},
        });
        const token = jwt.sign({}, JWT_SECRET, { audience: deviceAudience, expiresIn: exclusionAge });
        res.cookie(name, token, { ...options, maxAge: exclusionAge * 1000 });
    } else {
        res.clearCookie(name, options);
        for (const cookie of ['dvt_visitor', 'dvt_visit', 'dvt_source', 'dvt_campaign', 'dvt_referrer']) res.clearCookie(cookie, { path: '/' });
    }
}

function edgeIsTrusted(req: Request) {
    const configured = process.env.DVT_TRAFFIC_EDGE_SECRET?.trim();
    const received = req.get('X-DVT-Edge-Key');
    if (!configured || !received) return false;
    const digest = (value: string) => createHash('sha256').update(value).digest();
    return timingSafeEqual(digest(configured), digest(received));
}

export function eligibleTraffic(req: Request) {
    if (deviceExcluded(req) || getCookieOwner(req) || req.get('DNT') === '1' || req.get('Sec-GPC') === '1') return null;
    if (/prefetch|prerender/i.test(`${req.get('Purpose') ?? ''} ${req.get('Sec-Purpose') ?? ''}`)) return null;
    const agent = req.get('User-Agent') ?? '';
    if (!browsers.test(agent) || bots.test(agent)) return null;
    const trusted = edgeIsTrusted(req);
    if (trusted && req.get('X-DVT-Verified-Bot') === '1') return null;
    let network: string | null = null;
    if (trusted) {
        try {
            const decoded = decodeURIComponent(req.get('X-DVT-Network') ?? '').trim();
            if (decoded && decoded.length <= 120 && !/[\u0000-\u001f\u007f]/.test(decoded)) network = decoded;
        } catch { /* Missing or invalid edge metadata has no attribution. */ }
    }
    return { classified: true, network };
}
