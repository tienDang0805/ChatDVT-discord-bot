import { displayTime, type WebsiteEvent } from '../../shared/data';
import { useAdminCopy } from '../../shared/copy';
import { DataTable } from '../../shared/ui';

export const eventLabels: Record<string, string> = {
  page_view: 'Page view', cv_download: 'CV download', project_view: 'Project view',
  contact_click: 'Contact click', github_click: 'GitHub click', external_link_click: 'External link click',
};

export function EventTable({ events, downloads = false }: {
  events: WebsiteEvent[]; downloads?: boolean;
}) {
  const { t, locale } = useAdminCopy();
  return <DataTable label={t(downloads ? 'Download history' : 'Recent website events')} rows={events} rowKey={row => row.id}
    empty={t(downloads ? 'No CV downloads were recorded in this period.' : 'No website events were recorded in this period.')}
    columns={[
      { label: t(downloads ? 'Version' : 'Event'), render: row => downloads ? <code>{row.version}</code> :
        <span className={row.kind === 'cv_download' ? 'cc-download-event' : undefined}>{t(eventLabels[row.kind] || row.kind)}</span> },
      { label: t('Page'), render: row => <code>{row.path}</code> },
      { label: t('Source'), render: row => row.source === 'direct' ? t('Direct') : row.source },
      { label: t('Network'), render: row => row.network || t('Unknown network') },
      { label: t('Time'), render: row => <time dateTime={row.createdAt}>{displayTime(row.createdAt, locale)}</time> },
    ]} />;
}
