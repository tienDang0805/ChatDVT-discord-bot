import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { Bell, Save, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    getGuilds, getRikiNotificationChannels, getRikiNotificationSettings, saveRikiNotificationSettings, sendRikiNotificationTest,
    type RikiNotificationChannel, type RikiNotificationSettings,
} from '../../../../shared/api';

const labels = {
    vi: {
        title: 'Thông báo', summary: 'Lớp N5 chưa khai giảng tại Quận 1, TP.HCM. ChatDVT kiểm tra vào đầu mỗi giờ.',
        unconfigured: 'Chưa cấu hình', active: 'Đang bật', paused: 'Đã tắt',
        guild: 'Máy chủ Discord', guildPlaceholder: 'Chọn máy chủ', noGuilds: 'ChatDVT chưa có máy chủ để hiển thị.',
        channel: 'Kênh nhận thông báo', channelPlaceholder: 'Chọn kênh', loadChannels: 'Đang tải kênh…',
        noChannels: 'Không có kênh văn bản hoặc thông báo mà bot đủ quyền gửi embed.',
        unavailable: 'Không còn truy cập được ·', enabled: 'Bật thông báo',
        save: 'Lưu cấu hình', saving: 'Đang lưu…', saved: 'Đã lưu. Cấu hình áp dụng từ lượt kiểm tra tiếp theo.',
        test: 'Gửi tin thử', testing: 'Đang gửi…', testSent: 'Đã gửi tin thử. Mở trong Discord',
        testError: 'Không gửi được tin thử. Hãy kiểm tra kênh Discord trước khi thử lại.',
        retry: 'Thử lại', loading: 'Đang tải cấu hình…',
        loadError: 'Không tải được cấu hình thông báo.', channelError: 'Không tải được danh sách kênh.',
        saveError: 'Không lưu được cấu hình.', offline: 'Bot chưa kết nối Discord. Hãy thử lại sau.',
        invalid: 'Kênh không thuộc máy chủ đã chọn hoặc bot thiếu quyền xem kênh, gửi tin hoặc nhúng liên kết.',
    },
    en: {
        title: 'Notifications', summary: 'Upcoming N5 classes in District 1, Ho Chi Minh City. ChatDVT checks at the start of each hour.',
        unconfigured: 'Not configured', active: 'Enabled', paused: 'Disabled',
        guild: 'Discord server', guildPlaceholder: 'Select a server', noGuilds: 'ChatDVT has no servers to show.',
        channel: 'Notification channel', channelPlaceholder: 'Select a channel', loadChannels: 'Loading channels…',
        noChannels: 'No text or announcement channels allow the bot to send embeds.',
        unavailable: 'Unavailable ·', enabled: 'Enable notifications',
        save: 'Save settings', saving: 'Saving…', saved: 'Settings saved. They apply on the next check.',
        test: 'Send test message', testing: 'Sending…', testSent: 'Test message sent. Open in Discord',
        testError: 'Unable to confirm delivery. Check the Discord channel before trying again.',
        retry: 'Try again', loading: 'Loading settings…',
        loadError: 'Could not load notification settings.', channelError: 'Could not load channels.',
        saveError: 'Could not save settings.', offline: 'The bot is disconnected from Discord. Try again later.',
        invalid: 'The channel belongs to another server, or the bot lacks permission to view it, send messages or embed links.',
    },
};

const emptySettings = { enabled: true, guildId: '', channelId: '' };
const selectClass = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

function failureKey(error: unknown, fallback: 'channelError' | 'saveError' | 'testError') {
    const code = isAxiosError(error) ? error.response?.data?.error : undefined;
    if (code === 'BOT_OFFLINE') return 'offline';
    if (code === 'INVALID_DESTINATION') return 'invalid';
    return fallback;
}

