import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import axios from 'axios';
import { Client, DiscordAPIError } from 'discord.js';
import cron from 'node-cron';
import { ZodError } from 'zod';
import { prisma } from '../../../database/prisma';
import { LoggerService } from '../logger';
import { rikiClassNotification } from './notification';
import { fetchRikiSchedule, RIKI_TIMEZONE, upcomingRikiClasses } from './schedule';
import { getRikiSettings } from './settings';

let scheduled = false;
let nextRequestAt = 0;

function errorDetails(error: unknown) {
    if (axios.isAxiosError(error)) return { httpStatus: error.response?.status, code: error.code };
    if (error instanceof ZodError) return { invalidFields: error.issues.slice(0, 5).map(issue => issue.path) };
    if (error instanceof DiscordAPIError) return { httpStatus: error.status, code: error.code };
    if (error instanceof Prisma.PrismaClientKnownRequestError) return { code: error.code };
    return { type: error instanceof Error ? error.name : typeof error };
}

export async function checkRikiClasses(
    client: Client, guildId: string, channelId: string, isDestinationCurrent?: () => Promise<boolean>,
) {
    if (Date.now() < nextRequestAt) return;
    let stage = 'fetch';
    let classId: number | undefined;
    let messageId: string | undefined;
    try {
        const courses = await fetchRikiSchedule();
        const upcoming = upcomingRikiClasses(courses, new Date());

        stage = 'load state';
        const monitor = await prisma.rikiClassMonitor.findUnique({ where: { channelId } });
        if (!monitor) {
            await prisma.rikiClassMonitor.create({
                data: {
                    channelId,
                    notices: { create: upcoming.map(course => ({ classId: course.id, state: 'baseline' })) },
                },
            });
            await LoggerService.info('[Riki] Initialized class monitor', { channelId, baseline: upcoming.length });
            return;
        }
        if (upcoming.length === 0) return;

        const seen = await prisma.rikiClassNotice.findMany({
            where: { channelId, classId: { in: upcoming.map(course => course.id) } },
            select: { classId: true },
        });
        const seenIds = new Set(seen.map(notice => notice.classId));
        const newClasses = upcoming.filter(course => !seenIds.has(course.id));
        if (newClasses.length === 0) return;

        stage = 'resolve Discord channel';
        const channel = await client.channels.fetch(channelId);
        if (!channel?.isSendable() || !('guildId' in channel) || channel.guildId !== guildId) {
            await LoggerService.warn('[Riki] Discord channel unavailable or guild does not match', { guildId, channelId });
            return;
        }

        for (const course of newClasses) {
            if (isDestinationCurrent && !(await isDestinationCurrent())) return;
            classId = course.id;
            messageId = undefined;
            stage = 'claim notification';
            const where = { channelId_classId: { channelId, classId: course.id } };
            const notification = rikiClassNotification(course);
            const nonce = createHash('sha256').update(`riki/${channelId}/${course.id}`).digest('hex').slice(0, 24);
            try {
                await prisma.rikiClassNotice.create({ data: { channelId, classId: course.id, state: 'sending' } });
            } catch (error) {
                if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue;
                throw error;
            }

            try {
                const message = await channel.send({ ...notification, nonce, enforceNonce: true });
                messageId = message.id;
            } catch (error) {
                const rejected = error instanceof DiscordAPIError && error.status >= 400 &&
                    error.status < 500 && error.status !== 408;
                await LoggerService.error('[Riki] Discord send failed', {
                    channelId, classId: course.id, retryNextRun: rejected, ...errorDetails(error),
                });
                // A timeout or server error may occur after Discord accepted the message.
                if (rejected) await prisma.rikiClassNotice.delete({ where });
                continue;
            }

            stage = 'record Discord message';
            await prisma.rikiClassNotice.update({ where, data: { state: 'sent', messageId } });
        }
    } catch (error) {
        if (stage === 'fetch' && axios.isAxiosError(error) && error.response?.status === 429) {
            const retryAfter = error.response.headers['retry-after'];
            if (typeof retryAfter === 'string' || typeof retryAfter === 'number') {
                const seconds = Number(retryAfter);
                const now = Date.now();
                const retryAt = Number.isFinite(seconds) ? now + seconds * 1_000 : Date.parse(String(retryAfter));
                if (retryAt > now) nextRequestAt = retryAt;
            }
        }
        await LoggerService.error('[Riki] Monitor failed', { stage, channelId, classId, messageId, ...errorDetails(error) });
    }
}

export function startRikiClassMonitor(client: Client) {
    if (scheduled) return;
    cron.schedule('0 * * * *', async () => {
        try {
            const settings = await getRikiSettings();
            if (!settings?.enabled) return;
            const { guildId, channelId } = settings;
            await checkRikiClasses(client, guildId, channelId, async () => {
                const current = await getRikiSettings();
                return current?.enabled === true && current.guildId === guildId && current.channelId === channelId;
            });
        } catch (error) {
            await LoggerService.error('[Riki] Could not read monitor settings', errorDetails(error));
        }
    }, {
        timezone: RIKI_TIMEZONE,
        noOverlap: true,
    });
    scheduled = true;
}
