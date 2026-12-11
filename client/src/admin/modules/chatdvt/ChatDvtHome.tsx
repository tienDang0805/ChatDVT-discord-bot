import { ArrowRight, BarChart3, Bell, HelpCircle, MessagesSquare, Server, Settings, Terminal, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminCopy } from '../../shared/copy';
import { displayNumber, useAdminData } from '../../shared/data';
import { Button, DataTable, Empty, Failure, Panel, Pending, StatStrip } from '../../shared/ui';
import { chatDvtApi, ServerAvatar, serverLink, ServerPicker, useDiscordServers, validServer } from './discord';
import './chatdvt.css';

type UsageDay = { date: string; discord: number; facebook: number };
type Usage = {
  discord: number; facebook: number | null; discordUsers: number; trend: UsageDay[];
  types: { type: string; count: number }[];
};

const usageTypes: Record<string, string> = { chat: 'Text chat', image: 'Image analysis', video: 'Video analysis', voice: 'Voice', search: 'Web search' };
const tools = [
  { path: 'ai-usage', label: 'AI tokens and errors', icon: BarChart3 },
  { path: 'quiz', label: 'Discord Quiz history', icon: HelpCircle },
  { path: 'members', label: 'Member personas', icon: Users },
  { path: 'prompts/discord', label: 'Discord system prompts', icon: Terminal },
  { path: 'conversations', label: 'Conversations', icon: MessagesSquare },
  { path: 'configuration', label: 'Bot configuration', icon: Settings },
  { path: 'notifications', label: 'Notifications', icon: Bell },
];
const shortcuts = [
  { path: '/servers', label: 'Servers', icon: Server },
  { path: '/members', label: 'Members', icon: Users },
  { path: '/prompts/discord', label: 'System prompts', icon: Terminal },
];

function UsageChart({ data }: { data: Usage }) {
  const { t, locale } = useAdminCopy();
  const maximum = Math.max(1, ...data.trend.map(day => day.discord + day.facebook));
  const compact = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
  const dayLabel = (day: string) => compact.format(new Date(day));
  const dates = data.trend.map(day => day.date);
  return <Panel title={t('Daily usage')} actions={<span className="dvt-small">{t('Vietnam time')}</span>}>
    {data.discord || data.facebook ? <>
      <div className="dvt-chart" aria-hidden="true">
        <div className="dvt-chart-scale"><span>{displayNumber.format(maximum)}</span><span>0</span></div>
        <div className="dvt-chart-bars" style={{ gridTemplateColumns: `repeat(${data.trend.length}, minmax(0, 1fr))` }}>
          {data.trend.map(day => <div key={day.date} className="dvt-chart-column"
            title={`${dayLabel(day.date)} · Discord ${day.discord}${data.facebook === null ? '' : ` · Facebook ${day.facebook}`}`}>
            <span className="dvt-chart-facebook" style={{ height: `${day.facebook / maximum * 100}%` }} />
            <span className="dvt-chart-discord" style={{ height: `${day.discord / maximum * 100}%` }} />
          </div>)}
        </div>
        <div className="dvt-chart-dates"><span>{dayLabel(dates[0])}</span><span>{dayLabel(dates[Math.floor(dates.length / 2)])}</span><span>{dayLabel(dates[dates.length - 1])}</span></div>
      </div>
      <div className="dvt-chart-legend"><span><i className="dvt-chart-discord" />Discord</span>
        {data.facebook !== null && <span><i className="dvt-chart-facebook" />Facebook</span>}</div>
      <details className="cc-trend-values"><summary>{t('View chart values')}</summary>
        <DataTable label={t('Daily usage')} rows={data.trend} rowKey={row => row.date} empty="" columns={[
          { label: t('Date'), render: row => <time dateTime={row.date}>{dayLabel(row.date)}</time> },
          { label: 'Discord', render: row => displayNumber.format(row.discord) },
          ...(data.facebook === null ? [] : [{ label: 'Facebook', render: (row: UsageDay) => displayNumber.format(row.facebook) }]),
        ]} />
      </details>
    </> : <div className="cc-chart-empty"><BarChart3 size={24} aria-hidden="true" />
      <strong>{t('No recorded usage in this period.')}</strong>
    </div>}
  </Panel>;
}