export function Notifications() {
    const { i18n } = useTranslation('admin');
    const copy = i18n.resolvedLanguage === 'en' ? labels.en : labels.vi;
    const [saved, setSaved] = useState<RikiNotificationSettings | null>(null);
    const [draft, setDraft] = useState<RikiNotificationSettings>(emptySettings);
    const [guilds, setGuilds] = useState<{ id: string; name: string }[]>([]);
    const [channelData, setChannelData] = useState<{ guildId: string; channels: RikiNotificationChannel[] } | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [channelError, setChannelError] = useState<ReturnType<typeof failureKey> | null>(null);
    const [saveError, setSaveError] = useState<ReturnType<typeof failureKey> | null>(null);
    const [saving, setSaving] = useState(false);
    const [savedNotice, setSavedNotice] = useState(false);
    const [testing, setTesting] = useState(false);
    const [testMessageId, setTestMessageId] = useState('');
    const [testError, setTestError] = useState<ReturnType<typeof failureKey> | null>(null);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [channelAttempt, setChannelAttempt] = useState(0);
    const { guildId, channelId, enabled } = draft;

    useEffect(() => {
        let current = true;
        Promise.all([getRikiNotificationSettings(), getGuilds()])
            .then(([settings, servers]: [RikiNotificationSettings | null, typeof guilds]) => {
                if (!current) return;
                setSaved(settings);
                setDraft(settings ?? emptySettings);
                setGuilds([...servers].sort((a, b) => a.name.localeCompare(b.name)));
                setLoading(false);
            })
            .catch(() => {
                if (!current) return;
                setLoadError(true);
                setLoading(false);
            });
        return () => { current = false; };
    }, [loadAttempt]);

    const guildAvailable = guilds.some(guild => guild.id === guildId);
    useEffect(() => {
        if (!guildAvailable) return;
        let current = true;
        getRikiNotificationChannels(guildId)
            .then(channels => { if (current) setChannelData({ guildId, channels }); })
            .catch(error => { if (current) setChannelError(failureKey(error, 'channelError')); });
        return () => { current = false; };
    }, [guildId, guildAvailable, channelAttempt]);

    const channels = channelData?.guildId === guildId ? channelData.channels : null;
    const channelAvailable = channels?.some(channel => channel.id === channelId) ?? false;
    const channelLoading = guildAvailable && channels === null && !channelError;
    const sameDestination = saved?.guildId === guildId && saved.channelId === channelId;
    const canSave = channelId && (channelAvailable || (!enabled && sameDestination)) &&
        (!sameDestination || saved?.enabled !== enabled);

    function edit(next: RikiNotificationSettings) {
        setDraft(next);
        setSaveError(null);
        setSavedNotice(false);
        setTestMessageId('');
        setTestError(null);
    }

    async function save() {
        if (!canSave || saving) return;
        setSaving(true);
        setSaveError(null);
        setSavedNotice(false);
        try {
            setSaved(await saveRikiNotificationSettings(draft));
            setSavedNotice(true);
        } catch (error) {
            setSaveError(failureKey(error, 'saveError'));
        } finally {
            setSaving(false);
        }
    }

    async function sendTest() {
        if (!channelAvailable || testing || saving) return;
        setTesting(true);
        setTestMessageId('');
        setTestError(null);
        try {
            const result = await sendRikiNotificationTest(guildId, channelId);
            setTestMessageId(result.messageId);
        } catch (error) {
            setTestError(failureKey(error, 'testError'));
        } finally {
            setTesting(false);
        }
    }

    return (
        <div className="max-w-3xl space-y-5">
            <header className="flex items-center gap-3">
                <Bell size={24} className="text-primary" aria-hidden />
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{copy.title}</h1>
            </header>
            <section aria-labelledby="riki-settings-title" className="rounded-xl border border-slate-200 bg-white px-4 py-5 dark:border-slate-700 dark:bg-surface sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                    <h2 id="riki-settings-title" className="text-lg font-semibold text-slate-900 dark:text-white">Riki Class Monitor</h2>
                    {!loading && !loadError && (
                        <span className={saved?.enabled
                            ? 'rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                            : 'rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200'}>
                            {saved ? (saved.enabled ? copy.active : copy.paused) : copy.unconfigured}
                        </span>
                    )}
                    <p className="basis-full text-sm text-slate-600 dark:text-slate-300">{copy.summary}</p>
                </div>

                {loading ? <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{copy.loading}</p> : loadError ? (
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                        <p role="alert" className="text-red-700 dark:text-red-300">{copy.loadError}</p>
                        <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
                            setLoading(true);
                            setLoadError(false);
                            setLoadAttempt(value => value + 1);
                        }}>{copy.retry}</button>
                    </div>
                ) : (
                    <form onSubmit={event => { event.preventDefault(); void save(); }}>
                        <fieldset disabled={saving || testing} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <label className="min-w-0 space-y-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                                    <span>{copy.guild}</span>
                                    <select className={selectClass} value={guildId} onChange={event => {
                                        setChannelData(null);
                                        setChannelError(null);
                                        edit({ ...draft, guildId: event.target.value, channelId: '' });
                                    }}>
                                        <option value="">{copy.guildPlaceholder}</option>
                                        {guildId && !guildAvailable && <option value={guildId}>{copy.unavailable} {guildId}</option>}
                                        {guilds.map(guild => <option key={guild.id} value={guild.id}>{guild.name}</option>)}
                                    </select>
                                </label>
                                <label className="min-w-0 space-y-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                                    <span>{copy.channel}</span>
                                    <select className={selectClass} value={channelId} disabled={!channels?.length}
                                        onChange={event => edit({ ...draft, channelId: event.target.value })}>
                                        <option value="">{channelLoading ? copy.loadChannels : copy.channelPlaceholder}</option>
                                        {channelId && !channelAvailable && <option value={channelId}>
                                            {channelLoading ? copy.loadChannels : `${copy.unavailable} ${channelId}`}
                                        </option>}
                                        {channels?.map(channel => <option key={channel.id} value={channel.id}>
                                            {channel.category ? `${channel.category} / ` : ''}#{channel.name}
                                        </option>)}
                                    </select>
                                </label>
                            </div>
                            {!guilds.length && <p className="text-sm text-slate-600 dark:text-slate-300">{copy.noGuilds}</p>}
                            {channels?.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">{copy.noChannels}</p>}
                            {channelError && <div className="flex flex-wrap items-center gap-3 text-sm">
                                <p role="alert" className="text-red-700 dark:text-red-300">{copy[channelError]}</p>
                                <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
                                    setChannelError(null);
                                    setChannelAttempt(value => value + 1);
                                }}>{copy.retry}</button>
                            </div>}
                            <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                                <input type="checkbox" className="h-4 w-4 accent-primary" checked={enabled}
                                    onChange={event => edit({ ...draft, enabled: event.target.checked })} />
                                {copy.enabled}
                            </label>
                            <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
                                <button type="submit" disabled={!canSave || saving}
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-slate-950 hover:brightness-95 disabled:opacity-50">
                                    <Save size={16} aria-hidden /> {saving ? copy.saving : copy.save}
                                </button>
                                <button type="button" disabled={!channelAvailable || testing} onClick={() => void sendTest()}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800">
                                    <Send size={16} aria-hidden /> {testing ? copy.testing : copy.test}
                                </button>
                                {savedNotice && <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300">{copy.saved}</p>}
                                {saveError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{copy[saveError]}</p>}
                            </div>
                            {testMessageId && <p role="status" className="text-sm">
                                <a className="text-primary underline" target="_blank" rel="noreferrer"
                                    href={`https://discord.com/channels/${guildId}/${channelId}/${testMessageId}`}>{copy.testSent}</a>
                            </p>}
                            {testError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{copy[testError]}</p>}
                        </fieldset>
                    </form>
                )}
            </section>
        </div>
    );
}
