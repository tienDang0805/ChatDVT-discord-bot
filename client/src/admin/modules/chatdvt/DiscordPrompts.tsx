import { ClipboardCopy } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import { useAdminCopy } from '../../shared/copy';
import { useAdminData } from '../../shared/data';
import { Button, Empty, Failure, PageHeading, Panel, Pending } from '../../shared/ui';
import { ChatDvtBack, chatDvtApi, serverLink, ServerPicker, useDiscordServers, validServer } from './discord';
import './chatdvt.css';

const features = {
  global: 'Main conversation', quiz: 'Quiz', catchTheWord: 'Word game', pet: 'Pet', pkGame: 'Battle',
  videoAnalysis: 'Video analysis', imageAnalysis: 'Image analysis',
} as const;
type Feature = keyof typeof features;
type Prompt = { configured: string | Record<string, unknown> | null; preview: string };

export function DiscordPrompts() {
  const { t } = useAdminCopy();
  const [params, setParams] = useSearchParams();
  const guildId = validServer(params.get('guildId'));
  const rawFeature = params.get('feature') ?? '';
  const feature = Object.hasOwn(features, rawFeature) ? rawFeature as Feature : 'global';
  const guilds = useDiscordServers();
  const query = useAdminData<Prompt>(`${chatDvtApi}/prompts/discord?${new URLSearchParams({ guildId: guildId || 'global', feature })}`);
  const result = query.data;

  function select(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('Prompt copied'));
    } catch {
      toast.error(t('Couldn’t copy the prompt. Select the text to copy it manually.'));
    }
  }

  return <div className="cc-page dvt-page">
    <ChatDvtBack to={guildId ? serverLink('/servers', guildId) : '/admin/chatdvt'} label={guildId ? 'Back to servers' : 'Back to ChatDVT'} />
    <PageHeading title={t('Discord system prompts')} description={t('Inspect overrides and preview the instructions used by the bot.')}
      action={<Button onClick={() => { query.retry(); guilds.retry(); }}>{t('Refresh')}</Button>} />
    <div className="cc-filter dvt-filter">
      <ServerPicker servers={guilds.data?.servers ?? []} value={guildId} defaultLabel="Global default" onChange={value => select('guildId', value)} />
      <label>{t('Feature')}<select className="cc-field" value={feature} onChange={event => select('feature', event.target.value)}>
        {Object.entries(features).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
      </select></label>
    </div>
    {guilds.error && <Failure message={guilds.error} retry={guilds.retry} />}
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {result && <div className="dvt-prompt-grid">
      <Panel title={t('Effective prompt')} actions={<Button onClick={() => void copy(result.preview)}>
        <ClipboardCopy size={16} aria-hidden="true" />{t('Copy prompt')}
      </Button>}>
        <p className="cc-panel-note">{t('Preview includes the bot persona, core rules, and a sample user ID.')}</p>
        <pre className="dvt-prompt" tabIndex={0} aria-label={t('Effective prompt')}>{result.preview.trim()}</pre>
      </Panel>
      <Panel title={t('Saved configuration')}>
        {result.configured === null ? <Empty>{guildId ? 'This server inherits the global prompt for this feature.' : 'No saved override for this feature. The bot uses its fallback.'}</Empty>
          : <pre className="dvt-prompt" tabIndex={0} aria-label={t('Saved configuration')}>{typeof result.configured === 'string' ? result.configured : JSON.stringify(result.configured, null, 2)}</pre>}
      </Panel>
    </div>}
  </div>;
}
