import axios from 'axios';
import type { BlogPost, BlogPostInput, BlogPostSummary } from '../types/blog';

const api = axios.create({
  baseURL: '/api', 
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to add token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor to handle 401/403
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      const isAdminRoute = window.location.pathname.startsWith('/admin');
      if (isAdminRoute) {
        localStorage.removeItem('token');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);
export { api }; // Export api instance for Login page
export const getDashboardStats = async () => (await api.get('/dashboard/stats')).data;
export const getLogs = async (guildId: string = 'global', page: number = 1, search: string = '') => (await api.get(`/logs/${guildId}?page=${page}&search=${encodeURIComponent(search)}`)).data;
export const getBotConfig = async (guildId: string) => (await api.get(`/config/${guildId}`)).data;
export const updateBotConfig = async (guildId: string, data: any) => (await api.post(`/config/${guildId}`, data)).data;

// New Endpoints
export const getPrompts = async (guildId: string = 'global') => (await api.get(`/prompts?guildId=${guildId}`)).data;
export const updatePrompts = async (data: any, guildId: string = 'global') => (await api.post('/prompts', { ...data, guildId })).data;
export const updateListCdrState = async (state: boolean) => {
    // ...
    // Using a simple endpoint for now if available
    // throw new Error("Not implemented yet.");
};

export const getFeatures = async () => {
    const res = await api.get('/features');
    return res.data;
};

export const updateFeatures = async (data: any) => {
    const res = await api.post('/features', data);
    return res.data;
};

// --- PET MANAGEMENT ---
export const getPets = async () => {
    const res = await api.get('/pets');
    return res.data;
};

export const deletePet = async (petId: number) => {
    const res = await api.delete(`/pets/${petId}`);
    return res.data;
};

export const addCoin = async (userId: string, amount: number) => {
    const res = await api.post(`/users/${userId}/add-coin`, { amount });
    return res.data;
};

export const getInventory = async (userId: string) => {
    const res = await api.get(`/inventory/${userId}`);
    return res.data;
};

export const getUsers = async () => {
    const res = await api.get('/users/list');
    return res.data;
};

export const deleteUser = async (userId: string) => {
    const res = await api.delete(`/users/${userId}`);
    return res.data;
};

// --- ADMIN MANAGEMENT ---
export const resetEggCooldown = async (userId: string) => {
    const res = await api.delete(`/admin/cooldown/${userId}`);
    return res.data;
};

export const resetGameData = async (userId: string) => {
    const res = await api.post(`/admin/reset-game/${userId}`);
    return res.data;
};

export const getGuilds = async () => (await api.get('/guilds')).data;
export type RikiNotificationSettings = { enabled: boolean; guildId: string; channelId: string };
export type RikiNotificationChannel = { id: string; name: string; category: string | null };
const rikiNotificationsPath = '/admin/notifications/riki';
export const getRikiNotificationSettings = async () =>
    (await api.get<RikiNotificationSettings | null>(rikiNotificationsPath)).data;
export const getRikiNotificationChannels = async (guildId: string) =>
    (await api.get<RikiNotificationChannel[]>(`${rikiNotificationsPath}/guilds/${guildId}/channels`)).data;
export const saveRikiNotificationSettings = async (settings: RikiNotificationSettings) =>
    (await api.put<RikiNotificationSettings>(rikiNotificationsPath, settings)).data;
export const sendRikiNotificationTest = async (guildId: string, channelId: string) =>
    (await api.post<{ messageId: string }>(`${rikiNotificationsPath}/test`, { guildId, channelId })).data;
export const getTopUsers = async () => (await api.get('/stats/users')).data;
export const getActivityHistory = async () => (await api.get('/stats/activity-history')).data;
export const getUsageDistribution = async () => (await api.get('/stats/usage-distribution')).data;
export const getGuildChannels = async (guildId: string) => (await api.get(`/guilds/${guildId}/channels`)).data;
export const sendAnnouncement = async (guildId: string, data: any) => (await api.post(`/guilds/${guildId}/announce`, data)).data;
export const leaveGuild = async (guildId: string) => (await api.delete(`/guilds/${guildId}`)).data;
export const getSystemLogs = async () => (await api.get('/system-logs')).data;
export const resetChatHistory = async (guildId: string) => (await api.delete(`/prompts/history/${guildId}`)).data;
export const getGeminiApiKey = async (guildId: string = 'global') => (await api.get(`/gemini-api-key?guildId=${guildId}`)).data;
export const updateGeminiApiKey = async (data: { apiKey: string }, guildId: string = 'global') => (await api.post('/gemini-api-key', { ...data, guildId })).data;

// --- PUBLIC WEB CHAT ---
export interface WebChatHistoryItem {
    role: 'user' | 'assistant';
    content: string;
}

export const sendWebChatMessage = async (data: {
    message: string;
    history: WebChatHistoryItem[];
    locale: 'vi' | 'en';
    geminiApiKey?: string;
}): Promise<{ response: string }> => (await api.post('/web-chat', data)).data;

// --- BLOG ---
export const getPublishedBlogPosts = async (): Promise<BlogPostSummary[]> =>
    (await api.get('/blog/posts')).data;
export const getPublishedBlogPost = async (slug: string): Promise<BlogPost> =>
    (await api.get(`/blog/posts/${encodeURIComponent(slug)}`)).data;
export const getAdminBlogPosts = async (): Promise<BlogPost[]> =>
    (await api.get('/admin/blog-posts')).data;
export const createBlogPost = async (data: BlogPostInput): Promise<BlogPost> =>
    (await api.post('/admin/blog-posts', data)).data;
export const updateBlogPost = async (id: number, data: BlogPostInput): Promise<BlogPost> =>
    (await api.put(`/admin/blog-posts/${id}`, data)).data;
export const deleteBlogPost = async (id: number): Promise<void> => {
    await api.delete(`/admin/blog-posts/${id}`);
};

// Control Panel Endpoints
export const sendControlMessage = async (guildId: string, channelId: string, content: string, embed?: any, files?: File[]) => {
    const formData = new FormData();
    formData.append('guildId', guildId);
    formData.append('channelId', channelId);
    if (content) formData.append('content', content);
    if (embed) formData.append('embed', JSON.stringify(embed));
    
    if (files && files.length > 0) {
        files.forEach(file => {
            formData.append('files', file);
        });
    }

    return (await api.post('/control-panel/send-message', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    })).data;
};

export default api;
