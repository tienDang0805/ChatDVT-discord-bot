require('ts-node/register');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const express = require('express');

const config = {
  jwt: process.env.JWT_SECRET,
  username: process.env.ADMIN_USERNAME,
  password: process.env.ADMIN_PASSWORD,
  database: process.env.DATABASE_URL,
  edge: process.env.DVT_TRAFFIC_EDGE_SECRET,
};
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dvt-admin-test-'));
process.env.JWT_SECRET = 'test-only-secret';
process.env.ADMIN_USERNAME = 'test-owner';
process.env.ADMIN_PASSWORD = 'test-only-password';
process.env.DVT_TRAFFIC_EDGE_SECRET = 'fixture-edge-secret';
process.env.DATABASE_URL = 'file:' + path.join(root, 'analytics.db');

const { prisma } = require('../src/database/prisma');
const { createSessionRouter, requireAdminSession } = require('../src/api/control-center/session');
const { publicWebsiteRoutes, report } = require('../src/api/control-center/website');
const { careerRoutes } = require('../src/api/control-center/career');
const { deviceExcluded, setDeviceExcluded } = require('../src/api/control-center/traffic-quality');
const { checkStorage } = require('../src/api/control-center/health');
const { createAdminShellRouter } = require('../src/api/control-center/shell');
const { preventResponseCaching } = require('../src/api/client-files');

