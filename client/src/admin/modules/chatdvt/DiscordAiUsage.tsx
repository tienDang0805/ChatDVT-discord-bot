import { ExternalLink } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAdminCopy } from '../../shared/copy';
import { displayTime, useAdminData } from '../../shared/data';
import { Button, DataTable, Failure, PageHeading, Panel, Pending, StatStrip } from '../../shared/ui';
import { ChatDvtBack, chatDvtApi, ServerPicker, useDiscordServers, validServer } from './discord';
import './chatdvt.css';

type ErrorCount = { error: string; count: number };
type Metrics = {
  calls: number; failures: number; averageMs: number | null; p95Ms: number | null;
  inputTokens: number | null; outputTokens: number | null; totalTokens: number | null; tokenSamples: number;
};
type MetricRow = Metrics & { key: string; errors: ErrorCount[] };
type Report = {
  total: Metrics; guilds: MetricRow[]; models: MetricRow[]; features: MetricRow[]; firstRecordedAt: string | null;
  since: string; until: string; textModelOrder: string[];
};

const errorLabels: Record<string, [string, string]> = {
  quota: ['Quota (429)', 'Quota (429)'],
  timeout: ['Hết thời gian', 'Timeout'],
  access: ['Quyền truy cập', 'Access'],
  model_unavailable: ['Model không khả dụng', 'Model unavailable'],
  invalid_request: ['Yêu cầu không hợp lệ', 'Invalid request'],
  provider: ['Lỗi nhà cung cấp', 'Provider error'],
  other: ['Lỗi khác', 'Other error'],
};

