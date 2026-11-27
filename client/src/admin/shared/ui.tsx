import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useAdminCopy } from './copy';
import { displayNumber, displayTime, type Activity } from './data';

export function Button({ className = '', variant = 'secondary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet' }) {
  return <button type="button" {...props} className={`cc-button cc-button--${variant} ${className}`} />;
}

export function PageHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="cc-page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</header>;
}

export function Panel({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return <section className="cc-panel">
    <header className="cc-panel-head"><h2>{title}</h2>{actions}</header>
    {children}
  </section>;
}

export function Pending() {
  const { t } = useAdminCopy();
  return <p role="status" className="cc-state"><Loader2 size={17} className="cc-spinner" /> {t('Loading…')}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  const { t } = useAdminCopy();
  return <p className="cc-state">{typeof children === 'string' ? t(children) : children}</p>;
}

export function Failure({ message, retry }: { message: string; retry?: () => void }) {
  const { t } = useAdminCopy();
  return <div role="alert" className="cc-state"><AlertCircle size={17} /><span>{t(message)}</span>
    {retry && <Button onClick={retry}>{t('Retry')}</Button>}
  </div>;
}

export function Dialog({ title, onClose, sheet = false, children }: {
  title: string; onClose: () => void; sheet?: boolean; children: ReactNode;
}) {
  const { t } = useAdminCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={sheet ? 'cc-dialog cc-dialog--sheet' : 'cc-dialog'} aria-labelledby={label}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="cc-dialog-content">
      <header><h2 id={label}>{title}</h2><Button variant="quiet" aria-label={t('Close')} onClick={onClose}><X size={19} /></Button></header>
      {children}
    </div>
  </dialog>;
}

export function DataTable<T>({ rows, columns, rowKey, label, empty }: {
  rows: T[];
  columns: { label: string; render: (row: T) => ReactNode }[];
  rowKey: (row: T) => string | number;
  label: string;
  empty: string;
}) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return <table className="cc-table" aria-label={label}>
    <thead><tr>{columns.map(column => <th scope="col" key={column.label}>{column.label}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={rowKey(row)}>{columns.map(column =>
      <td key={column.label}><span className="cc-cell-label" aria-hidden="true">{column.label}</span>{column.render(row)}</td>
    )}</tr>)}</tbody>
  </table>;
}

export function StatStrip({ items }: { items: { label: string; value?: number | string; detail?: string }[] }) {
  return <dl className="cc-stat-strip">{items.map(item => <div key={item.label}>
    <dt>{item.label}</dt><dd>{typeof item.value === 'number' ? displayNumber.format(item.value) : item.value ?? '—'}</dd>
    {item.detail && <span>{item.detail}</span>}
  </div>)}</dl>;
}

export function Timeline({ entries }: { entries: Activity[] }) {
  const { t, locale } = useAdminCopy();
  if (!entries.length) return <Empty>Administrative actions will appear here after they’re recorded.</Empty>;
  return <ol className="cc-timeline">{entries.map(entry => <li key={entry.id}>
    <span>{t(entry.action)}</span><time dateTime={entry.createdAt}>{displayTime(entry.createdAt, locale)}</time>
  </li>)}</ol>;
}
