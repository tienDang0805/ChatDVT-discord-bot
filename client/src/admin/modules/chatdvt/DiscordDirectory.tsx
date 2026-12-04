import { useState } from 'react';
import { ArrowRight, BarChart3, ChevronDown, ChevronLeft, ChevronRight, HelpCircle, MessageSquare, Search, Settings, Terminal, User, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminCopy } from '../../shared/copy';
import { displayNumber, displayTime, useAdminData } from '../../shared/data';
import { Button, Empty, Failure, PageHeading, Panel, Pending } from '../../shared/ui';
import { ChatDvtBack, chatDvtApi, ServerAvatar, serverLink, ServerPicker, ServerStatus, useDiscordServers, validServer, type DiscordServer } from './discord';
import './chatdvt.css';

const serverActions = [
  { path: '/quiz', label: 'Discord Quiz history', icon: HelpCircle },
  { path: '/members', label: 'Member personas', icon: Users },
  { path: '/prompts/discord', label: 'Discord system prompts', icon: Terminal },
  { path: '/conversations', label: 'Conversations', icon: MessageSquare },
  { path: '', label: 'View usage', icon: BarChart3 },
  { path: '/configuration', label: 'Bot configuration', icon: Settings },
];

function ServerDetails({ server }: { server: DiscordServer }) {
  const { t, locale } = useAdminCopy();
  return <section className="cc-panel dvt-server-detail" aria-label={t('Server details')}>
    <header><ServerAvatar server={server} /><div><h2>{server.name ?? t('Server name unavailable')}</h2><small>{server.id}</small></div>
      <ServerStatus status={server.status} /></header>
    <dl>
      <div><dt>{t('Discord members')}</dt><dd>{server.memberCount === null ? '—' : displayNumber.format(server.memberCount)}</dd></div>
      <div><dt>{t('All-time exchanges')}</dt><dd>{displayNumber.format(server.usage)}</dd></div>
      <div><dt>{t('Last recorded exchange')}</dt><dd>{server.lastActivity && <time dateTime={server.lastActivity}>{displayTime(server.lastActivity, locale)}</time> || '—'}</dd></div>
    </dl>
    <nav aria-label={t('Server actions')}>{serverActions.map(({ path, label, icon: Icon }) =>
      <Link className="cc-module-row dvt-tool" key={label} to={serverLink(path, server.id)}>
        <Icon size={18} aria-hidden="true" /><span>{t(label)}</span><ArrowRight size={16} aria-hidden="true" />
      </Link>)}</nav>
  </section>;
}

export function DiscordServers() {
  const { t, locale } = useAdminCopy();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const query = useDiscordServers();
  const servers = query.data?.servers ?? [];
  const needle = search.trim().toLocaleLowerCase(locale);
  const visible = servers.filter(server => `${server.name ?? ''} ${server.id}`.toLocaleLowerCase(locale).includes(needle));
  const selected = visible.find(server => server.id === params.get('guildId')) ?? visible[0];
  return <div className="cc-page dvt-page">
    <ChatDvtBack />
    <PageHeading title={t('Discord servers')} description={t('Browse servers and open their member personas, prompts, and usage.')}
      action={<Button onClick={query.retry}>{t('Refresh')}</Button>} />
    {query.data && !query.data.ready && <p className="dvt-notice" role="status">{t('Discord is disconnected. Saved server records are still available.')}</p>}
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {query.data && <div className="dvt-directory">
      {servers.length > 0 && <div className="cc-filter dvt-mobile-picker"><ServerPicker servers={servers}
        value={servers.find(server => server.id === params.get('guildId'))?.id ?? servers[0].id}
        onChange={value => { setSearch(''); setParams({ guildId: value }, { replace: true }); }} /></div>}
      <div className={servers.length ? 'dvt-desktop-directory' : undefined}><Panel title={t('Server directory')} actions={<span className="dvt-small">{displayNumber.format(visible.length)} / {displayNumber.format(servers.length)}</span>}>
        <label className="dvt-search"><Search size={17} aria-hidden="true" /><input className="cc-field" type="search" enterKeyHint="search"
          aria-label={t('Search server name or ID')} placeholder={t('Search server name or ID')} value={search} onChange={event => setSearch(event.target.value)} /></label>
        {visible.length ? <ul className="dvt-list">{visible.map(server => <li key={server.id}>
          <Link to={serverLink('/servers', server.id)} className="dvt-server-peek" preventScrollReset
            aria-current={selected?.id === server.id ? 'true' : undefined}>
            <ServerAvatar server={server} /><span><strong>{server.name ?? server.id}</strong>
              <ServerStatus status={server.status} /></span><ChevronRight size={16} aria-hidden="true" />
          </Link>
        </li>)}</ul> : <Empty>{needle ? 'No servers match this search.' : 'No Discord servers are available yet.'}</Empty>}
      </Panel></div>
      {selected && <ServerDetails server={selected} />}
    </div>}
  </div>;
}