export function DiscordAiUsage() {
  const { t, locale } = useAdminCopy();
  const vi = locale === 'vi';
  const l = (vn: string, en: string) => vi ? vn : en;
  const [params, setParams] = useSearchParams();
  const guildId = validServer(params.get('guildId'));
  const days = params.get('days') === '1' ? '1' : params.get('days') === '30' ? '30' : '7';
  const servers = useDiscordServers();
  const filters = new URLSearchParams({ days });
  if (guildId) filters.set('guildId', guildId);
  const usage = useAdminData<Report>(`${chatDvtApi}/ai-usage?${filters}`);
  const report = usage.data;
  const numbers = new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US');
  const format = (number: number | null) => number === null ? '—' : numbers.format(number);
  const ms = (number: number | null) => number === null ? '—' : `${format(number)} ms`;
  const percent = (failures: number, calls: number) => new Intl.NumberFormat(vi ? 'vi-VN' : 'en-US', {
    style: 'percent', maximumFractionDigits: 1,
  }).format(calls ? failures / calls : 0);
  const failureLabel = l('Lỗi / lần gọi', 'Failures / calls');
  const name = (key: string) => servers.data?.servers.find(server => server.id === key)?.name ?? key;

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function table(title: string, heading: string, rows: MetricRow[], label = (key: string) => key) {
    return <Panel title={title}>
      <DataTable label={title} rows={rows} rowKey={row => row.key} empty={l('Chưa có lần gọi được ghi nhận.', 'No recorded calls.')} columns={[
        { label: heading, render: row => <strong>{label(row.key)}</strong> },
        { label: failureLabel, render: row => <>{format(row.failures)} / {format(row.calls)} · {percent(row.failures, row.calls)}</> },
        { label: l('Loại lỗi', 'Error causes'), render: row => row.errors.length
          ? row.errors.map(e => `${errorLabels[e.error]?.[vi ? 0 : 1] ?? e.error}: ${format(e.count)}`).join(' · ') : '—' },
        { label: l('Token vào / ra', 'Input / output tokens'), render: row => `${format(row.inputTokens)} / ${format(row.outputTokens)}` },
        { label: l('Tổng token', 'Total tokens'), render: row => <>{format(row.totalTokens)} <small className="dvt-small">({format(row.tokenSamples)}/{format(row.calls)})</small></> },
        { label: 'P95', render: row => ms(row.p95Ms) },
      ]} />
    </Panel>;
  }

  return <div className="cc-page dvt-page">
    <ChatDvtBack />
    <PageHeading title={l('Token và lỗi AI', 'AI tokens and errors')} description={l(
      'Theo dõi các lần bot Discord gọi Gemini theo server, model và tính năng.',
      'Track Discord bot calls to Gemini by server, model and feature.',
    )} action={<a className="cc-button cc-button--secondary" href="https://aistudio.google.com/rate-limit" target="_blank" rel="noreferrer">
      {l('Xem quota trong AI Studio', 'View quota in AI Studio')} <ExternalLink size={16} aria-hidden="true" />
    </a>} />
    <div className="cc-filter dvt-filter dvt-ai-filter">
      <ServerPicker servers={servers.data?.servers ?? []} value={guildId} onChange={value => filter('guildId', value)} defaultLabel="All servers" />
      <label>{t('Period')}<select className="cc-field" value={days} onChange={event => filter('days', event.target.value)}>
        <option value="1">{l('24 giờ qua', 'Last 24 hours')}</option>
        <option value="7">{t('7 days')}</option>
        <option value="30">{t('30 days')}</option>
      </select></label>
      <Button onClick={() => { usage.retry(); servers.retry(); }}>{t('Refresh')}</Button>
    </div>
    {servers.error && <Failure message={servers.error} retry={servers.retry} />}
    {usage.loading && <Pending />}
    {usage.error && <Failure message={l('Không đọc được số liệu AI. Kiểm tra cơ sở dữ liệu rồi thử lại.', 'AI usage could not load. Check storage and try again.')} retry={usage.retry} />}
    {report && <>
      <StatStrip items={[
        { label: l('Lần gọi Gemini', 'Gemini calls'), value: format(report.total.calls) },
        { label: failureLabel, value: `${format(report.total.failures)} / ${format(report.total.calls)}`, detail: report.total.calls ? percent(report.total.failures, report.total.calls) : undefined },
        { label: l('Tổng token', 'Total tokens'), value: format(report.total.totalTokens), detail: l(
          `${format(report.total.tokenSamples)}/${format(report.total.calls)} lần có số token`,
          `${format(report.total.tokenSamples)}/${format(report.total.calls)} calls reported tokens`,
        ) },
        { label: l('Latency Gemini', 'Gemini latency'), value: ms(report.total.p95Ms), detail: `P95 · ${l('Trung bình', 'Average')} ${ms(report.total.averageMs)}` },
      ]} />
      <p className="dvt-small">{l(
        'Mỗi lần thử lại hoặc đổi model được tính riêng. Token lấy từ Gemini. Latency đo thời gian chờ Gemini, chưa gồm gửi tin nhắn Discord.',
        'Retries and fallback calls each count separately. Token counts come from Gemini. Latency measures time waiting for Gemini, excluding Discord delivery.',
      )}{' '}{report.firstRecordedAt ? l(
        `Bản ghi đầu tiên: ${displayTime(report.firstRecordedAt, locale)}.`,
        `First record: ${displayTime(report.firstRecordedAt, locale)}.`,
      ) : l('Chưa ghi nhận dữ liệu từ khi bật theo dõi.', 'No data has been recorded since tracking was enabled.')}</p>
      {table(l('Theo máy chủ Discord', 'By Discord server'), l('Máy chủ', 'Server'), report.guilds, name)}
      {table(l('Theo model', 'By model'), 'Model', report.models)}
      {table(l('Theo tính năng', 'By feature'), l('Tính năng', 'Feature'), report.features, key => key === 'message' ? l('Tin nhắn Discord', 'Discord messages') : key === 'interaction' ? l('Nút và biểu mẫu', 'Buttons and forms') : `/${key}`)}
      <Panel title={l('Thứ tự model chat văn bản', 'Text model fallback order')}>
        <ol>{report.textModelOrder.map(model => <li key={model}><code>{model}</code></li>)}</ol>
      </Panel>
    </>}
  </div>;
}
