type EventKind = 'page_view' | 'project_view' | 'contact_click' | 'github_click' | 'external_link_click';

const pathPattern = /^\/(?:en(?:\/|$))?(?:(?:me|blog(?:\/[a-zA-Z0-9_-]+)?|playground|apps(?:\/td-wallpaperengine)?|discord|chat|ecosystem)\/?)?$/;
const projectPaths = /^\/(?:en\/)?(?:apps\/td-wallpaperengine|discord)\/?$/;
const lastPage = { value: '' };

function cookie(name: string) {
  return document.cookie.split('; ').find(item => item.startsWith(name + '='))?.slice(name.length + 1);
}

function setCookie(name: string, value: string, maxAge: number) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function prepareSession() {
  if (!cookie('dvt_visitor')) setCookie('dvt_visitor', crypto.randomUUID(), 90 * 86400);
  const existing = cookie('dvt_visit');
  if (!existing) {
    let source = 'direct';
    if (document.referrer) {
      const referrer = new URL(document.referrer);
      if (referrer.origin !== location.origin && /^[a-z0-9.-]{1,100}$/.test(referrer.hostname)) source = referrer.hostname;
    }
    setCookie('dvt_source', source, 1800);
  } else {
    setCookie('dvt_source', cookie('dvt_source') || 'direct', 1800);
  }
  setCookie('dvt_visit', existing || crypto.randomUUID(), 1800);
}

export function trackWebsite(kind: EventKind, path: string) {
  if (!pathPattern.test(path) || navigator.doNotTrack === '1' || navigator.webdriver || !globalThis.crypto?.randomUUID) return;
  prepareSession();
  const body = JSON.stringify({ kind, path });
  if (!navigator.sendBeacon?.('/api/website/events', new Blob([body], { type: 'application/json' }))) {
    void fetch('/api/website/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
}

export function trackWebsitePage(path: string) {
  if (lastPage.value === path) return;
  lastPage.value = path;
  trackWebsite('page_view', path);
  if (projectPaths.test(path)) trackWebsite('project_view', path);
}

export function trackWebsiteLink(event: MouseEvent, path: string) {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (!link) return;
  const url = new URL(link.href, location.origin);
  if (url.pathname === '/api/website/cv/download') return;
  if (['mailto:', 'tel:'].includes(url.protocol)) return trackWebsite('contact_click', path);
  if (url.hostname === 'github.com') return trackWebsite('github_click', path);
  if (url.origin !== location.origin && /^https?:$/.test(url.protocol)) return trackWebsite('external_link_click', path);
  if (url.origin === location.origin && /^#project-(systems|scanner)$/.test(url.hash)) trackWebsite('project_view', path);
}
