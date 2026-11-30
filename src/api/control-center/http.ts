import type { RequestHandler } from 'express';

export const handle = (handler: RequestHandler): RequestHandler => async (req, res, next) => {
    try {
        await handler(req, res, next);
    } catch {
        res.status(503).json({ error: 'Data is temporarily unavailable. Try again shortly.' });
    }
};