test('Admin session, canonical shell, website aggregation and CV delivery', async (t) => {
  t.after(async () => {
    await prisma.$disconnect();
    fs.rmSync(root, { recursive: true, force: true });
    for (const [key, value] of Object.entries({
      JWT_SECRET: config.jwt, ADMIN_USERNAME: config.username, ADMIN_PASSWORD: config.password, DATABASE_URL: config.database, DVT_TRAFFIC_EDGE_SECRET: config.edge,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  assert.equal((await checkStorage()).analytics, 'unavailable');
  for (const migration of [
    '20261127100000_control_center', '20261127170000_website_traffic_quality',
    '20261130100000_career_analytics', '20261130170000_website_visit_metadata',
  ]) {
    const sql = fs.readFileSync(path.join(__dirname, '../prisma/migrations', migration, 'migration.sql'), 'utf8');
    for (const statement of sql.split(';').map(item => item.trim()).filter(Boolean)) await prisma.$executeRawUnsafe(statement);
  }
  assert.deepEqual(await checkStorage(), { database: 'reachable', analytics: 'ready' });
  fs.mkdirSync(path.join(root, 'admin'));
  fs.writeFileSync(path.join(root, 'admin/index.html'), '<title>DVT Control Center</title>');

  const actions = [];
  const app = express();
  app.use(preventResponseCaching, express.json());
  app.use(publicWebsiteRoutes);
  app.use('/api/admin/v1/session', createSessionRouter(action => actions.push(action)));
  app.get('/api/admin/v1/check', requireAdminSession, (_req, res) => res.json({ authenticated: true }));
  app.put('/api/admin/v1/website/tracking-preference', requireAdminSession, async (req, res) => {
    await setDeviceExcluded(req, res, req.body.excluded);
    res.sendStatus(204);
  });
  app.get('/tracking-status', (req, res) => res.json({ excluded: deviceExcluded(req) }));
  app.use('/api/admin/v1/website/career', requireAdminSession, careerRoutes);
  app.use(createAdminShellRouter(root));
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    listener.once('error', reject);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const fetchRoute = (route, options) => fetch(`http://127.0.0.1:${server.address().port}${route}`, options);
  const post = (route, data, headers = {}) => fetchRoute(route, {
    method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json', ...headers },
  });

  const canonical = await fetchRoute('/admin', { redirect: 'manual' });
  assert.equal(canonical.headers.get('location'), '/admin/');
  const shell = await fetchRoute('/admin/chatdvt/prompts');
  assert.equal(await shell.text(), '<title>DVT Control Center</title>');
  assert.equal(shell.headers.get('cache-control'), 'private, no-store');
  assert.equal((await fetchRoute('/api/admin/v1/check')).status, 401);

  const session = '/api/admin/v1/session';
  assert.equal((await post(session, { username: 'test-owner', password: 'wrong' })).status, 401);
  const login = await post(session, { username: 'test-owner', password: 'test-only-password' });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly; SameSite=Strict/);
  const headers = { Cookie: setCookie.split(';')[0] };
  assert.equal((await fetchRoute('/api/admin/v1/check', { headers })).status, 200);
  assert.equal((await fetchRoute(session, { headers: { ...headers, Origin: 'https://elsewhere.example' } })).status, 403);
  const logout = await fetchRoute(session, { method: 'DELETE', headers });
  assert.match(logout.headers.get('set-cookie'), /=;.*Expires=Thu, 01 Jan 1970/);
  assert.deepEqual(actions, ['Signed in', 'Signed out']);

  const visitor = '550e8400-e29b-41d4-a716-446655440000';
  const first = '550e8400-e29b-41d4-a716-446655440001';
  const second = '550e8400-e29b-41d4-a716-446655440002';
  const statsCookie = sessionId => ({ 'User-Agent': 'Mozilla/5.0 Chrome/141.0', Cookie: `dvt_visitor=${visitor}; dvt_visit=${sessionId}; dvt_source=example.org` });
  for (const sessionId of [first, first, second]) {
    assert.equal((await post('/api/website/events', { kind: 'page_view', path: '/me' }, statsCookie(sessionId))).status, 204);
  }
  assert.equal((await post('/api/website/events', { kind: 'page_view', path: '/me?private=1' })).status, 400);
  assert.equal((await post('/api/website/events', { kind: 'cv_download', path: '/me' })).status, 400);

  const event = { kind: 'page_view', path: '/me' };
  const traffic = '/api/website/events';
  assert.equal((await post(traffic, event, { ...statsCookie(first), 'User-Agent': 'Mozilla/5.0 Googlebot/2.1' })).status, 204);
  assert.equal((await post(traffic, event, { ...statsCookie(first), 'User-Agent': 'Mozilla/5.0 Chrome/141.0 HeadlessChrome/141.0' })).status, 204);
  assert.equal((await post(traffic, event, { ...statsCookie(first), 'X-DVT-Edge-Key': 'fixture-edge-secret', 'X-DVT-Verified-Bot': '1' })).status, 204);
  assert.equal((await post(traffic, event, { ...statsCookie(first), Cookie: headers.Cookie + '; ' + statsCookie(first).Cookie })).status, 204);
  await prisma.websiteEvent.create({ data: { kind: 'page_view', path: '/me', source: 'direct', visitorId: visitor, sessionId: first } });

  const download = await fetchRoute('/api/website/cv/download', { headers: statsCookie(first) });
  assert.match(download.headers.get('content-disposition'), /^attachment/);
  assert.equal(Buffer.from(await download.arrayBuffer()).subarray(0, 4).toString(), '%PDF');
  const date = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const query = { from: date, to: date };
  const summary = await report(query, false);
  assert.deepEqual([summary.views, summary.visitors, summary.sessions, summary.trend[0].count], [3, 1, 2, 3]);
  assert.equal(JSON.stringify(summary).includes(visitor), false);
  assert.equal(summary.unclassified, 1);

  let downloads;
  for (let attempt = 0; attempt < 10; attempt++) {
    downloads = await report(query, true);
    if (downloads.views === 1) break;
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  assert.equal(downloads.views, 1);
  assert.equal(downloads.versions[0].version, downloads.currentVersion);
  const update = await fetchRoute('/api/admin/v1/website/tracking-preference', {
    method: 'PUT', body: JSON.stringify({ excluded: true }), headers: {
      'Content-Type': 'application/json', Cookie: headers.Cookie + '; ' + statsCookie(first).Cookie,
    },
  });
  assert.equal(update.status, 204);
  const excludedCookie = update.headers.get('set-cookie').split(';')[0];
  assert.deepEqual(await (await fetchRoute('/tracking-status', { headers: { Cookie: excludedCookie } })).json(), { excluded: true });
  assert.equal((await report(query, false)).views, 0);
  assert.equal((await report(query, true)).views, 0);
  const fresh = { ...statsCookie(first), Cookie: 'dvt_visitor=550e8400-e29b-41d4-a716-446655440099; dvt_visit=' + second };
  await post(traffic, event, { ...fresh, Cookie: excludedCookie + '; ' + fresh.Cookie });
  await post(traffic, event, { ...fresh, 'X-DVT-Network': 'Untrusted', 'X-DVT-City': 'Untrusted', 'X-DVT-Country': 'GB' });
  await post(traffic, event, { ...fresh, 'X-DVT-Edge-Key': 'fixture-edge-secret', 'X-DVT-Network': 'Fixture%20ISP', 'X-DVT-City': 'Bad%ZZ', 'X-DVT-Country': 'XX' });
  const final = await report(query, false);
  assert.equal(final.views, 2);
  assert.deepEqual(final.networks, [{ label: 'Fixture ISP', count: 1 }]);
  assert.ok(final.recent.some(item => item.network === null));
  assert.ok(final.recent.every(item => item.locationCity === null && item.locationCountry === null));

  const careerPath = '/api/admin/v1/website/career';
  const careerUrl = careerPath + '?' + new URLSearchParams(query);
  const tagged = {
    ...fresh, Cookie: fresh.Cookie.replace(second, first) + '; dvt_source=linkedin; dvt_referrer=www.google.com; dvt_campaign=recruiting',
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.6 Safari/605.1.15',
    'X-DVT-Edge-Key': 'fixture-edge-secret', 'X-DVT-Network': 'Fixture%20ISP',
    'X-DVT-City': encodeURIComponent('Hồ Chí Minh'), 'X-DVT-Region': 'Ho%20Chi%20Minh', 'X-DVT-Country': 'VN',
  };
  assert.equal((await post(traffic, { kind: 'page_view', path: '/blog', ipadDesktopMode: true }, tagged)).status, 204);
  await post(traffic, { kind: 'page_view', path: '/en/me' }, tagged);
  for (let attempt = 0; attempt < 2; attempt++) {
    await post(traffic, { kind: 'contact_click', path: '/en/me' }, tagged);
    await (await fetchRoute('/api/website/cv/download', { headers: tagged })).arrayBuffer();
  }
  const manualId = '550e8400-e29b-41d4-a716-446655440009';
  const manual = { id: manualId, date, kind: 'recruiter_contact', source: 'linkedin' };
  assert.equal((await fetchRoute(careerUrl)).status, 401);
  assert.equal((await post(careerPath + '/outcomes', manual)).status, 401);
  assert.equal((await post(careerPath + '/outcomes', manual, { ...headers, Origin: 'https://elsewhere.example' })).status, 401);
  assert.equal((await post(careerPath + '/outcomes', { ...manual, date: '2026-02-30' }, headers)).status, 400);
  assert.equal((await post(careerPath + '/outcomes', manual, headers)).status, 200);
  assert.equal((await post(careerPath + '/outcomes', manual, headers)).status, 200);
  const careerResponse = await fetchRoute(careerUrl, { headers });
  assert.equal(careerResponse.status, 200);
  const career = await careerResponse.json();
  assert.deepEqual(career.sources, [
    { source: 'direct', visits: 1, downloads: 0, contacts: 0 },
    { source: 'linkedin', visits: 1, downloads: 1, contacts: 1 },
  ]);
  const [journey] = career.journeys;
  assert.deepEqual([journey.entry, journey.portfolio, journey.campaign, journey.referrerHost], ['/blog', '/en/me', 'recruiting', 'www.google.com']);
  assert.deepEqual(
    [journey.locationCity, journey.locationRegion, journey.locationCountry, journey.network, journey.deviceType, journey.operatingSystem, journey.browser],
    ['Hồ Chí Minh', 'Ho Chi Minh', 'VN', 'Fixture ISP', 'Tablet', 'iPadOS', 'Safari'],
  );
  assert.ok(!JSON.stringify(career).includes(visitor));
  assert.deepEqual(career.outcomeCounts, { recruiter_contact: 1 });
  assert.deepEqual(career.outcomes, [manual]);
  const filtered = await (await fetchRoute(careerUrl + '&tagged=true&source=direct', { headers })).json();
  assert.deepEqual(filtered.sources.map(row => row.source), ['linkedin']);
  assert.deepEqual(filtered.journeys, []);
  assert.equal((await fetchRoute(careerPath + '/outcomes/' + manualId, { method: 'DELETE', headers })).status, 204);
  assert.deepEqual((await (await fetchRoute(careerUrl, { headers })).json()).outcomes, []);
});

test('Admin service worker only handles public static assets and Admin navigation', () => {
  const handlers = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../client/public/admin/sw.js'), 'utf8'), {
    self: { location: { origin: 'https://example.org' }, addEventListener: (name, fn) => { handlers[name] = fn; } },
    URL,
    fetch: () => Promise.reject(new Error('Offline')),
    caches: {
      match: async () => 'public offline page',
      open: async () => ({ match: async () => 'public asset' }),
    },
  });

  function dispatch(url, overrides) {
    let response;
    handlers.fetch({
      request: { url: `https://example.org${url}`, method: 'GET', ...overrides },
      respondWith: value => { response = value; },
    });
    return response;
  }

  assert.equal(dispatch('/api/admin/v1/session', { mode: 'cors' }), undefined);
  assert.equal(dispatch('/api/admin/blog-posts', { method: 'POST' }), undefined);
  assert.equal(dispatch('/api/admin/v1/system/activity', { mode: 'navigate' }), undefined);
  assert.equal(dispatch('/me', { mode: 'navigate' }), undefined);
  return Promise.all([
    dispatch('/admin/website', { mode: 'navigate' }).then(value => assert.equal(value, 'public offline page')),
    dispatch('/assets/control-center-aabb1122.js', { destination: 'script' }).then(value => assert.equal(value, 'public asset')),
  ]);
});
