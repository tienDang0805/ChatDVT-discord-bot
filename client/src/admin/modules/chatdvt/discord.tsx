import { ArrowLeft, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminCopy } from '../../shared/copy';
import { adminApi, useAdminData } from '../../shared/data';

export type DiscordServer = {
  id: string;
  name: string | null;
  icon: string | null;
  status: 'connected' | 'unavailable' | 'recorded';
  memberCount: number | null;
  usage: number;
  lastActivity: string | null;
};

export const chatDvtApi = `${adminApi}/chatdvt`;
export const useDiscordServers = () => useAdminData<{ ready: boolean; servers: DiscordServer[] }>(`${chatDvtApi}/servers`);
export const serverLink = (page: string, guildId: string) => `/admin/chatdvt${page}?${new URLSearchParams({ guildId })}`;

export function ServerAvatar({ server }: { server: DiscordServer }) {
  return <span className="dvt-avatar" aria-hidden="true">
    {server.icon ? <img src={server.icon} alt="" width={40} height={40} loading="lazy" /> : <Server size={19} />}
  </span>;
}

export function ServerStatus({ status }: { status: DiscordServer['status'] }) {
  const { t } = useAdminCopy();
  const label = { connected: 'Bot present', unavailable: 'Server unavailable', recorded: 'Recorded data' };
  return <span className={`dvt-status dvt-status--${status}`}><i aria-hidden="true" />{t(label[status])}</span>;
}

export function ServerPicker({ servers, value, onChange, defaultLabel }: {
  servers: DiscordServer[];
  value: string;
  onChange: (id: string) => void;
  defaultLabel?: string;
}) {
  const { t } = useAdminCopy();
  return <label>{t('Server')}
    <select className="cc-field" value={value} onChange={event => onChange(event.target.value)}>
      {defaultLabel && <option value="">{t(defaultLabel)}</option>}
      {value && !servers.some(server => server.id === value) && <option value={value}>{value}</option>}
      {servers.map(server => <option key={server.id} value={server.id}>{server.name ?? server.id}</option>)}
    </select>
  </label>;
}

export function ChatDvtBack({ to = '/admin/chatdvt', label = 'Back to ChatDVT' }: { to?: string; label?: string }) {
  const { t } = useAdminCopy();
  return <Link className="cc-text-link dvt-back" to={to}><ArrowLeft size={16} aria-hidden="true" />{t(label)}</Link>;
}

export const validServer = (value: string | null) => value && /^\d{17,20}$/.test(value) ? value : '';
