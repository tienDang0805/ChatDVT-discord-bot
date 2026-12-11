import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../shared/api';
import { useAdminCopy } from '../../shared/copy';
import { useAdminData } from '../../shared/data';
import { Button, Failure, PageHeading, Panel, Pending } from '../../shared/ui';
import { chatDvtApi } from './discord';

const endpoint = `${chatDvtApi}/prompts/discord-root`;
type RootPrompt = { creatorIntro: string };

function RootPromptForm({ initial }: { initial: RootPrompt }) {
  const { locale } = useAdminCopy();
  const vi = locale === 'vi';
  const l = (vn: string, en: string) => vi ? vn : en;
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const dirty = draft.creatorIntro !== saved.creatorIntro;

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

  return <Panel title={l('Giới thiệu người tạo', 'About the creator')}>
    <form onSubmit={save} className="cc-form">
      <label>
        {l('Câu trả lời khi có người hỏi về người tạo ChatDVT.', 'Reply when someone asks about the creator of ChatDVT.')}
        <textarea className="cc-field" value={draft.creatorIntro} onChange={event => setDraft({ creatorIntro: event.target.value })}
          rows={4} maxLength={650} required disabled={saving} />
      </label>
      {error && <p role="alert">{l('Không lưu được prompt. Thử lại nhé.', 'Could not save the prompt. Try again.')}</p>}
      <div><Button type="submit" variant="primary" disabled={saving || !dirty || !draft.creatorIntro.trim()}>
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
