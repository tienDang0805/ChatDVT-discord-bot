require('ts-node/register');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const express = require('express');

const guild = '123456789012345678';
const otherGuild = '123456789012345679';
const channelId = '123456789012345680';
const creator = { id: '123456789012345681', username: 'host' };
const one = { id: '123456789012345682', username: 'lan' };
const two = { id: '123456789012345683', username: 'minh' };

test('Discord Quiz records published questions and accepted answers, scoped to the server', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'discord-quiz-'));
  process.env.DATABASE_URL = 'file:' + path.join(root, 'quiz.db');
  process.env.JWT_SECRET = 'quiz-fixture-key';
  process.env.ADMIN_USERNAME = 'quiz-owner';
  process.env.ADMIN_PASSWORD = 'test-password';
  const { prisma } = require('../src/database/prisma');
  t.after(async () => { await prisma.$disconnect(); fs.rmSync(root, { recursive: true, force: true }); });
  const { QuizService } = require('../src/bot/services/quiz');
  const { interruptDiscordQuizRuns } = require('../src/bot/services/quiz-history');
  const { discordQuizAdminRoutes } = require('../src/api/routes/discord-quiz-admin');
  const { createSessionRouter, requireAdminSession } = require('../src/api/control-center/session');
  const sql = fs.readFileSync(path.join(__dirname, '../prisma/migrations/20261204100000_discord_quiz_history/migration.sql'), 'utf8');
  for (const statement of sql.split(';').map(value => value.trim()).filter(Boolean)) await prisma.$executeRawUnsafe(statement);

  const app = express();
  app.use(express.json());
  app.use('/session', createSessionRouter(() => {}));
  app.use('/admin', requireAdminSession, discordQuizAdminRoutes);
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    listener.once('error', reject);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const scope = `/admin/servers/${guild}/quiz`;
  assert.equal((await fetch(base + scope)).status, 401);
  const session = await fetch(base + '/session', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'quiz-owner', password: 'test-password' }) });
  assert.equal(session.status, 200);
  const cookie = session.headers.get('set-cookie').split(';')[0];
  const request = route => fetch(base + route, { headers: { Cookie: cookie } });
  async function read(route) {
    const response = await request(route);
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    return body;
  }

  let messageId = 223456789012345600n;
  let questionId;
  const sent = [];
  const channel = {
    id: channelId, name: 'quiz-fixture',
    send: async payload => {
      sent.push(payload);
      const id = String(++messageId);
      if (payload.components?.length) questionId = id;
      return { id, components: [], edit: async () => {}, delete: async () => {} };
    },
  };
  const questions = [
    { question: 'Thủ đô Việt Nam?', answers: ['Huế', 'Hà Nội', 'Đà Lạt', 'Hải Phòng'], correctAnswerIndex: 1 },
    { question: 'Câu chưa gửi', answers: ['A', 'B', 'C', 'D'], correctAnswerIndex: 0 },
  ];
  const quiz = new QuizService(async () => questions);
  t.after(() => quiz.cancelQuiz(guild, creator.id));
  const options = { numQuestions: 2, topic: 'Địa lý', timeLimitSecs: 30, difficulty: 'Dễ', tone: 'Trung tính' };
  const starting = quiz.startQuiz(guild, channel, creator, options);
  assert.equal((await quiz.startQuiz(guild, channel, creator, options)).success, false);
  assert.equal((await starting).success, true);
  const run = questionId;
  assert.equal((await quiz.submitAnswer(guild, one, '999999999999999999', 1)).success, false);
  assert.equal((await quiz.submitAnswer(guild, one, run, 1)).success, true);
  assert.equal((await quiz.submitAnswer(guild, one, run, 1)).success, false);
  assert.equal((await quiz.submitAnswer(guild, two, run, 0)).success, false);

  const detail = await read(`${scope}/${run}`);
  assert.equal(detail.run.status, 'active');
  assert.equal(detail.run.channelName, 'quiz-fixture');
  assert.equal(detail.run.creatorName, 'host');
  assert.equal(detail.run.players, 2);
  assert.equal(detail.questions.length, 1);
  assert.equal(detail.questions[0].question, questions[0].question);
  assert.equal(detail.questions[0].correctAnswerIndex, null);
  assert.equal(detail.questions[0].results, null);
  assert.deepEqual(detail.leaderboard, []);
  assert.equal((await request(`/admin/servers/${otherGuild}/quiz/${run}`)).status, 404);
  assert.equal((await quiz.cancelQuiz(guild, two.id)).success, false);
  assert.equal((await quiz.cancelQuiz(guild, creator.id)).success, true);
  assert.equal((await read(`${scope}/${run}`)).run.status, 'cancelled');

  const stats = await read(`${scope}?days=7`);
  assert.deepEqual(stats.totals, { started: 1, active: 0, completed: 0, cancelled: 1, interrupted: 0, players: 2 });
  assert.deepEqual(stats.topics, [{ label: 'Địa lý', count: 1 }]);
  assert.equal(stats.runs[0].players, 2);

  const shortQuiz = new QuizService(async () => questions.slice(0, 1), 10);
  t.after(() => shortQuiz.cancelQuiz(guild, creator.id));
  assert.equal((await shortQuiz.startQuiz(guild, channel, creator, { ...options, timeLimitSecs: 1 })).success, true);
  const completeId = questionId;
  await shortQuiz.submitAnswer(guild, one, completeId, 1);
  await shortQuiz.submitAnswer(guild, two, completeId, 0);
  let completed;
  for (let attempt = 0; attempt < 80; attempt++) {
    completed = await read(`${scope}/${completeId}`);
    if (completed.run.status === 'completed') break;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  assert.equal(completed.run.status, 'completed');
  assert.equal(completed.questions[0].correctAnswerIndex, 1);
  assert.deepEqual(completed.questions[0].results, { correct: 1, options: [1, 1, 0, 0] });
  assert.deepEqual(completed.leaderboard.map(row => [row.username, row.correct, row.answers]), [['lan', 1, 1], ['minh', 0, 1]]);
  assert.deepEqual((await read(`${scope}?status=completed`)).runs.map(row => row.id), [completeId]);

  await prisma.discordQuizRun.create({ data: {
    id: '123456789012345688', guildId: otherGuild, channelId, creatorId: creator.id, creatorName: 'host',
    topic: 'Lịch sử', difficulty: 'Dễ', tone: 'Trung tính', timeLimitSecs: 15,
  } });
  await interruptDiscordQuizRuns();
  assert.equal((await read(`/admin/servers/${otherGuild}/quiz`)).totals.interrupted, 1);
  assert.equal((await read(scope)).totals.players, 2);
  assert.ok(sent.some(payload => payload.embeds?.[0]?.data.title === 'Kết quả câu hỏi'));
});
