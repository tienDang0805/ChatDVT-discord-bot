import { useAdminCopy } from '../../shared/copy';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../shared/api';
import { adminApi, displayNumber, displayTime, useAdminData } from '../../shared/data';
import { Button, DataTable, Failure, PageHeading, Panel, Pending } from '../../shared/ui';
import { ChatDvtBack, serverLink, ServerPicker, useDiscordServers, validServer } from './discord';
import './chatdvt.css';

type Conversation = {
  id: number; type: string; createdAt: string; content?: string; message?: string; response: string; username?: string;
};
type ConversationPage = { data: Conversation[]; pagination: { current: number; total: number; totalRecords: number } };

export function Conversations() {
  const { t, locale } = useAdminCopy();
  const [scope, setScope] = useSearchParams();
  const [platform, setPlatform] = useState<'discord' | 'facebook'>('discord');
  const guildId = validServer(scope.get('guildId'));
  const [page, setPage] = useState(1);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const guilds = useDiscordServers();
  const parameters = new URLSearchParams({ page: String(page), search });
  const pathname = platform === 'discord' ? `/logs/${guildId || 'global'}` : `${adminApi}/chatdvt/conversations/facebook`;
  const query = useAdminData<ConversationPage>(`${pathname}?${parameters}`);
  return <div className="cc-page dvt-page">
    <ChatDvtBack to={guildId ? serverLink('/servers', guildId) : '/admin/chatdvt'} label={guildId ? 'Back to servers' : 'Back to ChatDVT'} />
    <PageHeading title={t('Conversations')} description={t('Review stored Discord and Facebook exchanges. Public web chat has no server-side conversation history.')} />
    <form className="cc-filter dvt-filter" onSubmit={event => { event.preventDefault(); setSearch(input.trim()); setPage(1); }}>
      <label>{t('Channel')}<select className="cc-field" value={platform} onChange={event => {
        setPlatform(event.target.value === 'facebook' ? 'facebook' : 'discord'); setPage(1);
      }}><option value="discord">Discord</option><option value="facebook">Facebook</option></select></label>
      {platform === 'discord' && <ServerPicker servers={guilds.data?.servers ?? []} value={guildId} defaultLabel="All servers" onChange={value => {
        setScope(value ? { guildId: value } : {}, { replace: true }); setPage(1);
      }} />}
      <label>{t('Search history')}<input className="cc-field" type="search" enterKeyHint="search" maxLength={120} value={input}
        placeholder={t('Message or reply')} onChange={event => setInput(event.target.value)} /></label>
      <Button type="submit">{t('Search')}</Button>
    </form>
    {platform === 'discord' && guilds.error && <Failure message="The server list is unavailable." retry={guilds.retry} />}
    <Panel title={t('Conversation history')}>
      {query.loading && <Pending />}
      {query.error && <Failure message={query.error} retry={query.retry} />}
      {query.data && <>
        <DataTable label={t('Conversation history')} rows={query.data.data} rowKey={row => row.id}
          empty={t(search ? 'No conversations match this search.' : 'There are no stored conversations for this channel.')}
          columns={[
            { label: t('Time'), render: row => <time dateTime={row.createdAt}>{displayTime(row.createdAt, locale)}</time> },
            { label: t('Type'), render: row => row.type },
            ...(platform === 'discord' ? [{ label: t('User'), render: (row: Conversation) => row.username }] : []),
            { label: t('Message'), render: row => <span className="cc-message">{row.content ?? row.message}</span> },
            { label: t('Reply'), render: row => <span className="cc-message">{row.response}</span> },
          ]} />
        {query.data.pagination.total > 0 && <div className="cc-pagination">
          <span>{displayNumber.format(query.data.pagination.totalRecords)} {t('exchanges')} · {t('Page')} {page} / {query.data.pagination.total}</span>
          <Button aria-label={t('Previous page')} onClick={() => setPage(page - 1)} disabled={page <= 1}><ChevronLeft size={19} /></Button>
          <Button aria-label={t('Next page')} onClick={() => setPage(page + 1)} disabled={page >= query.data.pagination.total}><ChevronRight size={19} /></Button>
        </div>}
      </>}
    </Panel>
  </div>;
}

const personaFields = [
  ['identity', 'Identity'], ['purpose', 'Purpose'], ['hobbies', 'Hobbies'],
  ['personality', 'Personality'], ['writing_style', 'Writing style'],
] as const;
type Persona = Record<typeof personaFields[number][0], string>;

