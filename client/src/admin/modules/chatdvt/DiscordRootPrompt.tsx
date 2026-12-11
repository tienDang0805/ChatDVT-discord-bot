import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../shared/api';
import { useAdminCopy } from '../../shared/copy';
import { useAdminData } from '../../shared/data';
import { Button, Failure, PageHeading, Panel, Pending } from '../../shared/ui';
import { chatDvtApi } from './discord';

const endpoint = `${chatDvtApi}/prompts/discord-root`;
type RootPrompt = { style: string; botIntro: string; creatorIntro: string };

function RootPromptForm({ initial }: { initial: RootPrompt }) {
  const { locale } = useAdminCopy();
  const vi = locale === 'vi';
  const l = (vn: string, en: string) => vi ? vn : en;
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const dirty = draft.style !== saved.style || draft.botIntro !== saved.botIntro || draft.creatorIntro !== saved.creatorIntro;

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(false);
    try {
      const response = await api.put<RootPrompt>(endpoint, draft);
      setDraft(response.data);
      setSaved(response.data);
      toast.success(l('Đã lưu prompt gốc Discord.', 'Discord root prompt saved.'));
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  const field = (key: keyof RootPrompt, title: string, description: string, max: number, rows: number) => <label>
    {title}
    <span className="dvt-small">{description}</span>
    <textarea className="cc-field" value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })}
      rows={rows} maxLength={max} required disabled={saving} />
  </label>;

  return <Panel title={l('Cách nói và câu giới thiệu', 'Voice and introductions')}>
    <form onSubmit={save} className="cc-form">
      {field('style', l('Giọng mặc định', 'Default tone'), l(
        'Áp dụng khi server chưa có chỉ dẫn riêng cho cách nói hoặc vai trò.',
        'Applies when a server does not specify its own tone or role.',
      ), 6000, 6)}
      {field('botIntro', l('Giới thiệu ChatDVT', 'About ChatDVT'), l(
        'Câu trả lời khi có người hỏi ChatDVT là ai hoặc làm gì.',
        'Used when someone asks who ChatDVT is or what it does.',
      ), 500, 3)}
      {field('creatorIntro', l('Giới thiệu người tạo', 'About the creator'), l(
        'Câu trả lời khi có người hỏi về người tạo ChatDVT.',
        'Used when someone asks about the creator of ChatDVT.',
      ), 650, 4)}
      {error && <p role="alert">{l('Không lưu được prompt. Thử lại nhé.', 'Could not save the prompt. Try again.')}</p>}
      <div><Button type="submit" variant="primary" disabled={saving || !dirty || Object.values(draft).some(value => !value.trim())}>
        {saving ? l('Đang lưu…', 'Saving…') : l('Lưu prompt gốc', 'Save root prompt')}
      </Button></div>
    </form>
  </Panel>;
}

export function DiscordRootPrompt() {
  const { locale } = useAdminCopy();
  const vi = locale === 'vi';
  const query = useAdminData<RootPrompt>(endpoint);
  return <div className="cc-page dvt-page">
    <PageHeading title={vi ? 'Prompt gốc Discord' : 'Discord root prompt'} description={vi
      ? 'Chỉ owner xem và chỉnh trang này. /setting vẫn quản lý persona riêng của từng server.'
      : 'Only the owner can view and edit this page. /setting still manages each server’s own persona.'} />
    {query.loading && <Pending />}
    {query.error && <Failure message={vi ? 'Không đọc được prompt gốc Discord.' : 'Could not load the Discord root prompt.'} retry={query.retry} />}
    {query.data && <RootPromptForm initial={query.data} />}
  </div>;
}
