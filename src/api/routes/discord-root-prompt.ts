import { Router } from 'express';
import { discordRootPromptSchema, readDiscordRootPrompt, saveDiscordRootPrompt } from '../../bot/services/discord-root-prompt';
import { handle } from '../control-center/http';
import { recordActivity } from '../control-center/activity';

export const discordRootPromptRoutes = Router();

discordRootPromptRoutes.use('/prompts/discord-root', (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
});

discordRootPromptRoutes.get('/prompts/discord-root', handle(async (_req, res) => {
    res.json(await readDiscordRootPrompt());
}));

discordRootPromptRoutes.put('/prompts/discord-root', handle(async (req, res) => {
    const prompt = discordRootPromptSchema.safeParse(req.body);
    if (!prompt.success) return res.status(400).json({ error: 'Invalid Discord root prompt.' });
    await saveDiscordRootPrompt(prompt.data);
    void recordActivity('Updated Discord root prompt');
    return res.json(prompt.data);
}));
