import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, HelpCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminCopy } from '../../shared/copy';
import { displayNumber, displayTime, useAdminData } from '../../shared/data';
import { Button, DataTable, Empty, Failure, PageHeading, Panel, Pending, StatStrip } from '../../shared/ui';
import { ChatDvtBack, chatDvtApi, serverLink, ServerPicker, useDiscordServers, validServer } from './discord';
import './chatdvt.css';
import './discord-quiz.css';

const statuses = { active: 'In progress', completed: 'Completed', cancelled: 'Cancelled', interrupted: 'Interrupted' } as const;
type Status = keyof typeof statuses;
type Run = {
  id: string; channelId: string; channelName: string | null; creatorId: string; creatorName: string;
  topic: string; difficulty: string; tone: string; timeLimitSecs: number; status: Status;
  startedAt: string; endedAt: string | null; questions: number; players: number;
};
type Breakdown = { label: string; count: number }[];
type QuizReport = {
  totals: Record<Status, number> & { started: number; players: number };
  topics: Breakdown; difficulty: Breakdown; runs: Run[];
  pagination: { page: number; pages: number; count: number };
};
type Question = {
  id: string; position: number; question: string; options: string[]; responses: number;
  correctAnswerIndex: number | null; results: { correct: number; options: number[] } | null;
};
type RunDetail = {
  run: Run; questions: Question[];
  leaderboard: { userId: string; username: string; correct: number; answers: number }[];
};

const number = (value: number) => displayNumber.format(value);
const quizLocation = (params: URLSearchParams) => `/admin/chatdvt/quiz?${params}`;
const quizApi = (guildId: string) => `${chatDvtApi}/servers/${guildId}/quiz`;

function QuizStatus({ status }: { status: Status }) {
  const { t } = useAdminCopy();
  return <span className="dvt-quiz-status" data-status={status}>{t(statuses[status])}</span>;
}

function BreakdownList({ title, items }: { title: string; items: Breakdown }) {
  return <Panel title={title}>
    {items.length ? <ul className="cc-ranking">{items.map(item => <li key={item.label}>
      <div><span>{item.label}</span><strong>{number(item.count)}</strong></div>
    </li>)}</ul> : <Empty>No data in this period.</Empty>}
  </Panel>;
}

