import { lazy, type ComponentType } from 'react';
import {
  Activity, BarChart3, Bell, Bot, Briefcase, HelpCircle, FileDown, Globe2, LayoutGrid, LineChart, MessageSquare,
  Newspaper, Server, Settings, Sliders, Terminal, Users, type LucideIcon,
} from 'lucide-react';

type WorkspaceId = 'overview' | 'website' | 'chatdvt' | 'system';
export type Permission = 'owner';
export const workspaces: { id: WorkspaceId; label: string; route: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', route: '/admin/', icon: LayoutGrid },
  { id: 'website', label: 'Website', route: '/admin/website', icon: Globe2 },
  { id: 'chatdvt', label: 'ChatDVT', route: '/admin/chatdvt', icon: MessageSquare },
  { id: 'system', label: 'System', route: '/admin/system', icon: Server },
];

const Overview = lazy(() => import('../modules/overview/Overview').then(page => ({ default: page.Overview })));
const Analytics = lazy(() => import('../modules/website/WebsiteReports').then(page => ({ default: page.Analytics })));
const Career = lazy(() => import('../modules/website/Career').then(page => ({ default: page.Career })));
const CvManager = lazy(() => import('../modules/website/WebsiteReports').then(page => ({ default: page.CvManager })));
const BlogManager = lazy(() => import('../../features/admin/blog/pages/BlogManager'));
const Notifications = lazy(() => import('../../features/admin/notifications/pages/Notifications').then(page => ({ default: page.Notifications })));
const ChatDvtHome = lazy(() => import('../modules/chatdvt/ChatDvtHome').then(page => ({ default: page.ChatDvtHome })));
const DiscordServers = lazy(() => import('../modules/chatdvt/DiscordDirectory').then(page => ({ default: page.DiscordServers })));
const DiscordMembers = lazy(() => import('../modules/chatdvt/DiscordDirectory').then(page => ({ default: page.DiscordMembers })));
const DiscordAiUsage = lazy(() => import('../modules/chatdvt/DiscordAiUsage').then(page => ({ default: page.DiscordAiUsage })));
const DiscordQuiz = lazy(() => import('../modules/chatdvt/DiscordQuiz').then(page => ({ default: page.DiscordQuiz })));
const DiscordRootPrompt = lazy(() => import('../modules/chatdvt/DiscordRootPrompt').then(page => ({ default: page.DiscordRootPrompt })));
const DiscordPrompts = lazy(() => import('../modules/chatdvt/DiscordPrompts').then(page => ({ default: page.DiscordPrompts })));
const Conversations = lazy(() => import('../modules/chatdvt/ChatDvt').then(page => ({ default: page.Conversations })));
const BotConfiguration = lazy(() => import('../modules/chatdvt/ChatDvt').then(page => ({ default: page.BotConfiguration })));
const WebPrompt = lazy(() => import('../../features/admin/web-chat-prompt/pages/WebChatPrompt'));
const FacebookPrompt = lazy(() => import('../../features/admin/facebook-chat-prompt/pages/FacebookChatPrompt'));
const ActivityLogs = lazy(() => import('../modules/system/System').then(page => ({ default: page.ActivityLogs })));
const SystemSettings = lazy(() => import('../modules/system/System').then(page => ({ default: page.SystemSettings })));
const Infrastructure = lazy(() => import('../modules/system/System').then(page => ({ default: page.Infrastructure })));

type AdminModule = {
  id: string;
  label: string;
  route: string;
  workspace: WorkspaceId;
  icon: LucideIcon;
  component: ComponentType;
  navigation: boolean;
  enabled: boolean;
  permissions: Permission[];
  retained?: boolean;
};

const defaults = { enabled: true, navigation: true, permissions: ['owner'] as Permission[] };
export const registry: AdminModule[] = [
  { ...defaults, id: 'overview', label: 'Overview', route: '/admin/', workspace: 'overview', icon: LayoutGrid, component: Overview },
  { ...defaults, id: 'career', label: 'Career analytics', route: '/admin/website/career', workspace: 'website', icon: Briefcase, component: Career },
  { ...defaults, id: 'analytics', label: 'Analytics', route: '/admin/website/analytics', workspace: 'website', icon: LineChart, component: Analytics },
  { ...defaults, id: 'cv', label: 'CV manager', route: '/admin/website/cv', workspace: 'website', icon: FileDown, component: CvManager },
  { ...defaults, id: 'blog', label: 'Blog management', route: '/admin/website/blog', workspace: 'website', icon: Newspaper, component: BlogManager, retained: true },
  { ...defaults, id: 'chatdvt-home', label: 'ChatDVT', route: '/admin/chatdvt', workspace: 'chatdvt', icon: MessageSquare, component: ChatDvtHome, navigation: false },
  { ...defaults, id: 'discord-servers', label: 'Discord servers', route: '/admin/chatdvt/servers', workspace: 'chatdvt', icon: Server, component: DiscordServers },
  { ...defaults, id: 'discord-members', label: 'Member personas', route: '/admin/chatdvt/members', workspace: 'chatdvt', icon: Users, component: DiscordMembers },
  { ...defaults, id: 'discord-ai-usage', label: 'AI tokens and errors', route: '/admin/chatdvt/ai-usage', workspace: 'chatdvt', icon: BarChart3, component: DiscordAiUsage },
  { ...defaults, id: 'discord-quiz', label: 'Discord Quiz history', route: '/admin/chatdvt/quiz', workspace: 'chatdvt', icon: HelpCircle, component: DiscordQuiz },
  { ...defaults, id: 'conversations', label: 'Conversations', route: '/admin/chatdvt/conversations', workspace: 'chatdvt', icon: MessageSquare, component: Conversations },
  { ...defaults, id: 'prompts', label: 'Prompt studio', route: '/admin/chatdvt/prompts', workspace: 'chatdvt', icon: Terminal, component: WebPrompt, retained: true },
  { ...defaults, id: 'facebook', label: 'Facebook chat prompt', route: '/admin/chatdvt/prompts/facebook', workspace: 'chatdvt', icon: Terminal, component: FacebookPrompt, navigation: false, retained: true },
  { ...defaults, id: 'discord-root-prompt', label: 'Discord root prompt', route: '/admin/chatdvt/prompts/discord-root', workspace: 'chatdvt', icon: Terminal, component: DiscordRootPrompt, navigation: false },
  { ...defaults, id: 'discord-prompts', label: 'Discord system prompts', route: '/admin/chatdvt/prompts/discord', workspace: 'chatdvt', icon: Terminal, component: DiscordPrompts, navigation: false },
  { ...defaults, id: 'configuration', label: 'Bot configuration', route: '/admin/chatdvt/configuration', workspace: 'chatdvt', icon: Bot, component: BotConfiguration },
  { ...defaults, id: 'notifications', label: 'Notifications', route: '/admin/chatdvt/notifications', workspace: 'chatdvt', icon: Bell, component: Notifications, retained: true },
  { ...defaults, id: 'activity', label: 'Activity logs', route: '/admin/system/activity', workspace: 'system', icon: Activity, component: ActivityLogs },
  { ...defaults, id: 'settings', label: 'Settings', route: '/admin/system/settings', workspace: 'system', icon: Settings, component: SystemSettings },
  { ...defaults, id: 'infrastructure', label: 'Infrastructure', route: '/admin/system/infrastructure', workspace: 'system', icon: Sliders, component: Infrastructure },
];

export function allowedModules(permissions: Permission[]) {
  return registry.filter(module => module.enabled && module.permissions.every(permission => permissions.includes(permission)));
}
