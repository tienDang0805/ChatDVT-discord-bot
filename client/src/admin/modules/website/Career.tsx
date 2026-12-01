import { useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, Briefcase, ChevronDown, Copy, Eye, Github, Globe2, Link2, Linkedin, Mail, Search } from 'lucide-react';
import { api } from '../../../shared/api';
import { useAdminCopy } from '../../shared/copy';
import { adminApi, dateAt, displayTime, rangeUrl, useAdminData, type VisitMetadata } from '../../shared/data';
import { Button, Dialog, Empty, Failure, PageHeading, Panel, Pending } from '../../shared/ui';
import { AUTHOR_SCHEMA } from '../../../../../src/shared/siteIdentity';
import { VisitDetails } from './VisitDetails';
import './career.css';

const endpoint = `${adminApi}/website/career`;
const labels: Record<string, string> = {
  linkedin: 'LinkedIn', github: 'GitHub', google: 'Google', email: 'Email',
  'job-board': 'Job board', direct: 'Direct / unknown', other: 'Other',
};
const placements = ['linkedin', 'github', 'email', 'job-board'];
const outcomeLabels = { recruiter_contact: 'Recruiter contacted me', interview: 'Interview' } as const;
type OutcomeKind = keyof typeof outcomeLabels;
type Outcome = { id: string; kind: OutcomeKind; date: string; source: string | null };
type Journey = VisitMetadata & {
  id: number; source: string; entry: string; portfolio: string; startedAt: string;
  campaign: string | null; referrerHost: string | null; downloaded: boolean; contacted: boolean;
};
type Source = { source: string; visits: number; downloads: number; contacts: number };
type CareerReport = { sources: Source[]; journeys: Journey[]; outcomeCounts: Partial<Record<OutcomeKind, number>>; outcomes: Outcome[] };
const sourceLabel = (value: string) => Object.hasOwn(labels, value) ? labels[value] : value;
const sourceIcons = { linkedin: Linkedin, github: Github, google: Search, email: Mail, 'job-board': Briefcase };
function SourceIcon({ source }: { source: string }) {
  const Icon = Object.hasOwn(sourceIcons, source) ? sourceIcons[source as keyof typeof sourceIcons] : Globe2;
  return <Icon size={16} aria-hidden="true" />;
}

function ShareLink() {
  const { t, locale } = useAdminCopy();
  const [source, setSource] = useState('linkedin');
  const [language, setLanguage] = useState(locale);
  const [status, setStatus] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const link = new URL(language === 'en' ? '/en/me' : '/me', AUTHOR_SCHEMA.url);
  link.search = new URLSearchParams({ utm_source: source, utm_campaign: 'recruiting' }).toString();
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link.href);
      setStatus('Link copied.');
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus('Select and copy the link above.');
    }
  }
  return <details className="cc-career-share">
    <summary><Link2 size={19} aria-hidden="true" /> {t('Build a recruiting link')} <ChevronDown size={17} aria-hidden="true" /></summary>
    <div className="cc-career-share-body">
      <p>{t('Choose a channel and share this link to your public portfolio.')}</p>
      <div className="cc-career-fields">
        <label>{t('Channel')}<select className="cc-field" value={source} onChange={event => { setSource(event.target.value); setStatus(''); }}>
          {placements.map(value => <option key={value} value={value}>{t(sourceLabel(value))}</option>)}
        </select></label>
        <label>{t('Portfolio language')}<select className="cc-field" value={language} onChange={event => { setLanguage(event.target.value as typeof locale); setStatus(''); }}>
          <option value="vi">Tiếng Việt</option><option value="en">English</option>
        </select></label>
      </div>
      <div className="cc-career-copy"><input className="cc-field" ref={field} readOnly value={link.href} aria-label={t('Recruiting link')} />
        <Button onClick={() => void copyLink()}><Copy size={16} aria-hidden="true" />{t('Copy link')}</Button>
      </div>
      {status && <p role="status">{t(status)}</p>}
    </div>
  </details>;
}