function QuizHistory({ guildId, serverPicker }: { guildId: string; serverPicker: ReactNode }) {
  const { t, locale } = useAdminCopy();
  const [params, setParams] = useSearchParams();
  const days = params.get('days') === '7' ? '7' : '30';
  const rawStatus = params.get('status') ?? '';
  const status = Object.hasOwn(statuses, rawStatus) ? rawStatus : '';
  const rawPage = Number(params.get('page') ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;
  const filters = new URLSearchParams({ days, page: String(page) });
  if (status) filters.set('status', status);
  const query = useAdminData<QuizReport>(`${quizApi(guildId)}?${filters}`);

  function update(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (name !== 'page') next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  const report = query.data;
  return <>
    <div className="cc-filter dvt-filter">
      {serverPicker}
      <label>{t('Period')}<select className="cc-field" value={days} onChange={event => update('days', event.target.value)}>
        <option value="7">{t('7 days')}</option><option value="30">{t('30 days')}</option>
      </select></label>
      <label>{t('Quiz status')}<select className="cc-field" value={status} onChange={event => update('status', event.target.value)}>
        <option value="">{t('All statuses')}</option>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
      </select></label>
      <Button onClick={query.retry}>{t('Refresh')}</Button>
    </div>
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {report && <>
      <StatStrip items={[
        { label: t('Games started'), value: report.totals.started },
        { label: t('In progress'), value: report.totals.active },
        { label: t('Completed'), value: report.totals.completed },
        { label: t('Cancelled'), value: report.totals.cancelled },
        { label: t('Interrupted'), value: report.totals.interrupted },
        { label: t('Unique players'), value: report.totals.players },
      ]} />
      <div className="dvt-split">
        <Panel title={t('Quiz sessions')} actions={<span className="dvt-small">{t('Vietnam time')}</span>}>
          {report.runs.length ? <ul className="dvt-list">{report.runs.map(run => {
            const detail = new URLSearchParams(params);
            detail.set('guildId', guildId);
            detail.set('runId', run.id);
            return <li key={run.id}><Link className="cc-module-row dvt-quiz-row" to={quizLocation(detail)}>
              <span className="dvt-quiz-run">
                <strong>{run.topic}</strong>
                <span className="dvt-small">{run.difficulty} · <time dateTime={run.startedAt}>{displayTime(run.startedAt, locale)}</time></span>
                <span className="dvt-small">{number(run.questions)} {t('questions')} · {number(run.players)} {t('players')}
                  {run.channelName && <> · #{run.channelName}</>}
                </span>
              </span>
              <QuizStatus status={run.status} /><ChevronRight size={17} aria-hidden="true" />
            </Link></li>;
          })}</ul> : <Empty>{report.totals.started ? 'No Quiz sessions match these filters.' : 'Quiz history appears here after the server starts a recorded game.'}</Empty>}
          {(report.pagination.pages > 1 || page > 1) && <div className="cc-pagination">
            <span>{t('Page')} {page} / {Math.max(1, report.pagination.pages)}</span>
            <Button aria-label={t('Previous page')} onClick={() => update('page', String(page - 1))} disabled={page <= 1}><ChevronLeft size={18} /></Button>
            <Button aria-label={t('Next page')} onClick={() => update('page', String(page + 1))} disabled={page >= report.pagination.pages || page >= 10000}><ChevronRight size={18} /></Button>
          </div>}
        </Panel>
        <div className="grid min-w-0 gap-4">
          <BreakdownList title={t('Top Quiz topics')} items={report.topics} />
          <BreakdownList title={t('Quiz difficulty')} items={report.difficulty} />
        </div>
      </div>
    </>}
  </>;
}

function QuestionRow({ item }: { item: Question }) {
  const { t, locale } = useAdminCopy();
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  return <li><details className="dvt-quiz-question">
    <summary>
      <HelpCircle size={20} aria-hidden="true" />
      <span><strong>{item.position}. {item.question}</strong><small>{number(item.responses)} {t('answers submitted')}</small></span>
      <ChevronDown size={17} aria-hidden="true" />
    </summary>
    <div className="dvt-quiz-options">
      {item.results
        ? <p>{number(item.results.correct)} / {number(item.responses)} {t('correct answers')}{item.responses > 0 && <> · {percent.format(item.results.correct / item.responses)}</>}</p>
        : <p>{t('Results appear after the bot announces the answer.')}</p>}
      <ol>{item.options.map((option, index) => {
        const correct = index === item.correctAnswerIndex;
        return <li key={index} data-correct={correct || undefined}>
          <span aria-hidden="true">{'ABCD'[index]}</span><span>{option}</span>
          {correct && <strong>{t('Correct answer')}</strong>}
          {item.results && <small>{number(item.results.options[index])} {t('votes')}</small>}
        </li>;
      })}</ol>
    </div>
  </details></li>;
}

function QuizSession({ guildId, runId, backTo }: { guildId: string; runId: string; backTo: string }) {
  const { t, locale } = useAdminCopy();
  const query = useAdminData<RunDetail>(`${quizApi(guildId)}/${runId}`);
  const detail = query.data;
  const run = detail?.run;
  return <>
    <ChatDvtBack to={backTo} label="Back to Quiz history" />
    <PageHeading title={run?.topic ?? t('Quiz session')} description={run && `${run.difficulty} · ${run.tone}`}
      action={<Button onClick={query.retry}>{t('Refresh')}</Button>} />
    {query.loading && <Pending />}
    {query.error && <Failure message={query.error} retry={query.retry} />}
    {detail && run && <>
      <Panel title={t('Session details')} actions={<QuizStatus status={run.status} />}>
        <dl className="dvt-quiz-metadata">
          <div><dt>{t('Channel')}</dt><dd><a className="cc-text-link" href={`https://discord.com/channels/${guildId}/${run.channelId}`} target="_blank" rel="noreferrer">
            {run.channelName ? `#${run.channelName}` : run.channelId}<ArrowUpRight size={15} aria-hidden="true" /></a></dd></div>
          <div><dt>{t('Quiz host')}</dt><dd>{run.creatorName || run.creatorId}</dd></div>
          <div><dt>{t('Started at')}</dt><dd><time dateTime={run.startedAt}>{displayTime(run.startedAt, locale)}</time></dd></div>
          <div><dt>{t('Ended at')}</dt><dd>{run.endedAt ? <time dateTime={run.endedAt}>{displayTime(run.endedAt, locale)}</time> : '—'}</dd></div>
          <div><dt>{t('Time per question')}</dt><dd>{number(run.timeLimitSecs)} {t('seconds')}</dd></div>
          <div><dt>{t('Players who answered')}</dt><dd>{number(run.players)}</dd></div>
        </dl>
      </Panel>
      <div className="dvt-split">
        <Panel title={t('Published questions')} actions={<span className="dvt-small">{number(detail.questions.length)}</span>}>
          {detail.questions.length ? <ol className="dvt-list">{detail.questions.map(item => <QuestionRow key={item.id} item={item} />)}</ol>
            : <Empty>No questions were recorded for this session.</Empty>}
        </Panel>
        <Panel title={t('Leaderboard')}>
          <p className="cc-panel-note">{t('Scores use answers from revealed questions.')}</p>
          <DataTable rows={detail.leaderboard.map((row, index) => ({ ...row, rank: index + 1 }))} rowKey={row => row.userId}
            label={t('Leaderboard')} empty={t('No revealed answers to rank.')} columns={[
              { label: '#', render: row => row.rank },
              { label: t('User'), render: row => row.username },
              { label: t('Score'), render: row => number(row.correct) },
            ]} />
        </Panel>
      </div>
    </>}
  </>;
}

export function DiscordQuiz() {
  const { t } = useAdminCopy();
  const [params, setParams] = useSearchParams();
  const guilds = useDiscordServers();
  const servers = guilds.data?.servers ?? [];
  const scope = validServer(params.get('guildId')) || servers[0]?.id || '';
  const run = validServer(params.get('runId'));
  const page = useRef<HTMLDivElement>(null);
  const back = new URLSearchParams(params);
  back.delete('runId');

  useEffect(() => { page.current?.closest('main')?.scrollTo(0, 0); }, [run]);

  const serverPicker = <ServerPicker servers={servers} value={scope} defaultLabel={scope ? undefined : 'Choose a server'} onChange={value => {
    const next = new URLSearchParams(params);
    next.set('guildId', value);
    next.delete('runId');
    next.delete('page');
    setParams(next, { replace: true });
  }} />;
  return <div ref={page} className="cc-page dvt-page dvt-quiz">
    {scope && run ? <QuizSession guildId={scope} runId={run} backTo={quizLocation(back)} /> : <>
      <ChatDvtBack to={scope ? serverLink('/servers', scope) : '/admin/chatdvt/servers'} label="Back to servers" />
      <PageHeading title={t('Discord Quiz history')} description={t('See Quiz sessions, participation, and published questions by server.')} />
      {guilds.loading && !scope && <Pending />}
      {guilds.error && <Failure message={guilds.error} retry={guilds.retry} />}
      {scope ? <QuizHistory guildId={scope} serverPicker={serverPicker} /> : guilds.data && <Empty>No Discord servers are available yet.</Empty>}
    </>}
  </div>;
}
