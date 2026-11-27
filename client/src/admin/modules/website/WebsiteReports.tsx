import { useAdminCopy } from '../../shared/copy';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { EventTable } from './EventTable';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, DataTable, Empty, Failure, PageHeading, Panel, Pending, StatStrip } from '../../shared/ui';
import { adminApi, dateAt, displayNumber, displayTime, rangeUrl, useAdminData, type RankedItem, type Report } from '../../shared/data';

export function Ranking({ rows }: { rows: RankedItem[] }) {
  const { t } = useAdminCopy();
  if (!rows.length) return <Empty>{t('No activity in this period.')}</Empty>;
  return <ol className="cc-ranking">{rows.map(row => <li key={row.label}>
    <div><span>{row.label === 'direct' ? t('Direct') : row.label}</span><strong>{displayNumber.format(row.count)}</strong></div>
    <span className="cc-ranking-track" aria-hidden="true"><span style={{ width: `${100 * row.count / rows[0].count}%` }} /></span>
  </li>)}</ol>;
}

type Interval = 'daily' | 'weekly' | 'monthly';
function bucket(date: string, interval: Interval) {
  if (interval === 'daily') return date;
  if (interval === 'monthly') return date.slice(0, 7) + '-01';
  const monday = new Date(date);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return monday.toISOString().slice(0, 10);
}

const tickFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function Trend({ report, title, interval = 'daily', changeInterval }: {
  report: Report; title: string; interval?: Interval; changeInterval?: (value: Interval) => void;
}) {
  const { t } = useAdminCopy();
  const totals = new Map<string, number>();
  for (const point of report.trend) {
    const key = bucket(point.date, interval);
    totals.set(key, (totals.get(key) ?? 0) + point.count);
  }
  const trend = Array.from(totals, ([date, count]) => ({ date, count }));
  const formatDate = (date: string) => (interval === 'monthly' ? monthFormat : tickFormat).format(new Date(date));

  return <Panel title={title} actions={changeInterval &&
    <select className="cc-field" aria-label={t('Trend interval')} value={interval}
      onChange={event => changeInterval(event.target.value as Interval)}>
      <option value="daily">{t('Daily')}</option><option value="weekly">{t('Weekly')}</option><option value="monthly">{t('Monthly')}</option>
    </select>
  }>
    {report.views === 0 ? <div className="cc-chart-empty"><strong>{t('No activity to chart yet')}</strong><span>{t('Recorded events will appear here for the selected dates.')}</span></div> : <>
      <div className="cc-chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={trend} margin={{ top: 12, right: 22, bottom: 4, left: 0 }}>
            <CartesianGrid stroke="var(--cc-border)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatDate} stroke="var(--cc-muted)" tickLine={false} minTickGap={24} fontSize={11} />
            <YAxis width={40} stroke="var(--cc-muted)" axisLine={false} tickLine={false} allowDecimals={false} fontSize={11} />
            <Tooltip labelFormatter={label => formatDate(String(label))} contentStyle={{ background: 'var(--cc-panel)', borderColor: 'var(--cc-border)', borderRadius: 6 }} />
            <Line dataKey="count" name={title} stroke="var(--cc-accent)" strokeWidth={2} dot={trend.length === 1} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="cc-trend-values"><summary>{t('View chart values')}</summary><DataTable label={title} rows={trend}
        rowKey={row => row.date} empty={t('No values.')} columns={[
          { label: t('Period starting'), render: row => row.date }, { label: t('Count'), render: row => displayNumber.format(row.count) },
        ]} /></details>
    </>}
  </Panel>;
}

function WebsiteReport({ downloads }: { downloads: boolean }) {
  const { t } = useAdminCopy();
  const [range, setRange] = useState(() => ({ from: dateAt(29), to: dateAt(0) }));
  const [draft, setDraft] = useState(range);
  const [interval, setInterval] = useState<Interval>('daily');
  const query = useAdminData<Report>(`${adminApi}/website/${downloads ? 'cv' : 'analytics'}?${rangeUrl(range.from, range.to)}`);
  const report = query.data;
  return <div className="cc-page">
    <PageHeading title={t(downloads ? 'CV manager' : 'Website analytics')}
      description={t(downloads ? 'Download history, referral sources, and versions of your public CV.' : 'Understand how visitors find and use devtiendang.blog.')}
      action={downloads && <a className="cc-button cc-button--secondary" href="/api/website/cv/download"><Download size={17} aria-hidden="true" /> {t('Download current CV')}</a>} />
    <form className="cc-filter" onSubmit={event => { event.preventDefault(); setRange(draft); }}>
      <label>{t('From')}<input className="cc-field" type="date" required value={draft.from} max={draft.to || undefined}
        onChange={event => setDraft({ ...draft, from: event.target.value })} /></label>
      <label>{t('To')}<input className="cc-field" type="date" required value={draft.to} min={draft.from || undefined}
        onChange={event => setDraft({ ...draft, to: event.target.value })} /></label>
      <Button type="submit">{t('Apply')}</Button><small>{t('Vietnam time')}</small>
    </form>
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {report && <>
      <p className="cc-panel-note">{t('Known bots and marked owner devices are excluded.')}{Boolean(report.unclassified) && <> {t('Older, unclassified visits are outside these totals.')}</>}</p>
      <StatStrip items={downloads ? [
        { label: t('CV downloads'), value: report.views }, { label: t('Current file version'), value: report.currentVersion || t('Unavailable') },
      ] : [
        { label: t('Total visitors'), value: report.visitors, detail: t('Distinct anonymous browsers') },
        { label: t('Page views'), value: report.views }, { label: t('Unique sessions'), value: report.sessions },
      ]} />
      <Trend report={report} title={t(downloads ? 'Downloads over time' : 'Page views over time')} interval={interval} changeInterval={setInterval} />
      <Panel title={t('Network providers')}>
        {report.networks.length ? <Ranking rows={report.networks} /> : <Empty>{t('Network data is unavailable for these visits.')}</Empty>}
        <p className="cc-panel-note">{t('The network reflects the visible connection, which can be a VPN or relay.')}</p>
      </Panel>
      <div className="cc-columns">
        {downloads ? <Panel title={t('CV versions')}>
          <DataTable label={t('CV versions')} rows={report.versions} rowKey={row => row.version ?? 'unknown'} empty={t('Versions appear after their first recorded download.')}
            columns={[
              { label: t('File ID'), render: row => <code>{row.version}</code> },
              { label: t('Downloads'), render: row => row.count },
              { label: t('Last download'), render: row => displayTime(row.lastDownload) },
            ]} />
        </Panel> : <Panel title={t('Most visited pages')}><Ranking rows={report.pages} /></Panel>}
        <Panel title={t(downloads ? 'Download sources' : 'Traffic sources')}><Ranking rows={report.sources} /></Panel>
      </div>
      <Panel title={t(downloads ? 'Download history' : 'Recent website events')}><EventTable events={report.recent} downloads={downloads} /></Panel>
    </>}
  </div>;
}

export function Analytics() { return <WebsiteReport key="analytics" downloads={false} />; }
export function CvManager() { return <WebsiteReport key="cv" downloads />; }
