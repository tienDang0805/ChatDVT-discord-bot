import { useEffect, useState } from 'react';
import { api } from '../../shared/api';

export const adminApi = '/admin/v1';
export const displayNumber = new Intl.NumberFormat('en');
const timestamps = Object.fromEntries(['en', 'vi'].map(locale => [locale, new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'vi-VN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})]));
export const displayTime = (value: string, locale = 'en') => timestamps[locale].format(new Date(value));
const localDate = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Ho_Chi_Minh',
});
export function dateAt(daysAgo: number) {
  const date = new Date(Date.now() - daysAgo * 86_400_000);
  const parts = new Map(localDate.formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.get('year')}-${parts.get('month')}-${parts.get('day')}`;
}
export const rangeUrl = (from: string, to: string) => new URLSearchParams({ from, to }).toString();

export function useAdminData<T>(url: string) {
  const [state, setState] = useState<{ url: string; data?: T; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void api.get<T>(url, { signal: controller.signal }).then(
      response => setState({ url, data: response.data }),
      error => {
        if (controller.signal.aborted) return;
        const message = error.response?.data?.error;
        setState({ url, error: typeof message === 'string' ? message : 'Couldn’t load this data.' });
      },
    );
    return () => controller.abort();
  }, [url, attempt]);
  const active = state?.url === url ? state : undefined;
  return {
    ...active,
    loading: !active,
    retry: () => { setState(undefined); setAttempt(value => value + 1); },
  };
}

export type VisitMetadata = {
  network: string | null;
  locationCity: string | null;
  locationRegion: string | null;
  locationCountry: string | null;
  deviceType: string | null;
  operatingSystem: string | null;
  browser: string | null;
};
export type WebsiteEvent = VisitMetadata & { id: number; kind: string; path: string; source: string; createdAt: string; version: string | null };
export type Activity = { id: number; action: string; createdAt: string };
export type Health = { api: string; database: string; discord: string; analytics: string; discordPingMs: number | null; checkedAt: string };
export type RankedItem = { label: string; count: number };
export type Report = {
  visitors: number;
  sessions: number;
  views: number;
  trend: { date: string; count: number }[];
  pages: RankedItem[];
  sources: RankedItem[];
  networks: RankedItem[];
  unclassified: number;
  recent: WebsiteEvent[];
  currentVersion: string | null;
  versions: { version: string | null; count: number; lastDownload: string }[];
};
