type EventKind = 'page_view' | 'project_view' | 'contact_click' | 'github_click' | 'external_link_click';

const pathPattern = /^\/(?:en(?:\/|$))?(?:(?:me|blog(?:\/[a-zA-Z0-9_-]+)?|playground|apps(?:\/td-wallpaperengine)?|discord|chat|ecosystem)\/?)?$/;
const projectPaths = /^\/(?:en\/)?(?:apps\/td-wallpaperengine|discord)\/?$/;
const recruitingSources = ['linkedin', 'github', 'email', 'job-board'];
const sessionAge = 1800;
let lastPage = '';

function cookie(name: string) {
  return document.cookie.split('; ').find(item => item.startsWith(name + '='))?.slice(name.length + 1);
}

function setCookie(name: string, value: string, maxAge: number) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function recruitingSource() {
  const params = new URLSearchParams(location.search);
  const source = params.get('utm_source');
  return source && params.get('utm_campaign') === 'recruiting' && recruitingSources.includes(source) ? source : null;
}

function externalReferrer() {
  if (!document.referrer) return '';
  const referrer = new URL(document.referrer);
  return referrer.hostname !== location.hostname && /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(referrer.hostname)
    && referrer.hostname.length <= 100 ? referrer.hostname : '';
}

function prepareSession(entry?: { tag: string | null; referrer: string }) {
  if (!cookie('dvt_visitor')) setCookie('dvt_visitor', crypto.randomUUID(), 90 * 86400);
  const existing = cookie('dvt_visit');
  const oldSource = cookie('dvt_source');
  const oldCampaign = cookie('dvt_campaign');
  const reset = !existing || Boolean(entry?.tag && (oldCampaign !== 'recruiting' || entry.tag !== oldSource))
    || Boolean(entry?.referrer && !entry.tag && (oldCampaign || entry.referrer !== oldSource));
  const tag = reset ? entry?.tag : oldCampaign === 'recruiting';
  setCookie('dvt_visit', existing && !reset ? existing : crypto.randomUUID(), sessionAge);
  setCookie('dvt_source', (reset ? entry?.tag || entry?.referrer : oldSource) || 'direct', sessionAge);
  setCookie('dvt_campaign', tag ? 'recruiting' : '', tag ? sessionAge : 0);
  const referrer = (reset ? entry?.referrer : cookie('dvt_referrer')) || '';
  setCookie('dvt_referrer', referrer, referrer ? sessionAge : 0);
}

export function trackWebsite(kind: EventKind, path: string, entry?: Parameters<typeof prepareSession>[0]) {
  if (!pathPattern.test(path) || navigator.doNotTrack === '1' || navigator.webdriver || !globalThis.crypto?.randomUUID) return;
  prepareSession(entry);
  const ipadDesktopMode = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const body = JSON.stringify({ kind, path, ipadDesktopMode: ipadDesktopMode || undefined });
  if (!navigator.sendBeacon?.('/api/website/events', new Blob([body], { type: 'application/json' }))) {
    void fetch('/api/website/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
}

export function trackWebsitePage(path: string) {
  const tag = recruitingSource();
  const page = path + (tag ? ':' + tag : '');
  if (lastPage === page) return;
  const referrer = lastPage ? '' : externalReferrer();
  lastPage = page;
  trackWebsite('page_view', path, { tag, referrer });
  if (projectPaths.test(path)) trackWebsite('project_view', path);
}

export function trackWebsiteLink(event: MouseEvent, path: string) {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (!link) return;
  const url = new URL(link.href, location.origin);
  if (url.pathname === '/api/website/cv/download') return;
  if (['mailto:', 'tel:'].includes(url.protocol) || link.hasAttribute('data-contact-link')) return trackWebsite('contact_click', path);
  if (url.hostname === 'github.com') return trackWebsite('github_click', path);
  if (url.origin !== location.origin && /^https?:$/.test(url.protocol)) return trackWebsite('external_link_click', path);
  if (url.origin === location.origin && /^#project-(systems|scanner)$/.test(url.hash)) trackWebsite('project_view', path);
}
