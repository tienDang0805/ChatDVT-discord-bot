require('ts-node/register');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const express = require('express');

test('ChatDVT owner reads scoped usage, Discord members, and prompt previews', async t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'chatdvt-admin-'));
  process.env.DATABASE_URL = `file:${path.join(fixture, 'test.db')}`;
  process.env.JWT_SECRET = 'chatdvt-test-session';
  process.env.ADMIN_USERNAME = 'test-owner';
  process.env.ADMIN_PASSWORD = 'test-password';
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));

  const { createChatDvtAdminRoutes } = require('../src/api/routes/chatdvt-admin');
  const { createSessionRouter, requireAdminSession } = require('../src/api/control-center/session');
  const { prisma } = require('../src/database/prisma');
  t.after(() => prisma.$disconnect());
  for (const sql of [
    `CREATE TABLE ChatLog (id INTEGER PRIMARY KEY, guildId TEXT, userId TEXT, username TEXT, content TEXT, response TEXT, type TEXT, createdAt DATETIME)`,
    `CREATE TABLE FbChatLog (id INTEGER PRIMARY KEY, senderId TEXT, message TEXT, response TEXT, type TEXT, createdAt DATETIME)`,
    `CREATE TABLE UserIdentity (id INTEGER PRIMARY KEY, userId TEXT UNIQUE, nickname TEXT, signature TEXT, money REAL, lastDaily DATETIME, lastRankReward DATETIME, updatedAt DATETIME)`,
    `CREATE TABLE GuildConfig (id INTEGER PRIMARY KEY, guildId TEXT UNIQUE, activeModules TEXT, systemPrompts TEXT, geminiApiKey TEXT, updatedAt DATETIME)`,
    `CREATE TABLE DiscordMemberActivity (id INTEGER PRIMARY KEY, guildId TEXT, userId TEXT)`,
    `CREATE TABLE DiscordQuizRun (id TEXT PRIMARY KEY, guildId TEXT)`,
  ]) await prisma.$executeRawUnsafe(sql);

  const guildId = '123456789012345678';
  const archived = '123456789012345679';
  const memberId = '223456789012345678';
  const secondMemberId = '223456789012345679';
  const now = new Date('2026-11-28T17:04:00.000Z');
  await prisma.chatLog.createMany({ data: [
    [guildId, memberId, 'Lan', 'chat', '2026-11-28T16:59:00Z'],
    [guildId, memberId, 'lan_renamed', 'image', '2026-11-28T17:00:00Z'],
    [guildId, secondMemberId, 'Minh', 'chat', '2026-11-21T16:59:00Z'],
    [archived, secondMemberId, 'Minh', 'chat', '2026-11-28T17:00:00Z'],
    ['global', secondMemberId, 'Minh', 'chat', '2026-11-28T17:01:00Z'],
  ].map(([guildId, userId, username, type, date]) => ({ guildId, userId, username, type, createdAt: new Date(date), content: 'message', response: 'reply' })) });
  await prisma.fbChatLog.create({ data: { senderId: 'fb-1', message: 'message', response: 'reply', createdAt: now } });
  await prisma.userIdentity.create({ data: { userId: memberId, nickname: 'Bé Lan', signature: 'Thích vẽ' } });
  await prisma.guildConfig.create({ data: { guildId, activeModules: '{}', geminiApiKey: 'must-stay-private', systemPrompts: '{"global":{"__rootText":"Xin chào"}}' } });

  const bot = {
    isReady: () => true,
    guilds: { cache: new Map([[guildId, {
      id: guildId, name: 'Cà phê Discord', memberCount: 2, available: true, iconURL: () => null,
      members: { list: async () => new Map([[memberId, {
        id: memberId, displayName: 'Lan trên Discord', displayAvatarURL: () => null,
        user: { username: 'lan_renamed', bot: false },
      }], [secondMemberId, { id: secondMemberId, user: { bot: true } }]]) },
    }]]) },
  };
  const app = express();
  app.use(express.json());
  app.use('/session', createSessionRouter(() => {}));
  app.use('/chatdvt', requireAdminSession, createChatDvtAdminRoutes(bot, async (scope, feature) => `${scope}:${feature}`, () => now));
  const server = await new Promise(resolve => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = route => `http://127.0.0.1:${server.address().port}${route}`;
  assert.equal((await fetch(url('/chatdvt/servers'))).status, 401);
  const session = await fetch(url('/session'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'test-owner', password: 'test-password' }) });
  assert.equal(session.status, 200);
  const request = route => fetch(url(`/chatdvt${route}`), { headers: { Cookie: session.headers.get('set-cookie').split(';')[0] } });
  async function read(route) {
    const response = await request(route);
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    return data;
  }

  const report = await read('/usage?days=7');
  assert.deepEqual([report.discord, report.facebook, report.discordUsers], [4, 1, 2]);
  assert.deepEqual(report.trend.slice(-2), [
    { date: '2026-11-28', discord: 1, facebook: 0 }, { date: '2026-11-29', discord: 3, facebook: 1 },
  ]);
  const scoped = await read(`/usage?days=7&guildId=${guildId}`);
  assert.deepEqual([scoped.discord, scoped.facebook, scoped.discordUsers], [2, null, 1]);
  assert.equal((await request('/usage?days=365')).status, 400);

  const { servers } = await read('/servers');
  assert.deepEqual(servers.map(server => [server.id, server.status, server.usage]), [[guildId, 'connected', 3], [archived, 'recorded', 1]]);
  const live = await read(`/servers/${guildId}/members`);
  assert.equal(live.source, 'discord');
  assert.deepEqual(live.members.map(member => [member.id, member.nickname, member.signature, member.usage]), [[memberId, 'Bé Lan', 'Thích vẽ', 2]]);
  const offline = await read(`/servers/${archived}/members?search=Minh`);
  assert.equal(offline.source, 'recorded');
  assert.deepEqual(offline.members.map(member => [member.id, member.usage]), [[secondMemberId, 1]]);
  assert.equal(await prisma.userIdentity.count(), 1);

  const prompts = await read(`/prompts/discord?guildId=${guildId}&feature=global`);
  assert.deepEqual(prompts.configured, { __rootText: 'Xin chào' });
  assert.equal(prompts.preview, `${guildId}:global`);
  assert.equal(JSON.stringify(prompts).includes('must-stay-private'), false);
  const inherited = await read(`/prompts/discord?guildId=${guildId}&feature=imageAnalysis`);
  assert.equal(inherited.configured, null);
  assert.equal((await request(`/prompts/discord?guildId=${guildId}&feature=invalid`)).status, 400);
});
