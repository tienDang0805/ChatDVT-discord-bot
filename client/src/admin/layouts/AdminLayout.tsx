import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftToLine, ArrowRightToLine, ArrowUpRight, ChevronLeft, ChevronRight, MoreHorizontal, LogOut, Moon, Search, Smartphone, Sun } from 'lucide-react';
import { useTheme } from '../../shared/contexts/ThemeContext';
import { allowedModules, workspaces, type Permission } from '../core/registry';
import { useAdminCopy } from '../shared/copy';
import { LanguageSwitcher } from '../../shared/components/LanguageSwitcher';
import { Button, Dialog, Empty } from '../shared/ui';

const asset = '/admin/icon-192.png';

export function Brand() {
  return <span className="cc-brand"><img src={asset} width={32} height={32} alt="" /><strong>DVT Control Center</strong></span>;
}

export function AdminLayout({ permissions, onLogout, children }: { permissions: Permission[]; onLogout: () => void; children: ReactNode }) {
  const { t } = useAdminCopy();
  const [collapsed, setCollapsed] = useState(false);
  const [dialog, setDialog] = useState<'search' | 'menu'>();
  const [filter, setFilter] = useState('');
  const { theme, toggleTheme } = useTheme();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  const currentPath = pathname.replace(/\/$/, '');
  const workspace = [...workspaces].reverse().find(item => currentPath.startsWith(item.route + '/') || item.route === currentPath) ?? workspaces[0];
  const modules = allowedModules(permissions);
  const current = modules.find(module => module.route.replace(/\/$/, '') === currentPath);
  const ThemeIcon = theme === 'light' ? Moon : Sun;

  function openSearch() {
    setFilter('');
    setDialog('search');
  }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  useEffect(() => {
    if (!hash) main.current?.scrollTo(0, 0);
  }, [pathname, hash]);

  function moduleLinks() {
    return workspaces.map(item => {
      const links = modules.filter(module => module.workspace === item.id && module.navigation);
      if (!links.length) return null;
      return <div className="cc-nav-group" key={item.id}>
        {item.id !== 'overview' && <Link className="cc-nav-label" to={item.route}
          aria-current={currentPath === item.route ? 'page' : undefined} aria-label={t(item.label)} title={t(item.label)} onClick={() => setDialog(undefined)}>
          <item.icon className="cc-nav-compact-icon" size={18} aria-hidden="true" /><span>{t(item.label)}</span><ChevronRight className="cc-nav-chevron" size={13} aria-hidden="true" />
        </Link>}
        {links.map(module => <NavLink className="cc-nav-link" key={module.id} to={module.route}
          end={module.id === 'overview'} title={t(module.label)} onClick={() => setDialog(undefined)}>
          <module.icon size={18} aria-hidden="true" /><span>{t(module.label)}</span>
        </NavLink>)}
      </div>;
    });
  }

  const matched = modules.filter(module => `${t(module.label)} ${module.workspace} ${module.route}`
    .toLowerCase().includes(filter.trim().toLowerCase()));

  return <div className={`cc-shell ${collapsed ? 'cc-collapsed' : ''}`}>
    <a className="cc-skip" href="#cc-main">{t('Skip to content')}</a>
    <aside className="cc-sidebar">
      <Link className="cc-brand-link" to="/admin/" aria-label="DVT Control Center"><Brand /></Link>
      <nav aria-label={t('Admin modules')} className="cc-sidebar-nav">{moduleLinks()}</nav>
      <div className="cc-sidebar-footer">
        <a className="cc-nav-link" href="/" target="_blank" rel="noreferrer" title={t('Open website')}><ArrowUpRight size={18} /><span>{t('Open website')}</span></a>
        <Button className="cc-nav-link" variant="quiet" onClick={onLogout} title={t('Sign out')}><LogOut size={18} /><span>{t('Sign out')}</span></Button>
      </div>
    </aside>

    <header className="cc-topbar">
      <div className="cc-topbar-start">
        <Button className="cc-collapse-control" variant="quiet" aria-label={t(collapsed ? 'Expand sidebar' : 'Collapse sidebar')}
          aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>
          {collapsed ? <ArrowRightToLine size={18} /> : <ArrowLeftToLine size={18} />}
        </Button>
        <nav className="cc-crumbs" aria-label={t('Breadcrumb')}>
          {workspace.id === 'overview' ?
            <a className="cc-site-link" href="/" target="_blank" rel="noreferrer">devtiendang.blog <ArrowUpRight size={14} aria-hidden="true" /></a> :
            <Link to="/admin/">Control Center</Link>}
          {workspace.id !== 'overview' && <><ChevronRight size={14} /><Link to={workspace.route}>{t(workspace.label)}</Link></>}
          {current && current.workspace !== 'overview' && current.route !== workspace.route && <><ChevronRight size={14} /><span aria-current="page">{t(current.label)}</span></>}
        </nav>
        {current && current.route !== workspace.route && workspace.id !== 'overview'
          ? <Link className="cc-mobile-brand cc-mobile-back" to={workspace.route} aria-label={`${t('Back to workspace')} ${t(workspace.label)}`}>
              <ChevronLeft size={20} aria-hidden="true" /><span>{t(workspace.label)}</span>
            </Link>
          : <Link to="/admin/" className="cc-mobile-brand"><Brand /></Link>}
      </div>
      <div className="cc-topbar-end">
        <Button className="cc-search" onClick={openSearch} aria-label={t('Search modules')}><Search size={17} aria-hidden="true" /><span>{t('Search modules')}</span><kbd>⌘ K</kbd></Button>
        <LanguageSwitcher compact />
        <Button className="cc-theme-toggle" variant="quiet" aria-label={t(theme === 'light' ? 'Use dark theme' : 'Use light theme')} onClick={toggleTheme}><ThemeIcon size={18} /></Button>
      </div>
    </header>

    <main ref={main} tabIndex={-1} id="cc-main" className="cc-main">{children}</main>

    <nav className="cc-mobile-nav" aria-label={t('Workspaces')}>
      {workspaces.map(item => <Link key={item.id} className={workspace.id === item.id ? 'cc-selected' : undefined}
        aria-current={workspace.id === item.id ? 'location' : undefined} to={item.route}><i><item.icon size={20} aria-hidden="true" /></i><span>{t(item.label)}</span></Link>)}
      <button type="button" aria-expanded={dialog === 'menu'} onClick={() => setDialog('menu')}><i><MoreHorizontal size={20} aria-hidden="true" /></i><span>{t('More')}</span></button>
    </nav>

    {dialog === 'search' && <Dialog title={t('Find a module')} onClose={() => setDialog(undefined)}>
      <form onSubmit={event => {
        event.preventDefault();
        if (matched.length) { navigate(matched[0].route); setDialog(undefined); }
      }}>
        <input autoFocus className="cc-field cc-search-input" type="search" value={filter} enterKeyHint="go"
          aria-label={t('Search by module or workspace')} placeholder={t('Search by module or workspace')} onChange={event => setFilter(event.target.value)} />
      </form>
      {matched.length ? <nav aria-label="Search results" className="cc-dialog-links">
        {workspaces.map(item => {
          const matches = matched.filter(module => module.workspace === item.id);
          if (!matches.length) return null;
          return <div className="cc-search-group" key={item.id}>
            {item.id !== 'overview' && <p>{t(item.label)}</p>}
            {matches.map(module => <Link className="cc-nav-link" key={module.id} to={module.route} onClick={() => setDialog(undefined)}>
              <module.icon size={17} aria-hidden="true" /><span>{t(module.label)}</span>
            </Link>)}
          </div>;
        })}
      </nav> : <Empty>No modules match your search.</Empty>}
    </Dialog>}
    {dialog === 'menu' && <Dialog title={t('Admin modules')} sheet onClose={() => setDialog(undefined)}>
      <nav aria-label={t('All admin modules')} className="cc-dialog-links">{moduleLinks()}</nav>
      <div className="cc-action-row cc-mobile-actions">
        <Link className="cc-button cc-button--secondary" to="/admin/system/settings#install" onClick={() => setDialog(undefined)}>
          <Smartphone size={18} aria-hidden="true" /> {t('Install on iPhone')}
        </Link>
        <Button onClick={toggleTheme}><ThemeIcon size={18} /> {t('Appearance')}</Button>
        <Button onClick={onLogout}><LogOut size={17} /> {t('Sign out')}</Button>
      </div>
    </Dialog>}
  </div>;
}
