import { Router } from 'express';
import path from 'path';

export function createAdminShellRouter(buildPath: string) {
    const router = Router();
    router.get('/login', (_req, res) => res.redirect(302, '/admin/'));
    router.get('/admin', (req, res, next) => {
        if (req.path.endsWith('/')) return next();
        const query = req.originalUrl.slice(req.path.length);
        return res.redirect(302, `/admin/${query}`);
    });
    router.get('/admin/*', (req, res, next) => {
        if (path.extname(req.path)) return next();
        res.set({
            'Cache-Control': 'private, no-store',
            'X-Robots-Tag': 'noindex, nofollow',
            'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
        });
        return res.sendFile(path.resolve(buildPath, 'admin/index.html'));
    });
    return router;
}
