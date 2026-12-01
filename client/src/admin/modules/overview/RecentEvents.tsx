import { useState } from 'react';
import { ArrowRight, Download, FileText, MousePointer2 } from 'lucide-react';
import type { WebsiteEvent } from '../../shared/data';
import { displayTime } from '../../shared/data';
import { useAdminCopy } from '../../shared/copy';
import { Dialog, Empty } from '../../shared/ui';
import { eventLabels } from '../website/EventTable';
import { VisitDetails } from '../website/VisitDetails';

export function RecentEvents({ events }: { events: WebsiteEvent[] }) {
  const [kind, setKind] = useState('');
  const [selected, setSelected] = useState<WebsiteEvent>();
  const { t, locale } = useAdminCopy();
  const kinds = [...new Set(events.map(event => event.kind))];
  const activeKind = kinds.includes(kind) ? kind : '';
  const visible = events.filter(event => !activeKind || activeKind === event.kind).slice(0, 8);
  return <>
    <div className="cc-feed-toolbar">
      <label><span className="sr-only">{t('Filter events')}</span>
        <select className="cc-field" value={activeKind} onChange={event => setKind(event.target.value)}>
          <option value="">{t('All events')}</option>
          {kinds.map(key => <option key={key} value={key}>{t(eventLabels[key] || key)}</option>)}
        </select>
      </label>
    </div>
    {!visible.length && <Empty>{t('No events match this filter.')}</Empty>}
    <ul className="cc-event-feed">
      {visible.map(event => {
        const Icon = event.kind === 'cv_download' ? Download : event.kind.endsWith('click') ? MousePointer2 : FileText;
        return <li key={event.id}>
          <button type="button" onClick={() => setSelected(event)}>
            <span className="cc-event-glyph" data-download={event.kind === 'cv_download'}><Icon size={17} aria-hidden="true" /></span>
            <span className="cc-event-copy"><strong>{t(eventLabels[event.kind] || event.kind)}</strong><small><code>{event.path}</code> · {event.source === 'direct' ? t('Direct') : event.source}</small></span>
            <time dateTime={event.createdAt}>{displayTime(event.createdAt, locale)}</time><ArrowRight size={15} aria-hidden="true" />
          </button>
        </li>;
      })}
    </ul>
    {selected && <Dialog title={t('Event details')} sheet onClose={() => setSelected(undefined)}>
      <dl className="cc-event-detail">
        {[
          [t('Event'), t(eventLabels[selected.kind] || selected.kind)], [t('Page'), selected.path],
          [t('Source'), selected.source === 'direct' ? t('Direct') : selected.source],
          [t('Time'), displayTime(selected.createdAt, locale)],
        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        <VisitDetails visit={selected} />
      </dl>
      <p className="cc-panel-note">{t('The network reflects the visible connection, which can be a VPN or relay.')}</p>
    </Dialog>}
  </>;
}