function JourneyList({ journeys }: { journeys: Journey[] }) {
  const { t, locale } = useAdminCopy();
  if (!journeys.length) return <Empty>No portfolio sessions for this selection.</Empty>;
  return <ol className="cc-career-feed">{journeys.map(row => <li key={row.id}>
    <details>
      <summary>
        <span className="cc-career-feed-title"><strong>{t(sourceLabel(row.source))}</strong>
          {row.campaign && <span className="cc-career-tag">{t('Recruiting link')}</span>}</span>
        <time dateTime={row.startedAt}>{displayTime(row.startedAt, locale)}</time>
        <span className="cc-career-feed-events"><code>{row.entry}</code>
          {row.downloaded && <span><ArrowDownToLine size={14} aria-hidden="true" /> {t('CV download')}</span>}
          {row.contacted && <span><Mail size={14} aria-hidden="true" /> {t('Contact click')}</span>}
          {!row.downloaded && !row.contacted && <span className="cc-career-quiet">{t('No CV download or contact click')}</span>}
        </span>
        <ChevronDown className="cc-career-expand" size={17} aria-hidden="true" />
      </summary>
      <dl className="cc-career-detail">
        <div><dt>{t('First page in period')}</dt><dd><code>{row.entry}</code></dd></div>
        <div><dt>{t('Portfolio page')}</dt><dd><code>{row.portfolio}</code></dd></div>
        <div><dt>{t('Referring domain')}</dt><dd>{row.referrerHost || t('Unavailable')}</dd></div>
        <VisitDetails visit={row} />
      </dl>
    </details>
  </li>)}</ol>;
}

function FilteredJourneys({ url, source }: { url: string; source: string }) {
  const query = useAdminData<CareerReport>(`${url}&${new URLSearchParams({ source })}`);
  if (query.loading) return <Pending />;
  if (query.error) return <Failure message={query.error} retry={query.retry} />;
  return <JourneyList journeys={query.data?.journeys ?? []} />;
}