type Member = {
  id: string; displayName: string; username: string | null; avatar: string | null; nickname: string; signature: string;
  usage: number; lastActivity: string | null;
};
type MembersPage = { source: 'discord' | 'recorded'; members: Member[]; next: string | null; limited: boolean };

function MemberRow({ member }: { member: Member }) {
  const { t, locale } = useAdminCopy();
  return <li><details className="dvt-member">
    <summary className="dvt-member-row">
      <span className="dvt-avatar" aria-hidden="true">{member.avatar ? <img src={member.avatar} alt="" width={40} height={40} loading="lazy" /> : <User size={18} />}</span>
      <span className="dvt-member-name"><strong>{member.displayName}</strong><small>{member.username ? `@${member.username}` : member.id}</small></span>
      <span className="dvt-member-persona">{t(member.nickname || member.signature ? 'Persona set' : 'No persona')}</span>
      <span className="dvt-member-usage"><strong>{displayNumber.format(member.usage)}</strong> <small>{t('exchanges')}</small></span>
      <ChevronDown size={17} aria-hidden="true" />
    </summary>
    <dl className="dvt-member-details">
      <div><dt>{t('Discord ID')}</dt><dd>{member.id}</dd></div>
      <div><dt>{t('ChatDVT nickname')}</dt><dd>{member.nickname || '—'}</dd></div>
      <div><dt>{t('Last recorded exchange')}</dt><dd>{member.lastActivity ? <time dateTime={member.lastActivity}>{displayTime(member.lastActivity, locale)}</time> : '—'}</dd></div>
      <div className="dvt-member-bio"><dt>{t('ChatDVT bio')}</dt><dd>{member.signature || '—'}</dd></div>
    </dl>
  </details></li>;
}

function MemberResults({ guildId }: { guildId: string }) {
  const { t } = useAdminCopy();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (cursors.length) params.set('after', cursors[cursors.length - 1]);
  const query = useAdminData<MembersPage>(`${chatDvtApi}/servers/${guildId}/members?${params}`);
  return <Panel title={t('Member directory')} actions={<Button onClick={query.retry}>{t('Refresh')}</Button>}>
    <form className="cc-filter dvt-member-filter" onSubmit={event => { event.preventDefault(); setSearch(input.trim()); setCursors([]); }}>
      <label>{t('Member name or Discord ID')}<input className="cc-field" type="search" maxLength={100} value={input}
        enterKeyHint="search" onChange={event => setInput(event.target.value)} /></label>
      <Button type="submit">{t('Search')}</Button>
      {search && <Button onClick={() => { setInput(''); setSearch(''); setCursors([]); }}>{t('Clear search')}</Button>}
    </form>
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {query.data && <>
      {query.data.source === 'recorded' && <p className="dvt-notice" role="status">{t('Showing members from saved Discord activity. Live membership is unavailable.')}</p>}
      {query.data.limited && <p className="dvt-notice">{t('Use a more specific name or Discord ID to narrow the Discord results.')}</p>}
      {query.data.members.length ? <ul className="dvt-list">{query.data.members.map(member => <MemberRow key={member.id} member={member} />)}</ul>
        : <Empty>{search ? 'No members match this search.' : 'No members on this page.'}</Empty>}
      {(cursors.length > 0 || query.data.next) && <div className="cc-pagination">
        <span>{t('Page')} {cursors.length + 1}</span>
        <Button aria-label={t('Previous page')} onClick={() => setCursors(cursors.slice(0, -1))} disabled={!cursors.length}><ChevronLeft size={18} /></Button>
        <Button aria-label={t('Next page')} onClick={() => { if (query.data?.next) setCursors([...cursors, query.data.next]); }} disabled={!query.data.next}><ChevronRight size={18} /></Button>
      </div>}
    </>}
  </Panel>;
}

export function DiscordMembers() {
  const { t } = useAdminCopy();
  const [params, setParams] = useSearchParams();
  const query = useDiscordServers();
  const servers = query.data?.servers ?? [];
  const selected = validServer(params.get('guildId')) || servers[0]?.id || '';
  return <div className="cc-page dvt-page">
    <ChatDvtBack to={selected ? serverLink('/servers', selected) : '/admin/chatdvt/servers'} label="Back to servers" />
    <PageHeading title={t('Member personas')} description={t('View the nicknames and bios that ChatDVT uses when replying to members.')}
      action={<Link className="cc-button cc-button--secondary" to={selected ? serverLink('/conversations', selected) : '/admin/chatdvt/conversations'}>{t('Conversations')}<ArrowRight size={16} aria-hidden="true" /></Link>} />
    <div className="cc-filter dvt-filter">
      <ServerPicker servers={servers} value={selected} onChange={value => setParams({ guildId: value }, { replace: true })} defaultLabel={selected ? undefined : 'Choose a server'} />
    </div>
    {query.loading && !selected && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {selected ? <MemberResults key={selected} guildId={selected} /> : query.data && <Empty>No Discord servers are available yet.</Empty>}
  </div>;
}
