import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { ChevronRight, Moon, Sun } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { adminSessionExpired, api } from '../../shared/api';
import { useTheme } from '../../shared/contexts/ThemeContext';
import { AdminLayout, Brand } from '../layouts/AdminLayout';
import { adminApi, useAdminData } from '../shared/data';
import { Button, Failure, PageHeading, Pending } from '../shared/ui';
import { useAdminCopy } from '../shared/copy';
import { LanguageSwitcher } from '../../shared/components/LanguageSwitcher';
import { allowedModules, workspaces, type Permission } from './registry';

type Session = { permissions: Permission[] };
const path = `${adminApi}/session`;
const aliases = {
  '/admin/blog': '/admin/website/blog',
  '/admin/logs': '/admin/chatdvt/conversations',
  '/admin/notifications': '/admin/chatdvt/notifications',
  '/admin/settings': '/admin/chatdvt/configuration',
  '/admin/control': '/admin/chatdvt/servers',
  '/admin/users': '/admin/chatdvt/members',
  '/admin/identity': '/admin/chatdvt/members',
  '/admin/prompts': '/admin/chatdvt/prompts/discord',
  '/admin/web-chat-prompt': '/admin/chatdvt/prompts',
  '/admin/facebook-chat-prompt': '/admin/chatdvt/prompts/facebook',
};

function SignIn({ onSignIn }: { onSignIn: (value: Session) => void }) {
  const { t } = useAdminCopy();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { theme, toggleTheme } = useTheme();
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const response = await api.post<Session>(path, { username: fields.get('username'), password: fields.get('password') });
      onSignIn(response.data);
    } catch (error) {
      const status = (error as { response?: { status: number } }).response?.status;
      setError(status === 401 ? 'Invalid username or password.' :
        status === 429 ? 'Too many attempts. Try again in a few minutes.' : 'Sign-in is unavailable. Check your connection and try again.');
    } finally { setSaving(false); }
  }
  return <main className="cc-auth">
    <div className="cc-auth-top"><Brand /><LanguageSwitcher compact /><Button variant="quiet" onClick={toggleTheme} aria-label="Change appearance">{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</Button></div>
    <div className="cc-auth-card">
      <h1>{t('Sign in')}</h1><p>{t('Open your DVT Control Center.')}</p>
      <form className="cc-form" onSubmit={signIn}>
        <label>{t('Username')}<input className="cc-field" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={256} required /></label>
        <label>{t('Password')}<input className="cc-field" name="password" autoComplete="current-password" type="password" maxLength={1024} enterKeyHint="go" required /></label>
        {error && <p className="cc-auth-error" role="alert">{t(error)}</p>}
        <Button variant="primary" type="submit" disabled={saving}>{t(saving ? 'Signing in…' : 'Sign in')}</Button>
      </form>
      <a href="/" className="cc-text-link">{t('Back to devtiendang.blog')}</a>
    </div>
  </main>;
}

function MissingModule() {
  const { t } = useAdminCopy();
  return <div className="cc-page"><PageHeading title={t('Page unavailable')} description={t('This address doesn’t point to an active Admin module.')} />
    <Link to="/admin/" className="cc-button cc-button--secondary">{t('Back to overview')}</Link></div>;
}

function WorkspaceHome({ workspace, permissions }: { workspace: typeof workspaces[number]; permissions: Permission[] }) {
  const { t } = useAdminCopy();
  const descriptions = {
    overview: '',
    website: 'Measure traffic, manage your public CV, and publish to the blog.',
    chatdvt: '',
    system: 'Review administrative activity, change preferences, and check service health.',
  };
  const details: Record<string, string> = {
    career: 'Follow portfolio visits, CV downloads, and contacts.',
    analytics: 'See traffic sources and page activity.',
    cv: 'Review the current CV and its download history.',
    blog: 'Write, edit, and publish posts.',
    activity: 'Review recent administrative actions.',
    settings: 'Manage appearance, language, and installation.',
    infrastructure: 'Check the API, database, and Discord gateway.',
  };
  return <div className="cc-page">
    <PageHeading title={t(workspace.label)} description={t(descriptions[workspace.id])} />
    <nav aria-label={t(workspace.label)} className="cc-panel cc-workspace-list">
      {allowedModules(permissions).filter(module => module.workspace === workspace.id && module.navigation).map(module => {
        const Icon = module.icon;
        return <Link className="cc-module-row" key={module.id} to={module.route}>
          <i aria-hidden="true"><Icon size={21} /></i>
          <span><strong>{t(module.label)}</strong>{details[module.id] && <small>{t(details[module.id])}</small>}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>;
      })}
    </nav>
  </div>;
}

function AdminRoutes({ permissions }: { permissions: Permission[] }) {
  const { t } = useAdminCopy();
  const location = useLocation();
  const modules = allowedModules(permissions);
  const promptNames: Record<string, string> = { 'discord-root-prompt': 'Discord root prompt', 'discord-prompts': 'Discord', prompts: 'Web chat prompt', facebook: 'Facebook chat prompt' };
  const promptTabs = Object.entries(promptNames).flatMap(([id, label]) => {
    const item = modules.find(module => module.id === id);
    return item ? [{ ...item, label }] : [];
  });
  return <Suspense fallback={<Pending />}><Routes>
    {modules.map(module => {
      const Page = module.component;
      const prompt = Object.hasOwn(promptNames, module.id);
      return <Route key={module.id} path={module.route} element={<div className={module.retained ? 'cc-retained' : undefined}>
        {prompt && <nav className="cc-tabs" aria-label={t('Prompt studio channels')}>
          {promptTabs.map(({ id, label, route }) =>
            <Link key={id} aria-current={id === module.id ? 'page' : undefined} to={{ pathname: route, search: location.search }}>
              {t(label)}
            </Link>)}
        </nav>}
        <Page key={module.id} />
      </div>} />;
    })}
    {workspaces.filter(workspace => workspace.id === 'website' || workspace.id === 'system').map(workspace => <Route key={workspace.id} path={workspace.route}
      element={<WorkspaceHome workspace={workspace} permissions={permissions} />} />)}
    {Object.entries(aliases).map(([previous, next]) => <Route key={previous} path={previous} element={<Navigate to={next + location.search} replace />} />)}
    <Route path="*" element={<MissingModule />} />
  </Routes></Suspense>;
}

export function AdminApp() {
  const query = useAdminData<Session>(path);
  const [localSession, setLocalSession] = useState<Session | null>();
  const [signingOut, setSigningOut] = useState(false);
  const expires = () => setLocalSession(null);
  const session = localSession !== undefined ? localSession : query.data;

  useEffect(() => {
    window.addEventListener(adminSessionExpired, expires);
    return () => window.removeEventListener(adminSessionExpired, expires);
  }, []);

  if (session) return <AdminLayout permissions={session.permissions} onLogout={async () => {
    if (signingOut) return;
    setSigningOut(true);
    try { await api.delete(path); expires(); }
    catch { toast.error('Couldn’t sign out. Reconnect and try again.'); }
    finally { setSigningOut(false); }
  }}><AdminRoutes permissions={session.permissions} /></AdminLayout>;
  if (localSession === undefined && query.loading) return <main className="cc-auth"><Pending /></main>;
  if (localSession === undefined && query.error && query.error !== 'Sign in to continue.') {
    return <main className="cc-auth"><Failure message={query.error} retry={query.retry} /></main>;
  }
  return <SignIn onSignIn={setLocalSession} />;
}
