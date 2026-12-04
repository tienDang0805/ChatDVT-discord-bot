import { useState } from 'react';
import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, Download, Eye, Globe2, MessageSquare, RefreshCw, Server, Timer, Unplug, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminApi, dateAt, displayNumber, displayTime, rangeUrl, useAdminData, type Activity, type Health, type Report } from '../../shared/data';
import { useAdminCopy } from '../../shared/copy';
import { Button, Failure, PageHeading, Panel, Pending, Timeline } from '../../shared/ui';
import { RecentEvents } from './RecentEvents';
import { HealthItems } from '../system/System';

function ServiceStatus({ health }: { health: Health }) {
  const { t } = useAdminCopy();
  const connected = health.discord === 'connected';
  const healthy = connected && health.database === 'reachable' && health.analytics === 'ready';
  const Icon = healthy ? CheckCircle2 : connected ? AlertTriangle : Unplug;
  return <div className="cc-ledger-checks" data-healthy={healthy}>
    <div className="cc-ledger-status">
      <Icon size={20} aria-hidden="true" />
      <strong>{t(healthy ? 'Discord gateway connected' : connected ? 'Infrastructure needs attention' : 'Discord gateway disconnected')}</strong>
    </div>
    <HealthItems health={health} includeGateway={false} />
  </div>;
}

const shortcuts = [
  { label: 'ChatDVT', path: '/admin/chatdvt', detail: 'Manage servers, member personas, and prompts.', icon: MessageSquare },
  { label: 'Website', path: '/admin/website', detail: 'Review analytics, your CV, and blog posts.', icon: Globe2 },
  { label: 'System', path: '/admin/system', detail: 'Check service health and admin activity.', icon: Server },
];

