import { Router, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ADMIN_USER, JWT_SECRET, verifyAdminCredentials, getCookieOwner, sameOrigin, cookieName, cookieOptions, ADMIN_SESSION_SECONDS, ADMIN_SESSION_AUDIENCE } from '../middleware/auth';
import { loginRateLimiter } from '../middleware/security';

export const requireAdminSession: RequestHandler = (req, res, next) => {
    if (!getCookieOwner(req)) return res.status(401).json({ error: 'Sign in to continue.' });
    next();
};

export function createSessionRouter(record: (action: string) => void) {
    const router = Router();
    router.use((req, res, next) => {
        if (!sameOrigin(req)) return res.sendStatus(403);
        next();
    });
    router.get('/', requireAdminSession, (_req, res) => res.json({ permissions: ['owner'] }));
    router.post('/', loginRateLimiter, (req, res) => {
        const { username, password } = req.body ?? {};
        if (typeof username !== 'string' || username.length > 256 || typeof password !== 'string' ||
            password.length > 1024 || !verifyAdminCredentials(username, password)) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }
        const token = jwt.sign({}, JWT_SECRET, { audience: ADMIN_SESSION_AUDIENCE, subject: ADMIN_USER, expiresIn: ADMIN_SESSION_SECONDS });
        res.cookie(cookieName(req), token, { ...cookieOptions(req), maxAge: ADMIN_SESSION_SECONDS * 1000 });
        record('Signed in');
        res.json({ permissions: ['owner'] });
    });
    router.delete('/', (req, res) => {
        if (getCookieOwner(req)) record('Signed out');
        res.clearCookie(cookieName(req), cookieOptions(req));
        res.sendStatus(204);
    });
    return router;
}