export function ChatDvtHome() {
  const { t } = useAdminCopy();
  const [params, setParams] = useSearchParams();
  const days = params.get('days') === '30' ? 30 : 7;
  const guildId = validServer(params.get('guildId'));
  const guilds = useDiscordServers();
  const usageParams = new URLSearchParams({ days: String(days) });
  if (guildId) usageParams.set('guildId', guildId);
  const usage = useAdminData<Usage>(`${chatDvtApi}/usage?${usageParams}`);
  const report = usage.data;
  const active = [...(guilds.data?.servers ?? [])].sort((a, b) => (b.lastActivity ?? '').localeCompare(a.lastActivity ?? '')).slice(0, 3);
  function filter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return <div className="cc-page dvt-page">
    <header className="dvt-home-head">
      <div className="dvt-brand"><img src="/images/chibi/chatdvt.jpg" width={64} height={64} alt="" />
        <div><h1>ChatDVT</h1><p>{t('Monitor bot usage and manage your Discord servers.')}</p></div>
      </div>
      {guilds.data && <span className={`dvt-status dvt-status--${guilds.data.ready ? 'connected' : 'unavailable'}`}>
        <i aria-hidden="true" />{t(guilds.data.ready ? 'Discord gateway connected' : 'Discord gateway disconnected')}
      </span>}
    </header>
    <nav className="dvt-mobile-actions" aria-label={t('Manage ChatDVT')}>
      {shortcuts.map(({ path, label, icon: Icon }) => <Link key={path} className="cc-button cc-button--secondary"
        to={guildId ? serverLink(path, guildId) : `/admin/chatdvt${path}`}><Icon size={16} aria-hidden="true" />{t(label)}</Link>)}
    </nav>

    <section className="dvt-section" aria-labelledby="dvt-usage">
      <div className="dvt-section-head">
        <div><h2 id="dvt-usage">{t('Bot usage')}</h2><p>{t('Counts stored Discord and Facebook exchanges. Web chat is outside this report.')}</p></div>
        <div className="cc-filter dvt-filter">
          <ServerPicker servers={guilds.data?.servers ?? []} value={guildId} onChange={value => filter('guildId', value)} defaultLabel="All channels" />
          <label>{t('Period')}<select className="cc-field" value={days} onChange={event => filter('days', event.target.value)}>
            <option value="7">{t('7 days')}</option><option value="30">{t('30 days')}</option>
          </select></label>
          <Button onClick={() => { usage.retry(); guilds.retry(); }}>{t('Refresh')}</Button>
        </div>
      </div>
      {usage.loading && <Pending />}
      {usage.error && <Failure message={usage.error} retry={usage.retry} />}
      {report && <>
        <div className="dvt-usage-totals" data-platforms={report.facebook === null ? 'discord' : 'all'}>
          <StatStrip items={[
            { label: t('Discord exchanges'), value: report.discord },
            { label: t('Active Discord users'), value: report.discordUsers },
            ...(report.facebook === null ? [] : [{ label: t('Facebook exchanges'), value: report.facebook }]),
          ]} />
        </div>
        <div className="dvt-split">
          <UsageChart data={report} />
          <Panel title={t('Discord usage by feature')}>
            {report.types.length ? <ul className="cc-ranking dvt-types">{report.types.map(row => <li key={row.type}>
              <div><span>{usageTypes[row.type] ? t(usageTypes[row.type]) : row.type || t('Unknown')}</span><strong>{displayNumber.format(row.count)}</strong></div>
              <span className="cc-ranking-track" aria-hidden="true"><span style={{ width: `${row.count / report.discord * 100}%` }} /></span>
            </li>)}</ul> : <Empty>No Discord exchanges in this period.</Empty>}
          </Panel>
        </div>
      </>}
    </section>

    <div className="dvt-split">
      <Panel title={t('Discord servers')} actions={<Link className="cc-text-link" to="/admin/chatdvt/servers">{t('View servers')}<ArrowRight size={16} aria-hidden="true" /></Link>}>
        {guilds.loading && <Pending />}
        {guilds.error && <Failure message={guilds.error} retry={guilds.retry} />}
        {guilds.data && (active.length ? <ul className="dvt-list">{active.map(server => <li key={server.id}>
          <Link className="dvt-server-peek" to={serverLink('/servers', server.id)}><ServerAvatar server={server} />
            <span><strong>{server.name ?? server.id}</strong><small>{displayNumber.format(server.usage)} {t('recorded exchanges')}</small></span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>)}</ul> : <Empty>No Discord servers are available yet.</Empty>)}
      </Panel>
      <Panel title={t('Manage ChatDVT')}><nav aria-label={t('Manage ChatDVT')}>
        {tools.map(({ path, label, icon: Icon }) => <Link className="cc-module-row dvt-tool" key={path}
          to={guildId && path !== 'notifications' ? serverLink(`/${path}`, guildId) : `/admin/chatdvt/${path}`}>
          <Icon size={17} aria-hidden="true" /><span>{t(label)}</span><ArrowRight size={16} aria-hidden="true" />
        </Link>)}
      </nav></Panel>
    </div>
  </div>;
}
