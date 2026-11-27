import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, RefreshCw, Smartphone } from 'lucide-react';
import { api } from '../../../shared/api';
import { useAdminCopy } from '../../shared/copy';
import { useTheme } from '../../../shared/contexts/ThemeContext';
import { LanguageSwitcher } from '../../../shared/components/LanguageSwitcher';
import { adminApi, displayTime, useAdminData, type Activity, type Health } from '../../shared/data';
import { Button, Failure, PageHeading, Panel, Pending, Timeline } from '../../shared/ui';

export function HealthItems({ health, includeGateway = true }: { health: Health; includeGateway?: boolean }) {
  const { t, locale } = useAdminCopy();
  const checks = [['Application API', health.api], ['SQLite', health.database], ['Analytics storage', health.analytics]];
  if (includeGateway) checks.push(['ChatDVT Discord gateway', health.discord]);
  return <ul className="cc-health">
    {checks.map(([label, status]) => {
      const healthy = status === 'reachable' || status === 'connected' || status === 'ready';
      const Icon = healthy ? CheckCircle2 : AlertCircle;
      return <li key={label}><span>{t(label)}</span><span className={healthy ? 'cc-healthy' : 'cc-unhealthy'}>
        <Icon size={16} aria-hidden="true" />{locale === 'vi' ? t(status) : status.charAt(0).toUpperCase() + status.slice(1)}
      </span></li>;
    })}
  </ul>;
}

export function Infrastructure() {
  const { t, locale } = useAdminCopy();
  const query = useAdminData<Health>(`${adminApi}/system/health`);
  return <div className="cc-page">
    <PageHeading title={t('Infrastructure health')} description={t('Checks run when this screen opens and when you refresh.')}
      action={<Button onClick={query.retry}><RefreshCw size={16} aria-hidden="true" /> {t('Run checks')}</Button>} />
    <Panel title={t('Service checks')}>
      {query.loading && <Pending />}
      {query.error && <Failure message={query.error} retry={query.retry} />}
      {query.data && <><HealthItems health={query.data} /><p className="cc-panel-note">{t('Checked')} {displayTime(query.data.checkedAt, locale)} ICT
        {query.data.discordPingMs != null && <> · Discord: {query.data.discordPingMs} ms</>}
      </p></>}
    </Panel>
    <Panel title={t('What these checks measure')}>
      <ul className="cc-health-explanation">
        <li><strong>{t('Application API')}</strong><span>{t('The authenticated Admin request returned a response.')}</span></li>
        <li><strong>SQLite</strong><span>{t('A query to the application database succeeded.')}</span></li>
        <li><strong>{t('Analytics storage')}</strong><span>{t('The application checked the schema used by website events and Admin activity.')}</span></li>
        <li><strong>Discord</strong><span>{t('The Discord client reports gateway readiness. This does not check AI replies or Messenger delivery.')}</span></li>
      </ul>
    </Panel>
  </div>;
}

export function ActivityLogs() {
  const { t } = useAdminCopy();
  const query = useAdminData<Activity[]>(`${adminApi}/system/activity`);
  return <div className="cc-page">
    <PageHeading title={t('Activity logs')}
      action={<Button onClick={query.retry}>{t('Refresh')}</Button>} />
    <Panel title={t('Latest 100 actions')}>
      {query.loading && <Pending />}
      {query.error && <Failure message={query.error} retry={query.retry} />}
      {query.data && <Timeline entries={query.data} />}
    </Panel>
  </div>;
}

function TrackingPreference() {
  const { t } = useAdminCopy();
  const url = `${adminApi}/website/tracking-preference`;
  const query = useAdminData<{ excluded: boolean }>(url);
  const excluded = query.data?.excluded;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function update(excluded: boolean) {
    setSaving(true);
    setError(false);
    try {
      await api.put(url, { excluded });
      query.retry();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return <Panel title={t('Exclude this device')}>
    <p className="cc-panel-note">{t('Repeat this on each browser. The installed iPhone app may have its own cookies.')}</p>
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {typeof excluded === 'boolean' && <div className="cc-setting">
      {excluded && <span role="status">{t('Device excluded')}</span>}
      <Button variant={excluded ? 'secondary' : 'primary'} disabled={saving} onClick={() => void update(!excluded)}>
        {t(saving ? 'Saving…' : excluded ? 'Count this device again' : 'Exclude this device')}
      </Button>
    </div>}
    {error && <Failure message="Couldn’t update the device preference." />}
  </Panel>;
}

export function SystemSettings() {
  const { t } = useAdminCopy();
  const { theme, toggleTheme } = useTheme();
  const { hash } = useLocation();
  const install = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hash === '#install') {
      install.current?.focus({ preventScroll: true });
      // The inner Admin scroll container owns the viewport.
      const container = install.current?.closest('main');
      const offset = install.current?.getBoundingClientRect().top;
      if (container && offset !== undefined) container.scrollTop += offset - container.getBoundingClientRect().top - 16;
    }
  }, [hash]);
  return <div className="cc-page">
    <PageHeading title={t('System settings')} />
    <Panel title={t('Preferences')}>
      <div className="cc-setting"><div><span>{t('Appearance')}</span></div><Button onClick={toggleTheme}>{t(theme === 'dark' ? 'Use light theme' : 'Use dark theme')}</Button></div>
      <div className="cc-setting"><div><span>{t('Language')}</span></div><LanguageSwitcher /></div>
    </Panel>
    <TrackingPreference />
    <div id="install" tabIndex={-1} ref={install}>
      <Panel title={t('Install on iPhone')}>
        <div className="cc-install">
          <Smartphone size={22} aria-hidden="true" />
          <div>
            <ol>
              <li>{t('Open devtiendang.blog/admin in Safari.')}</li>
              <li>{t('Open Share and choose Add to Home Screen.')}</li>
              <li>{t('Turn on Open as Web App if Safari shows that option.')}</li>
              <li>{t('Tap Add and open DVT Admin from your Home Screen.')}</li>
            </ol>
          </div>
        </div>
      </Panel>
    </div>
  </div>;
}
