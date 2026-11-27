import type { RequestHandler } from 'express';
import { prisma } from '../../database/prisma';

export function recordActivity(action: string) {
    void prisma.adminActivity.create({ data: { action } })
        .catch(() => console.error('[Admin] Could not record activity:', action));
}

const actions: Array<[string, RegExp, string]> = [
    ['POST', /^\/api\/admin\/blog-posts\/?$/, 'Created a blog post'],
    ['PUT', /^\/api\/admin\/blog-posts\/\d+\/?$/, 'Updated a blog post'],
    ['DELETE', /^\/api\/admin\/blog-posts\/\d+\/?$/, 'Deleted a blog post'],
    ['PUT', /^\/api\/admin\/notifications\/riki\/?$/, 'Updated Riki notification settings'],
    ['POST', /^\/api\/admin\/notifications\/riki\/test\/?$/, 'Sent a Riki test notification'],
    ['POST', /^\/api\/web-chat\/prompts?(?:\/(?:vi|en))?\/?$/, 'Updated a web chat prompt'],
    ['POST', /^\/api\/facebook\/prompt\/?$/, 'Updated the Facebook chat prompt'],
    ['POST', /^\/api\/facebook\/setup-profile\/?$/, 'Updated the Messenger profile'],
    ['POST', /^\/api\/bot-persona\/?$/, 'Updated the bot persona'],
    ['POST', /^\/api\/gemini-api-key\/?$/, 'Updated the Gemini credential'],
];

export const auditAdminMutation: RequestHandler = (req, res, next) => {
    const action = actions.find(([method, path]) => method === req.method && path.test(req.path.toLowerCase()));
    if (action) res.once('finish', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) recordActivity(action[2]);
    });
    next();
};
