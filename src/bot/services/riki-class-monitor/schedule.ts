import axios from 'axios';
import { z } from 'zod';

export const RIKI_PAGE = 'https://riki.edu.vn/goc-chia-se/khoa-hoc-tieng-nhat-n5';
export const RIKI_TIMEZONE = 'Asia/Ho_Chi_Minh';
const endpoint = 'https://riki.edu.vn/goc-chia-se/wp-admin/admin-ajax.php';
const localClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: RIKI_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

const openingDate = z.string().transform((value, context) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : '';
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
        context.addIssue({ code: 'custom', message: 'Invalid Riki opening date' });
        return z.NEVER;
    }
    return iso;
});

const courseSchema = z.object({
    id: z.number().int().positive().max(2_147_483_647),
    name: z.string().trim().min(1).max(120),
    status: z.union([z.literal(0), z.literal(1)]),
    period_time: z.string().trim().max(100),
    date_open: openingDate,
    number_lesson: z.number().int().nonnegative(),
    facility: z.string().trim().min(1).max(120),
    facility_id: z.number().int(),
    level: z.string(),
    level_id: z.number().int(),
});
const scheduleSchema = z.object({ success: z.literal(true), data: z.array(courseSchema) });
export type RikiCourse = z.output<typeof courseSchema>;

async function fetchSchedule() {
    const response = await axios.get<unknown>(endpoint, {
        params: { action: 'get_courses', level_id: 1 },
        headers: {
            Accept: 'application/json, text/javascript, */*; q=0.01',
            Referer: RIKI_PAGE,
            'X-Requested-With': 'XMLHttpRequest',
        },
        timeout: 10_000,
        maxContentLength: 1_048_576,
        maxRedirects: 0,
    });
    return scheduleSchema.parse(response.data).data;
}

export async function fetchRikiSchedule() {
    try {
        return await fetchSchedule();
    } catch (error) {
        if (!axios.isAxiosError(error) ||
            !(error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' ||
                (error.response && error.response.status >= 500))) throw error;
        await new Promise(resolve => setTimeout(resolve, 2_000));
        return fetchSchedule();
    }
}

export function upcomingRikiClasses(courses: RikiCourse[], now: Date) {
    const { year, month, day, hour, minute } = Object.fromEntries(
        localClock.formatToParts(now).map(part => [part.type, part.value]),
    );
    const today = `${year}-${month}-${day}`;
    const localMinutes = Number(hour) * 60 + Number(minute);
    const upcoming = new Map<number, RikiCourse>();
    for (const course of courses) {
        if (course.facility_id !== 4 || course.level_id !== 1 || course.level !== 'N5' ||
            !/^N5\b/i.test(course.name) || course.date_open < today) continue;
        if (course.date_open === today) {
            const time = /^(\d{1,2})\s*(?:h\s*(\d{2})?|:\s*(\d{2}))(?=\s|[-–—]|$)/i.exec(course.period_time);
            const hours = Number(time?.[1]);
            const minutes = Number(time?.[2] ?? time?.[3] ?? 0);
            if (!time || hours > 23 || minutes > 59 || hours * 60 + minutes <= localMinutes) continue;
        }
        upcoming.set(course.id, course);
    }
    return [...upcoming.values()].sort((a, b) => a.date_open.localeCompare(b.date_open) || a.id - b.id);
}
