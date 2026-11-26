const axios = require('axios');
const { z } = require('zod');

const pageUrl = 'https://riki.edu.vn/goc-chia-se/khoa-hoc-tieng-nhat-n5';
const endpoint = 'https://riki.edu.vn/goc-chia-se/wp-admin/admin-ajax.php?action=get_courses&level_id=1';
const timeZone = 'Asia/Ho_Chi_Minh';
const timeout = 20_000;

const openingDate = z.string().transform((value, context) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const isoDate = match ? `${match[3]}-${match[2]}-${match[1]}` : '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) {
    context.addIssue({ code: 'custom', message: 'Expected a valid DD/MM/YYYY date' });
    return z.NEVER;
  }
  return isoDate;
});

const schedule = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    id: z.number().int().positive(),
    name: z.string().min(1),
    status: z.union([z.literal(0), z.literal(1)]),
    period_time: z.string(),
    date_open: openingDate,
    week_day: z.string(),
    number_lesson: z.number().int(),
    facility: z.string(),
    facility_id: z.number().int(),
    level: z.string(),
    level_id: z.number().int(),
  })),
});

async function fromAxios() {
  const response = await axios.get(endpoint, {
    headers: {
      Accept: 'application/json, text/javascript, */*; q=0.01',
      Referer: pageUrl,
      'X-Requested-With': 'XMLHttpRequest',
    },
    timeout,
    maxContentLength: 1_048_576,
    maxRedirects: 0,
  });
  return { status: response.status, body: response.data };
}

async function fromBrowser() {
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome', timeout });
  try {
    const page = await browser.newPage();
    const [response] = await Promise.all([
      page.waitForResponse(response =>
        response.url() === endpoint && response.request().method() === 'GET', { timeout }),
      page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout }),
    ]);
    if (!response.ok()) throw new Error(`Riki returned HTTP ${response.status()}`);
    return { status: response.status(), body: await response.json() };
  } finally {
    await browser.close();
  }
}

async function main() {
  const mode = process.argv[2] ?? 'axios';
  if (mode !== 'axios' && mode !== 'browser') {
    throw new Error('Usage: node scripts/riki-class-monitor-poc.cjs [browser|axios]');
  }
  const response = await (mode === 'axios' ? fromAxios() : fromBrowser());
  const { data } = schedule.parse(response.body);
  const checkedAt = new Date();
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(checkedAt);
  const { year, month, day } = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const localDate = `${year}-${month}-${day}`;

  const district1N5 = data.filter(course =>
    course.facility_id === 4 && course.level_id === 1 &&
    course.level === 'N5' && /^N5\b/i.test(course.name));
  const upcoming = district1N5.filter(course => course.date_open >= localDate);

  console.log(JSON.stringify({
    source: { endpoint, method: 'GET', transport: mode, httpStatus: response.status },
    checkedAt: checkedAt.toISOString(),
    timeZone,
    localDate,
    totalReturned: data.length,
    district1N5,
    upcoming,
  }, null, 2));
}

main().catch(error => {
  const message = axios.isAxiosError(error)
    ? `Riki request failed (${error.response?.status ?? error.code ?? 'network error'})`
    : error instanceof z.ZodError
      ? `Unexpected Riki schema at: ${error.issues.map(issue => issue.path.join('.')).join(', ')}`
      : error.message;
  console.error(message);
  process.exitCode = 1;
});