function OutcomeLog({ outcomes, interviews, refresh }: { outcomes?: Outcome[]; interviews?: number; refresh: () => void }) {
  const { t, locale } = useAdminCopy();
  const [draft, setDraft] = useState({ kind: 'recruiter_contact' as OutcomeKind, date: dateAt(0), source: '' });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<Outcome>();
  const requestId = useRef<string | undefined>(undefined);
  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  function update(patch: Partial<typeof draft>) {
    setDraft({ ...draft, ...patch });
    requestId.current = undefined;
    setStatus('');
    setError('');
  }
  async function save() {
    setSaving(true);
    setError('');
    try {
      requestId.current ??= crypto.randomUUID();
      await api.post(`${endpoint}/outcomes`, { ...draft, id: requestId.current, source: draft.source || null });
      requestId.current = undefined;
      setStatus('Outcome saved.');
      refresh();
    } catch {
      setError('Couldn’t save the outcome. Try again.');
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    if (!deleting) return;
    setSaving(true);
    setError('');
    try {
      await api.delete(`${endpoint}/outcomes/${deleting.id}`);
      setDeleting(undefined);
      setStatus('');
      refresh();
    } catch {
      setError('Couldn’t delete the outcome. Try again.');
    } finally {
      setSaving(false);
    }
  }
  return <Panel title={t('Recruiting outcomes')} actions={interviews !== undefined && <span className="cc-career-tag">{t('Interviews')} <strong>{interviews}</strong></span>}>
    <p className="cc-panel-note">{t('A recruiting tag identifies the shared link. Recruiter contacts and interviews are logged by you.')}</p>
    <details className="cc-career-outcome-form">
      <summary>{t('Log an outcome')} <ChevronDown size={16} aria-hidden="true" /></summary>
      <form className="cc-career-fields" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label>{t('Outcome')}<select className="cc-field" value={draft.kind} disabled={saving} onChange={event => update({ kind: event.target.value as OutcomeKind })}>
          {Object.entries(outcomeLabels).map(([key, title]) => <option key={key} value={key}>{t(title)}</option>)}
        </select></label>
        <label>{t('Date')}<input className="cc-field" type="date" required max={dateAt(0)} value={draft.date} disabled={saving} onChange={event => update({ date: event.target.value })} /></label>
        <label>{t('Source')}<select className="cc-field" value={draft.source} disabled={saving} onChange={event => update({ source: event.target.value })}>
          <option value="">{t('Unknown')}</option>{[...placements, 'google', 'other'].map(value => <option key={value} value={value}>{t(sourceLabel(value))}</option>)}
        </select></label>
        <Button type="submit" variant="primary" disabled={saving}>{t(saving ? 'Saving…' : 'Save outcome')}</Button>
      </form>
    </details>
    {status && <p className="cc-panel-note" role="status">{t(status)}</p>}
    {error && !deleting && <Failure message={error} />}
    {outcomes && (outcomes.length ? <ul className="cc-career-outcomes">{outcomes.map(outcome => <li key={outcome.id}>
      <div><strong>{t(outcomeLabels[outcome.kind])}</strong>{outcome.source && <span>{t(sourceLabel(outcome.source))}</span>}</div>
      <time dateTime={outcome.date}>{formatDate.format(new Date(outcome.date))}</time>
      <Button variant="quiet" onClick={() => { setError(''); setDeleting(outcome); }}>{t('Delete outcome')}</Button>
    </li>)}</ul> : <Empty>No outcomes logged for these dates.</Empty>)}
    {deleting && <Dialog title={t('Delete this outcome?')} onClose={() => { if (!saving) { setDeleting(undefined); setError(''); } }}>
      <div className="cc-career-confirm">
        {error && <Failure message={error} />}
        <Button variant="primary" onClick={() => void remove()} disabled={saving}>{t('Delete outcome')}</Button>
      </div>
    </Dialog>}
  </Panel>;
}

export function Career() {
  const { t, locale } = useAdminCopy();
  const [rangeDays, setRangeDays] = useState(30);
  const [tagged, setTagged] = useState(false);
  const [source, setSource] = useState('');
  const url = `${endpoint}?${rangeUrl(dateAt(rangeDays - 1), dateAt(0))}&tagged=${tagged}`;
  const query = useAdminData<CareerReport>(url);
  const report = query.data;
  const number = new Intl.NumberFormat(locale);
  const total = report?.sources.reduce((sum, row) => ({ visits: sum.visits + row.visits, downloads: sum.downloads + row.downloads, contacts: sum.contacts + row.contacts }), { visits: 0, downloads: 0, contacts: 0 });
  const metrics = [
    { label: 'Portfolio sessions', value: total?.visits, icon: Eye },
    { label: 'Sessions with a CV download', value: total?.downloads, icon: ArrowDownToLine },
    { label: 'Sessions with a contact click', value: total?.contacts, icon: Mail },
    { label: 'Recruiter contacts', value: report && (report.outcomeCounts.recruiter_contact ?? 0), icon: Briefcase, manual: true },
  ];
  const selected = report?.sources.some(row => row.source === source) ? source : '';
  return <div className="cc-page cc-career">
    <PageHeading title={t('Career analytics')} description={t('See how people find your portfolio and what they do after arriving.')} />
    <ShareLink />
    <div className="cc-career-toolbar">
      <div className="cc-career-window" aria-label={t('Period')} role="group">
        {[7, 30].map(days => <Button key={days} variant="quiet" aria-pressed={rangeDays === days} onClick={() => { setRangeDays(days); setSource(''); }}>{t(`${days} days`)}</Button>)}
      </div>
      <label className="cc-career-check"><input type="checkbox" checked={tagged} onChange={event => { setTagged(event.target.checked); setSource(''); }} /> {t('Recruiting links only')}</label>
      <small>{t('Vietnam time')}</small>
    </div>
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {report && <>
      <dl className="cc-career-metrics">{metrics.map(({ icon: Icon, label, value, manual }) => <div key={label} data-manual={manual || undefined}>
        <dt><Icon aria-hidden="true" size={18} />{t(label)}</dt><dd>{value === undefined ? '—' : number.format(value)}</dd>
        {manual && <span>{t('Logged by you')}</span>}
      </div>)}</dl>
      <p className="cc-career-note">{t('Each session is counted once per metric. Portfolio includes Home and Me. Known bots and marked owner devices are excluded.')}</p>
      <div className="cc-career-columns">
        <Panel title={t('Acquisition sources')}>
          {report.sources.length ? <ol className="cc-career-sources">{report.sources.map(row => <li key={row.source}>
            <button type="button" className="cc-career-source" aria-pressed={selected === row.source} onClick={() => {
              setSource(selected === row.source ? '' : row.source);
              if (window.matchMedia('(max-width: 1100px)').matches) document.getElementById('career-journeys')?.scrollIntoView({ block: 'start' });
            }}>
              <span className="cc-career-source-title"><strong><SourceIcon source={row.source} />{t(sourceLabel(row.source))}</strong><span>{number.format(row.visits)} <ArrowUpRight size={15} aria-hidden="true" /></span></span>
              <span className="cc-career-source-bar" aria-hidden="true"><span style={{ width: `${100 * row.visits / report.sources[0].visits}%` }} /></span>
              <span className="cc-career-source-events"><span>{t('CV download')} <b>{number.format(row.downloads)}</b></span><span>{t('Contact click')} <b>{number.format(row.contacts)}</b></span></span>
            </button>
          </li>)}</ol> : <Empty>No portfolio sessions for this selection.</Empty>}
        </Panel>
        <div id="career-journeys"><Panel title={t('Recent journeys')} actions={<select aria-label={t('Source')} className="cc-field cc-career-source-select" value={selected} onChange={event => setSource(event.target.value)}>
          <option value="">{t('All sources')}</option>{report.sources.map(row => <option key={row.source} value={row.source}>{t(sourceLabel(row.source))}</option>)}
        </select>}>
          {selected ? <FilteredJourneys url={url} source={selected} /> : <JourneyList journeys={report.journeys} />}
        </Panel></div>
      </div>
    </>}
    <OutcomeLog outcomes={report?.outcomes} interviews={report && (report.outcomeCounts.interview ?? 0)} refresh={query.retry} />
  </div>;
}
