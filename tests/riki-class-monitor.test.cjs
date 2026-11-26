require('ts-node/register');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const axios = require('axios');
const { DiscordAPIError } = require('discord.js');
const { upcomingRikiClasses } = require('../src/bot/services/riki-class-monitor/schedule');

function course(id, overrides = {}) {
    return {
        id, name: `N5.${id}`, status: 0, period_time: '18h30-21h', date_open: '01/12/2099',
        number_lesson: 48, facility: 'Quận 1, TP.HCM', facility_id: 4, level: 'N5', level_id: 1,
        ...overrides,
    };
}

test('filters by real class level, district, and local opening time', () => {
    const date_open = '2026-11-26';
    const rows = [
        course(1, { date_open }),
        course(2, { date_open, period_time: '9h–11h30' }),
        course(3, { date_open, period_time: 'Chưa có lịch' }),
        course(4, { date_open, level: 'N4', level_id: 2 }),
        course(5, { date_open, facility_id: 5 }),
        course(6, { date_open: '2026-11-25' }),
        course(7, { date_open: '2026-11-27', status: 1 }),
    ];
    assert.deepEqual(upcomingRikiClasses(rows, new Date('2026-11-26T02:00:00Z')).map(row => row.id), [1, 7]);
    assert.deepEqual(upcomingRikiClasses(rows, new Date('2026-11-26T11:30:00Z')).map(row => row.id), [7]);
});

test('seeds existing classes, deduplicates concurrent sends, and retries confirmed rejection', async t => {
    const directory = mkdtempSync(join(tmpdir(), 'chatdvt-riki-'));
    const databaseUrl = process.env.DATABASE_URL;
    const databasePath = join(directory, 'monitor.db');
    writeFileSync(databasePath, '');
    process.env.DATABASE_URL = `file:${databasePath}`;
    const { prisma } = require('../src/database/prisma');
    t.after(async () => {
        await prisma.$disconnect();
        if (databaseUrl === undefined) delete process.env.DATABASE_URL;
        else process.env.DATABASE_URL = databaseUrl;
        rmSync(directory, { recursive: true, force: true });
    });
    const migration = readFileSync(join(__dirname, '../prisma/migrations/20261126163000_add_riki_class_monitor/migration.sql'), 'utf8');
    for (const statement of migration.split(';').map(value => value.trim()).filter(Boolean)) {
        await prisma.$executeRawUnsafe(statement);
    }

    const { checkRikiClasses } = require('../src/bot/services/riki-class-monitor');
    const { LoggerService } = require('../src/bot/services/logger');
    t.mock.method(LoggerService, 'info', async () => {});
    const loggedErrors = t.mock.method(LoggerService, 'error', async () => {});
    const baseline = course(1);
    let rows = [baseline];
    t.mock.method(axios, 'get', async () => ({ data: { success: true, data: rows } }));
    const guildId = '123456789012345678';
    const channelId = '234567890123456789';
    const attempts = [];
    let sendError;
    const client = { channels: { fetch: async () => ({
        guildId,
        isSendable: () => true,
        send: async payload => {
            attempts.push(payload);
            if (sendError) throw sendError;
            return { id: '345678901234567890' };
        },
    }) } };
    const run = () => checkRikiClasses(client, guildId, channelId);
    const findNotice = classId => prisma.rikiClassNotice.findUnique({
        where: { channelId_classId: { channelId, classId } },
    });

    await run();
    assert.equal((await findNotice(1)).state, 'baseline');
    assert.equal(attempts.length, 0);

    rows = [baseline, course(2), course(2)];
    await Promise.all([run(), run()]);
    await run();
    assert.equal(attempts.length, 1);
    assert.equal((await findNotice(2)).messageId, '345678901234567890');
    const payload = attempts[0];
    assert.equal(payload.enforceNonce, true);
    assert.match(payload.embeds[0].toJSON().title, /N5/);
    assert.equal(payload.components[0].toJSON().components[0].label, 'Xem lịch tại Riki');

    rows = [course(3)];
    sendError = new DiscordAPIError({ message: 'Missing Permissions', code: 50013 }, 50013, 403, 'POST', 'https://discord.com', {});
    await run();
    assert.equal(await findNotice(3), null);
    sendError = undefined;
    await run();
    assert.equal((await findNotice(3)).state, 'sent');

    rows = [course(4)];
    sendError = new Error('Timeout');
    await run();
    assert.equal((await findNotice(4)).state, 'sending');
    const attemptCount = attempts.length;
    await run();
    assert.equal(attempts.length, attemptCount);
    assert.deepEqual(loggedErrors.mock.calls.map(call => call.arguments[1].retryNextRun), [true, false]);
});
