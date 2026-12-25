import { localApi } from './localStore';
import type {
  CommentItem,
  CurrentUser,
  FeedMode,
  GameCategory,
  NotificationItem,
  OAuthProviderStatus,
  PostItem,
  PublicUser,
  UserSettings,
} from './types';

let memoryToken: string | null = null;
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function isStandaloneEmbeddedApp(): boolean {
  if (API_BASE_URL) return false;
  if (typeof window === 'undefined') return false;
  return (
    window.location.hostname === 'appassets.androidplatform.net' ||
    window.location.protocol === 'file:'
  );
}

export function setSessionToken(token: string | null) {
  memoryToken = token;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'rim-azumi',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }
  const url = path.startsWith('http://') || path.startsWith('https://') ? path : `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = {};
    }
  }
  if (!res.ok) {
    const err = new Error((json.error as string) || `Request failed (${res.status})`) as Error & {
      status?: number;
      payload?: Record<string, unknown>;
    };
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json as T;
}

export const api = {
  getProviders: () =>
    isStandaloneEmbeddedApp() ? localApi.getProviders() : apiFetch<OAuthProviderStatus>('/api/auth/providers'),
  getOAuthUrl: (provider: 'google' | 'facebook' | 'x') =>
    isStandaloneEmbeddedApp() ? localApi.getOAuthUrl() : apiFetch<{ url: string }>(`/api/auth/oauth/${provider}/url`),
  me: () => (isStandaloneEmbeddedApp() ? localApi.me() : apiFetch<{ user: CurrentUser | null }>('/api/auth/me')),
  register: async (body: { email: string; password: string; displayName: string; username?: string }) => {
    if (isStandaloneEmbeddedApp()) {
      const res = await localApi.register(body);
      setSessionToken(res.token);
      return res;
    }
    const res = await apiFetch<{ user: CurrentUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    setSessionToken(res.token);
    return res;
  },
  login: async (body: { email: string; password: string }) => {
    if (isStandaloneEmbeddedApp()) {
      const res = await localApi.login(body);
      setSessionToken(res.token);
      return res;
    }
    const res = await apiFetch<{ user: CurrentUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    setSessionToken(res.token);
    return res;
  },
  logout: async () => {
    if (isStandaloneEmbeddedApp()) {
      await localApi.logout();
      setSessionToken(null);
      return;
    }
    try {
      await apiFetch<{ ok: true }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setSessionToken(null);
    }
  },
  updateMe: (body: {
    displayName?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string;
    settings?: Partial<UserSettings>;
  }) =>
    isStandaloneEmbeddedApp()
      ? localApi.updateMe(body)
      : apiFetch<{ user: CurrentUser }>('/api/users/me', {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    isStandaloneEmbeddedApp()
      ? localApi.changePassword(body)
      : apiFetch<{ ok: true }>('/api/users/me/password', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
  deleteAccount: async () => {
    if (isStandaloneEmbeddedApp()) {
      const res = await localApi.deleteAccount();
      setSessionToken(null);
      return res;
    }
    const res = await apiFetch<{ ok: true }>('/api/users/me', { method: 'DELETE' });
    setSessionToken(null);
    return res;
  },
  getSuggestedUsers: () =>
    isStandaloneEmbeddedApp()
      ? localApi.getSuggestedUsers()
      : apiFetch<{ users: PublicUser[] }>('/api/users/suggested'),
  getUserProfile: (id: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.getUserProfile(id)
      : apiFetch<{ profile: PublicUser; posts: PostItem[]; savedPosts: PostItem[]; likedPosts: PostItem[] }>(
          `/api/users/${encodeURIComponent(id)}`
        ),
  toggleFollow: (userId: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.toggleFollow(userId)
      : apiFetch<{ following: boolean; followersCount: number }>(`/api/users/${encodeURIComponent(userId)}/follow`, {
          method: 'POST',
        }),
  getGames: () => (isStandaloneEmbeddedApp() ? localApi.getGames() : apiFetch<{ games: GameCategory[] }>('/api/games')),
  createGame: (body: {
    name: string;
    nameAr?: string;
    genre?: string;
    genreAr?: string;
    description?: string;
    descriptionAr?: string;
    coverUrl?: string;
    accentFrom?: string;
    accentTo?: string;
  }) =>
    isStandaloneEmbeddedApp()
      ? localApi.createGame(body)
      : apiFetch<{ game: GameCategory }>('/api/games', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
  uploadImage: (dataUrl: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.uploadImage(dataUrl)
      : apiFetch<{ url: string }>('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        }),
  getPosts: (params: { gameId?: string; q?: string; sort?: 'latest' | 'trending'; authorId?: string; feed?: FeedMode }) => {
    if (isStandaloneEmbeddedApp()) return localApi.getPosts(params);
    const qs = new URLSearchParams();
    if (params.gameId && params.gameId !== 'all') qs.set('gameId', params.gameId);
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.sort) qs.set('sort', params.sort);
    if (params.authorId) qs.set('authorId', params.authorId);
    if (params.feed) qs.set('feed', params.feed);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ posts: PostItem[] }>(`/api/posts${suffix}`);
  },
  getPostDetail: (id: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.getPostDetail(id)
      : apiFetch<{ post: PostItem; comments: CommentItem[] }>(`/api/posts/${encodeURIComponent(id)}`),
  createPost: (body: {
    gameId: string;
    title: string;
    description: string;
    imageUrl: string;
    aspectRatio: number;
    hashtags: string[];
  }) =>
    isStandaloneEmbeddedApp()
      ? localApi.createPost(body)
      : apiFetch<{ post: PostItem }>('/api/posts', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
  updatePost: (
    id: string,
    body: { gameId?: string; title?: string; description?: string; hashtags?: string[] }
  ) =>
    isStandaloneEmbeddedApp()
      ? localApi.updatePost(id, body)
      : apiFetch<{ post: PostItem }>(`/api/posts/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
  deletePost: (id: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.deletePost(id)
      : apiFetch<{ ok: true }>(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleLike: (postId: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.toggleLike(postId)
      : apiFetch<{ liked: boolean; likesCount: number }>(`/api/posts/${encodeURIComponent(postId)}/like`, {
          method: 'POST',
        }),
  toggleSave: (postId: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.toggleSave(postId)
      : apiFetch<{ saved: boolean; savesCount: number }>(`/api/posts/${encodeURIComponent(postId)}/save`, {
          method: 'POST',
        }),
  addComment: (postId: string, content: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.addComment(postId, content)
      : apiFetch<{ comment: CommentItem; commentsCount: number }>(`/api/posts/${encodeURIComponent(postId)}/comments`, {
          method: 'POST',
          body: JSON.stringify({ content }),
        }),
  deleteComment: (commentId: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.deleteComment(commentId)
      : apiFetch<{ ok: true; commentsCount: number }>(`/api/comments/${encodeURIComponent(commentId)}`, {
          method: 'DELETE',
        }),
  getNotifications: () =>
    isStandaloneEmbeddedApp()
      ? localApi.getNotifications()
      : apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications'),
  markNotificationRead: (id: string) =>
    isStandaloneEmbeddedApp()
      ? localApi.markNotificationRead(id)
      : apiFetch<{ ok: true }>(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  markAllNotificationsRead: () =>
    isStandaloneEmbeddedApp()
      ? localApi.markAllNotificationsRead()
      : apiFetch<{ ok: true }>('/api/notifications/read-all', { method: 'POST' }),
};
