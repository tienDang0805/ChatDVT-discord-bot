require('ts-node/register');
const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'chatdvt-ai-usage-'));
process.env.DATABASE_URL = 'file:' + path.join(fixture, 'fixture.db');
process.env.ADMIN_USERNAME = 'fixture-owner';
process.env.ADMIN_PASSWORD = 'fixture-password';
process.env.JWT_SECRET = 'fixture-session';
after(async () => {
  await require('../src/database/prisma').prisma.$disconnect();
  fs.rmSync(fixture, { recursive: true, force: true });
});

test('Gemini usage measures fallback attempts, keeps tenant scope and preserves missing token counts', async () => {
  const { withDiscordAiContext, measureAiAttempt, summarizeAiAttempts } = require('../src/shared/services/ai-usage');
  const rows = [];
  const save = async row => { rows.push(row); };
  const quota = Object.assign(new Error('provider detail must stay private'), { status: 429 });
  await Promise.all([
    withDiscordAiContext('111111111111111111', 'chat', async () => {
      await assert.rejects(measureAiAttempt('first', async () => { throw quota; }, save), error => error === quota);
      await measureAiAttempt('second', async () => ({ response: { usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 7, totalTokenCount: 20 } } }), save);
    }),
    withDiscordAiContext('222222222222222222', 'quiz', () => measureAiAttempt('first', async () => ({ text: 'ok' }), save)),
    measureAiAttempt('outside-discord', async () => ({ text: 'web' }), save),
  ]);
  assert.equal(rows.length, 3);
  assert.equal(JSON.stringify(rows).includes('provider detail'), false);
  const report = summarizeAiAttempts(rows);
  assert.deepEqual([report.total.calls, report.total.failures, report.total.totalTokens, report.total.tokenSamples], [3, 1, 20, 1]);
  assert.deepEqual(report.errors, [{ error: 'quota', count: 1 }]);
  const quiz = report.guilds.find(guild => guild.key === '222222222222222222');
  assert.equal(quiz.totalTokens, null);
  assert.equal(quiz.failures, 0);
  assert.ok(report.total.p95Ms >= 0);
});

test('reset requires current guild, current permission and exact confirmation', () => {
  const { canResetChatHistory, chatHistoryResetScope } = require('../src/bot/commands/reset-chat-history');
  assert.equal(canResetChatHistory(null, true), false);
  assert.equal(canResetChatHistory('111111111111111111', false), false);
  assert.equal(chatHistoryResetScope('111111111111111111', false, 'RESET'), null);
  assert.equal(chatHistoryResetScope('111111111111111111', true, 'reset'), null);
  assert.deepEqual(chatHistoryResetScope('111111111111111111', true, 'RESET'), { guildId: '111111111111111111' });
});

test('owner report applies selected guild and a confirmed reset deletes only that guild’s saved exchanges', async t => {
  const express = require('express');
  const { prisma } = require('../src/database/prisma');
  const { createSessionRouter, requireAdminSession } = require('../src/api/control-center/session');
  const { discordAiUsageRoutes } = require('../src/api/routes/discord-ai-usage');
  const { submitChatHistoryReset } = require('../src/bot/commands/reset-chat-history');
  const sql = fs.readFileSync(path.join(__dirname, '../prisma/migrations/20261211090000_discord_ai_attempt/migration.sql'), 'utf8');
  for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) await prisma.$executeRawUnsafe(statement);
  await prisma.$executeRawUnsafe('CREATE TABLE ChatLog (id INTEGER PRIMARY KEY, guildId TEXT)');
  const guildId = '111111111111111111';
  const other = '222222222222222222';
  await prisma.$executeRaw`INSERT INTO ChatLog VALUES (1, ${guildId}), (2, ${other})`;
  await prisma.discordAiAttempt.createMany({ data: [
    { guildId, entryPoint: 'message', model: 'one', durationMs: 430, error: 'quota' },
    { guildId, entryPoint: 'message', model: 'two', durationMs: 550, totalTokens: 30 },
    { guildId: other, entryPoint: 'sum', model: 'two', durationMs: 0, totalTokens: 10 },
  ] });
  const app = express();
  app.use(express.json());
  app.use('/session', createSessionRouter(() => {}));
  app.use(requireAdminSession, discordAiUsageRoutes);
  const server = await new Promise(resolve => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await fetch(base + '/ai-usage')).status, 401);
  const session = await fetch(base + '/session', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'fixture-owner', password: 'fixture-password' }),
  });
  const headers = { cookie: session.headers.get('set-cookie').split(';')[0] };
  const response = await fetch(base + '/ai-usage?days=7&guildId=' + guildId, { headers });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual([result.total.calls, result.total.failures, result.total.p95Ms, result.total.totalTokens], [2, 1, 550, 30]);
  assert.deepEqual(result.guilds.map(g => g.key), [guildId]);
  assert.equal((await fetch(base + '/ai-usage?days=999', { headers })).status, 400);

  const interaction = {
    guildId, memberPermissions: { has: () => false },
    fields: { getTextInputValue: () => 'RESET' },
    reply: async () => {},
    deferReply: async () => {},
    editReply: async text => assert.match(text, /Đã xóa 1/),
  };
  await submitChatHistoryReset(interaction);
  assert.equal(await prisma.chatLog.count(), 2);
  interaction.memberPermissions.has = () => true;
  await submitChatHistoryReset(interaction);
  assert.equal(await prisma.chatLog.count({ where: { guildId } }), 0);
  assert.equal(await prisma.chatLog.count({ where: { guildId: other } }), 1);
  assert.equal(await prisma.discordAiAttempt.count(), 3);
});