function TrafficChart({ trend }: { trend: Report['trend'] }) {
  const { t, locale } = useAdminCopy();
  const [selectedDate, setSelectedDate] = useState<string>();
  const selected = trend.find(point => point.date === selectedDate) || trend.at(-1);
  const max = Math.max(0, ...trend.map(point => point.count));
  const formatDate = (value: string) => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value));
  if (!max || !selected) return <p className="cc-traffic-empty">{t('No page views recorded in this period.')}</p>;

  return <figure className="cc-trend-interactive">
    <figcaption><span>{t('Daily page views')}</span><output aria-live="polite">{formatDate(selected.date)} · <strong>{displayNumber.format(selected.count)}</strong></output></figcaption>
    {trend.length > 7 && <label className="cc-trend-select">{t('Choose a day')}
      <select className="cc-field" value={selected.date} onChange={event => setSelectedDate(event.target.value)}>
        {trend.map(point => <option key={point.date} value={point.date}>{formatDate(point.date)}</option>)}
      </select>
    </label>}
    <div className="cc-trend-inner">
      <div className="cc-trend-axis" aria-hidden="true"><span>{displayNumber.format(max)}</span><span>0</span></div>
      <div className="cc-trend-columns" style={{ gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))` }}>
        {trend.map(({ date, count }) => <button key={date} type="button" aria-pressed={date === selected.date}
          aria-label={`${formatDate(date)} · ${count} ${t('Page views')}`} onClick={() => setSelectedDate(date)}
          onFocus={() => setSelectedDate(date)} title={`${formatDate(date)} · ${count}`}>
          <span aria-hidden="true" className="cc-trend-track"><i style={{ height: `${100 * count / max}%` }} /></span>
          <small aria-hidden="true">{trend.length <= 7 || date === selected.date ? Number(date.slice(-2)) : ''}</small>
        </button>)}
      </div>
    </div>
  </figure>;
}

export function Overview() {
  const { t, locale } = useAdminCopy();
  const [days, setDays] = useState(7);
  const [feed, setFeed] = useState<'website' | 'admin'>('website');
  const range = rangeUrl(dateAt(days - 1), dateAt(0));
  const website = useAdminData<Report>(`${adminApi}/website/analytics?${range}`);
  const cv = useAdminData<Report>(`${adminApi}/website/cv?${range}`);
  const health = useAdminData<Health>(`${adminApi}/system/health`);
  const activity = useAdminData<Activity[]>(`${adminApi}/system/activity`);

  function refresh() {
    website.retry(); cv.retry(); health.retry(); activity.retry();
  }
  const metrics = [
    { label: 'Visitors', value: website.data?.visitors, icon: Users, tone: 'mint' },
    { label: 'Page views', value: website.data?.views, icon: Eye, tone: 'blue' },
    { label: 'Unique sessions', value: website.data?.sessions, icon: Timer, tone: 'violet' },
    { label: 'CV downloads', value: cv.data?.views, icon: Download, tone: 'amber' },
  ];

  return <div className="cc-page cc-ledger">
    <PageHeading title={t('Overview')} description={t('Your website activity and service status in one place.')} action={<div className="cc-overview-tools">
        <Button onClick={refresh} aria-label={t('Refresh overview')} title={t('Refresh overview')}>
          <RefreshCw size={16} aria-hidden="true" /><span>{t('Refresh')}</span>
        </Button>
      </div>} />
    <div className="cc-overview-grid">
    <section className="cc-traffic-focus" aria-labelledby="cc-traffic-heading">
      <header><div><h2 id="cc-traffic-heading"><BarChart3 size={23} aria-hidden="true" />{t('Website traffic')}</h2>
        <p>{t('Browser traffic estimate')}</p></div>
        <div className="cc-period" role="group" aria-label={t('Period')}>
          {[7, 30].map(value => <button type="button" key={value} aria-pressed={days === value} onClick={() => setDays(value)}>{t(`${value} days`)}</button>)}
        </div>
      </header>
      <dl className="cc-traffic-metrics">
        {metrics.map(({ label, value, icon: Icon, tone }) => <div key={label} data-tone={tone}>
          <dt><span><Icon size={17} aria-hidden="true" /></span>{t(label)}</dt>
          <dd>{value === undefined ? '—' : displayNumber.format(value)}</dd>
        </div>)}
      </dl>
      {website.loading && <Pending />}
      {website.data && <TrafficChart trend={website.data.trend} />}
      {website.error && <Failure message={website.error} retry={website.retry} />}
      {cv.error && <Failure message={cv.error} retry={cv.retry} />}
      <p className="cc-traffic-note">{t('Known bots and marked owner devices are excluded.')}
        {Boolean(website.data?.unclassified || cv.data?.unclassified) && <> {t('Older, unclassified visits are outside these totals.')}</>}
      </p>
    </section>
    <div className="cc-overview-side">
      <Panel title={t('Service health')} actions={<Link className="cc-text-link" to="/admin/system/infrastructure">{t('Infrastructure')}<ArrowRight size={15} aria-hidden="true" /></Link>}>
        {health.loading && <Pending />}
        {health.error && <Failure message="Service checks are unavailable." retry={health.retry} />}
        {health.data && <ServiceStatus health={health.data} />}
      </Panel>
      <nav className="cc-panel cc-workspace-list" aria-label={t('Workspaces')}>
        {shortcuts.map(({ label, path, detail, icon: Icon }) => <Link className="cc-module-row" key={label} to={path}>
          <i aria-hidden="true"><Icon size={19} /></i>
          <span><strong>{t(label)}</strong><small>{t(detail)}</small></span><ArrowRight size={16} aria-hidden="true" />
        </Link>)}
      </nav>
    </div>
    </div>
    <section className="cc-feed" aria-label={t('Recent website events')}>
      <header className="cc-feed-top">
        <div className="cc-feed-segments" role="group" aria-label={t('Filter events')}>
          <button type="button" aria-pressed={feed === 'website'} onClick={() => setFeed('website')}>{t('Recent website events')}</button>
          <button type="button" aria-pressed={feed === 'admin'} onClick={() => setFeed('admin')}>{t('Admin activity')}</button>
        </div>
        <Link className="cc-text-link" to={feed === 'website' ? '/admin/website/analytics' : '/admin/system/activity'}>
          {t(feed === 'website' ? 'View analytics' : 'View log')} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </header>
      {feed === 'website' ? <>
        {website.loading && <Pending />}
        {website.error && <Failure message={website.error} retry={website.retry} />}
        {website.data && <RecentEvents events={website.data.recent} />}
      </> : <>
        {activity.loading && <Pending />}
        {activity.error && <Failure message={activity.error} retry={activity.retry} />}
        {activity.data && <Timeline entries={activity.data.slice(0, 8)} />}
      </>}
    </section>
    {health.data && <p className="cc-overview-checked">{t('Checked')} {displayTime(health.data.checkedAt, locale)} ICT</p>}
  </div>;
}