function PersonaForm({ initial, guildId }: { initial: Persona; guildId: string }) {
  const { t } = useAdminCopy();
  const [persona, setPersona] = useState(initial);
  const [saving, setSaving] = useState(false);
  return <form className="cc-form" onSubmit={async event => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post('/bot-persona', { ...persona, guildId });
      toast.success('Bot persona saved');
    } catch { toast.error('Couldn’t save the bot persona'); }
    finally { setSaving(false); }
  }}>
    {personaFields.map(([key, label]) => <label key={key}>{t(label)}
      <textarea className="cc-field" value={persona[key] || ''} maxLength={12000} rows={3}
        onChange={event => setPersona({ ...persona, [key]: event.target.value })} />
    </label>)}
    <Button type="submit" variant="primary" disabled={saving}>{t(saving ? 'Saving…' : 'Save persona')}</Button>
  </form>;
}

function CredentialForm({ guildId }: { guildId: string }) {
  const { t } = useAdminCopy();
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const query = useAdminData<{ configured: boolean }>(`${adminApi}/chatdvt/configuration/credential?guildId=${guildId}`);
  async function save(apiKey: string) {
    setSaving(true);
    try {
      await api.post('/gemini-api-key', { apiKey, guildId });
      setKey('');
      setConfirmClear(false);
      toast.success(apiKey ? 'Gemini credential saved' : 'Gemini credential removed');
      query.retry();
    } catch { toast.error('Couldn’t update the Gemini credential'); }
    finally { setSaving(false); }
  }
  return <Panel title={t('Gemini credential')}>
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {query.data && <form className="cc-form" onSubmit={event => { event.preventDefault(); if (key.trim()) void save(key.trim()); }}>
      <p>{t(query.data.configured ? 'A custom key is configured for this scope.' : 'This scope uses the default Gemini configuration.')}</p>
      <label>{t('New API key')}<input className="cc-field" type="password" autoComplete="new-password" value={key}
        maxLength={512} spellCheck={false} onChange={event => setKey(event.target.value)} /></label>
      <div className="cc-action-row">
        <Button type="submit" variant="primary" disabled={saving || !key.trim()}>{t('Save credential')}</Button>
        {query.data.configured && !confirmClear && <Button disabled={saving} onClick={() => setConfirmClear(true)}>{t('Remove custom key')}</Button>}
        {confirmClear && <><Button disabled={saving} onClick={() => void save('')}>{t('Confirm removal')}</Button><Button onClick={() => setConfirmClear(false)}>{t('Cancel')}</Button></>}
      </div>
    </form>}
  </Panel>;
}

export function BotConfiguration() {
  const { t } = useAdminCopy();
  const [scope, setScope] = useSearchParams();
  const guildId = validServer(scope.get('guildId'));
  const guilds = useDiscordServers();
  const persona = useAdminData<Persona>(`/bot-persona?guildId=${guildId || 'global'}`);
  return <div className="cc-page dvt-page">
    <ChatDvtBack to={guildId ? serverLink('/servers', guildId) : '/admin/chatdvt'} label={guildId ? 'Back to servers' : 'Back to ChatDVT'} />
    <PageHeading title={t('Bot identity & configuration')} description={t('Set the Discord persona and Gemini credentials globally or for an individual server.')} />
    <div className="cc-filter dvt-filter">
      <ServerPicker servers={guilds.data?.servers ?? []} value={guildId} defaultLabel="Global default"
        onChange={value => setScope(value ? { guildId: value } : {}, { replace: true })} />
    </div>
    {guilds.error && <Failure message="The server list is unavailable." retry={guilds.retry} />}
    <div className="cc-columns">
      <Panel title={t('Bot persona')}>
        {persona.loading && <Pending />}
        {persona.error && <Failure message={persona.error} retry={persona.retry} />}
        {persona.data && <PersonaForm key={guildId} initial={persona.data} guildId={guildId || 'global'} />}
      </Panel>
      <CredentialForm key={guildId} guildId={guildId || 'global'} />
    </div>
    <Link className="cc-text-link" to={guildId ? serverLink('/prompts/discord', guildId) : '/admin/chatdvt/prompts/discord'}>{t('Discord system prompts')} <ChevronRight size={16} /></Link>
  </div>;
}
