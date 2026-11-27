import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import type { Request } from 'express';

const configuredJwtSecret = process.env.JWT_SECRET?.trim();
if (!configuredJwtSecret) {
    console.warn('[Security] WARNING: JWT_SECRET is not set in environment. Using an ephemeral random secret for this process.');
}
const JWT_SECRET = configuredJwtSecret || crypto.randomBytes(32).toString('hex');

export const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) {
        const owner = getCookieOwner(req);
        if (!owner) return res.sendStatus(401);
        req.user = owner;
        return next();
    }

    jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }, (err: any, user: any) => {
        if (err || !ADMIN_USER || user?.username !== ADMIN_USER) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

export { JWT_SECRET };

// Admin credentials (never fall back to default 'admin'/'admin' when unconfigured)
export const ADMIN_USER = (process.env.ADMIN_USERNAME || '').trim();
export const ADMIN_PASS = (process.env.ADMIN_PASSWORD || '').trim();

function safeCompareStrings(input: string, expected: string): boolean {
    const inputDigest = crypto.createHash('sha256').update(input, 'utf8').digest();
    const expectedDigest = crypto.createHash('sha256').update(expected, 'utf8').digest();
    return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function verifyAdminCredentials(username: unknown, password: unknown): boolean {
    if (!ADMIN_USER || !ADMIN_PASS) {
        console.error('[Security] Admin login rejected because ADMIN_USERNAME or ADMIN_PASSWORD is not configured.');
        return false;
    }
    if (typeof username !== 'string' || typeof password !== 'string') {
        return false;
    }
    const userMatch = safeCompareStrings(username, ADMIN_USER);
    const passMatch = safeCompareStrings(password, ADMIN_PASS);
    return userMatch && passMatch;
}

export const ADMIN_SESSION_SECONDS = 24 * 60 * 60;
export const ADMIN_SESSION_AUDIENCE = 'dvt-control-center';

export function readCookie(req: Request, name: string) {
    return req.headers.cookie?.split(';').map(cookie => cookie.trim())
        .find(cookie => cookie.startsWith(name + '='))?.slice(name.length + 1);
}

export function cookieOptions(req: Request) {
    return { httpOnly: true, secure: req.secure || process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/api' };
}

export function cookieName(req: Request) {
    return cookieOptions(req).secure ? '__Secure-dvt-admin' : 'dvt-admin-local';
}

export function sameOrigin(req: Request) {
    const fetchSite = req.get('Sec-Fetch-Site');
    if (fetchSite) return fetchSite === 'same-origin' || fetchSite === 'none';
    const origin = req.get('Origin');
    return !origin || origin === `${req.protocol}://${req.get('Host')}`;
}

export function getCookieOwner(req: Request) {
    if (!sameOrigin(req)) return null;
    const token = readCookie(req, cookieName(req));
    if (!token) return null;
    try {
        const claims = jwt.verify(token, JWT_SECRET, { audience: ADMIN_SESSION_AUDIENCE, algorithms: ['HS256'] });
        return typeof claims !== 'string' && claims.sub === ADMIN_USER && ADMIN_USER ? { username: ADMIN_USER } : null;
    } catch {
        return null;
    }
}
