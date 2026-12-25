import { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Search,
  Plus,
  Bell,
  User as UserIcon,
  X,
  ArrowRight,
  ArrowLeft,
  Flame,
  Clock,
  Settings,
  Gamepad2,
  LayoutGrid,
} from 'lucide-react';
import { api } from './api';
import { getTranslations } from './i18n';
import { shareTextNatively } from './utils/platform';
import type {
  CurrentUser,
  GameCategory,
  GlassIntensity,
  Language,
  NotificationItem,
  PostItem,
  PublicUser,
  TabId,
  ThemeMode,
} from './types';
import { BrandLogoMark } from './components/BrandMark';
import { Avatar } from './components/Avatar';
import { SplashIntro } from './components/SplashIntro';
import { AuthModal } from './components/AuthModal';
import { MasonryPostCard } from './components/MasonryPostCard';
import { PostDetailModal } from './components/PostDetailModal';
import { ExploreView } from './components/ExploreView';
import { AddGameModal } from './components/AddGameModal';
import { PublishModal } from './components/PublishModal';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { SettingsModal } from './components/SettingsModal';

const PREF_KEY = 'rim_azumi_ui_prefs_v1';

function readUiPrefs(): { lang: Language; theme: ThemeMode; glass: GlassIntensity } {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<{ lang: Language; theme: ThemeMode; glass: GlassIntensity }>;
      return {
        lang: p.lang === 'en' ? 'en' : 'ar',
        theme: p.theme === 'dark' ? 'dark' : 'light',
        glass: p.glass === 'subtle' || p.glass === 'rich' ? p.glass : 'standard',
      };
    }
  } catch {
    // ignore
  }
  return { lang: 'ar', theme: 'light', glass: 'standard' };
}

function writeUiPrefs(prefs: { lang: Language; theme: ThemeMode; glass: GlassIntensity }) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export default function App() {
  const initialPrefs = readUiPrefs();
  const [lang, setLang] = useState<Language>(initialPrefs.lang);
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [glassIntensity, setGlassIntensity] = useState<GlassIntensity>(initialPrefs.glass);

  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  const [games, setGames] = useState<GameCategory[]>([]);
  const [selectedGameId, setSelectedGameId] = useState<string>('all');
  const [gameSubFilter, setGameSubFilter] = useState<'all' | 'screenshots' | 'builds' | 'art'>('all');
  const [sortMode, setSortMode] = useState<'latest' | 'trending'>('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<{
    profile: PublicUser | null;
    posts: PostItem[];
    savedPosts: PostItem[];
    likedPosts: PostItem[];
    loading: boolean;
  }>({ profile: null, posts: [], savedPosts: [], likedPosts: [], loading: false });

  // Modals
  const [authOpen, setAuthOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [addGameOpen, setAddGameOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detailPostId, setDetailPostId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const t = getTranslations(lang);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-glass', glassIntensity);
    writeUiPrefs({ lang, theme, glass: glassIntensity });
  }, [lang, theme, glassIntensity]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadGames = useCallback(async () => {
    try {
      const res = await api.getGames();
      setGames(res.games);
    } catch {
      // ignore
    }
  }, []);

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const subQuery =
        selectedGameId !== 'all' && gameSubFilter !== 'all'
          ? gameSubFilter === 'builds'
            ? 'build'
            : gameSubFilter === 'art'
            ? 'pastel'
            : ''
          : '';
      const effectiveQ = [debouncedQuery, subQuery].filter(Boolean).join(' ');
      const res = await api.getPosts({
        gameId: selectedGameId,
        q: effectiveQ,
        sort: sortMode,
      });
      setPosts(res.posts);
    } catch {
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }, [selectedGameId, gameSubFilter, debouncedQuery, sortMode]);

  const loadNotifications = useCallback(async () => {
    if (!currentUser) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore
    }
  }, [currentUser]);

  const loadProfile = useCallback(async (targetId: string) => {
    setProfileData((prev) => ({ ...prev, loading: true }));
    try {
      const res = await api.getUserProfile(targetId);
      setProfileData({
        profile: res.profile,
        posts: res.posts,
        savedPosts: res.savedPosts,
        likedPosts: res.likedPosts || [],
        loading: false,
      });
    } catch {
      setProfileData({ profile: null, posts: [], savedPosts: [], likedPosts: [], loading: false });
    }
  }, []);

  useEffect(() => {
    void loadGames();
    api
      .me()
      .then(({ user }) => {
        if (user) {
          setCurrentUser(user);
          setUnreadCount(user.unreadNotificationsCount);
        }
      })
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const linkedPost = params.get('post');
    if (linkedPost) setDetailPostId(linkedPost);
  }, [loadGames]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (activeTab !== 'profile') return;
    const targetId = viewingUserId || currentUser?.id;
    if (targetId) {
      void loadProfile(targetId);
    }
  }, [activeTab, viewingUserId, currentUser?.id, loadProfile]);

  const handleLanguageChange = (next: Language) => {
    setLang(next);
    if (currentUser) {
      api
        .updateMe({ settings: { ...currentUser.settings, language: next } })
        .then(({ user }) => setCurrentUser(user))
        .catch(() => {});
    }
  };

  const handleThemeChange = (next: ThemeMode) => {
    setTheme(next);
    if (currentUser) {
      api
        .updateMe({ settings: { ...currentUser.settings, theme: next } })
        .then(({ user }) => setCurrentUser(user))
        .catch(() => {});
    }
  };

  const handleGlassChange = (next: GlassIntensity) => {
    setGlassIntensity(next);
    if (currentUser) {
      api
        .updateMe({ settings: { ...currentUser.settings, glassIntensity: next } })
        .then(({ user }) => setCurrentUser(user))
        .catch(() => {});
    }
  };

  const syncPostInLists = useCallback((updated: PostItem) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setProfileData((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === updated.id ? updated : p)),
      savedPosts: prev.savedPosts.map((p) => (p.id === updated.id ? updated : p)),
      likedPosts: prev.likedPosts.map((p) => (p.id === updated.id ? updated : p)),
    }));
  }, []);

  const handleToggleLike = async (post: PostItem) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    try {
      const res = await api.toggleLike(post.id);
      syncPostInLists({ ...post, likedByMe: res.liked, likesCount: res.likesCount });
      if (activeTab === 'profile' && (!viewingUserId || viewingUserId === currentUser.id)) {
        void loadProfile(currentUser.id);
      }
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const handleToggleSave = async (post: PostItem) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    try {
      const res = await api.toggleSave(post.id);
      syncPostInLists({ ...post, savedByMe: res.saved, savesCount: res.savesCount });
      if (activeTab === 'profile' && (!viewingUserId || viewingUserId === currentUser.id)) {
        void loadProfile(currentUser.id);
      }
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const handleSharePost = async (post: PostItem) => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(post.id)}`;
    await shareTextNatively(post.title, shareUrl);
    notify(t.copiedLink);
  };

  const handleToggleFollowProfile = async (userId: string) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    try {
      const res = await api.toggleFollow(userId);
      setProfileData((prev) =>
        prev.profile && prev.profile.id === userId
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                isFollowing: res.following,
                followersCount: res.followersCount,
              },
            }
          : prev
      );
      setPosts((prev) =>
        prev.map((p) =>
          p.author.id === userId
            ? { ...p, author: { ...p.author, isFollowing: res.following, followersCount: res.followersCount } }
            : p
        )
      );
    } catch (err) {
      notify((err as Error).message);
    }
  };

  const openGameSection = (gameId: string) => {
    setSelectedGameId(gameId);
    setGameSubFilter('all');
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuthorProfile = (userId: string) => {
    if (currentUser && userId === currentUser.id) {
      setViewingUserId(null);
    } else {
      setViewingUserId(userId);
    }
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePublishClick = () => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    setEditingPost(null);
    setPublishOpen(true);
  };

  const handlePostSaved = (savedPost: PostItem, isEdit: boolean) => {
    notify(isEdit ? t.savedSuccess : t.postPublished);
    void loadGames();
    if (!isEdit) {
      setSelectedGameId(savedPost.gameId);
      setGameSubFilter('all');
      setSortMode('latest');
      setActiveTab('home');
      setPosts((prev) => [savedPost, ...prev.filter((p) => p.id !== savedPost.id)]);
    } else {
      syncPostInLists(savedPost);
    }
    if (currentUser && activeTab === 'profile') {
      void loadProfile(viewingUserId || currentUser.id);
    }
  };

  const handlePostDeleted = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setProfileData((prev) => ({
      ...prev,
      posts: prev.posts.filter((p) => p.id !== postId),
      savedPosts: prev.savedPosts.filter((p) => p.id !== postId),
      likedPosts: prev.likedPosts.filter((p) => p.id !== postId),
    }));
    void loadGames();
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const selectedGame = selectedGameId !== 'all' ? games.find((g) => g.id === selectedGameId) : null;

  return (
    <div className="relative min-h-screen text-[#1e1633] dark:text-[#f7f4ff]">
      <div className="ambient-canvas" />

      {showSplash && <SplashIntro lang={lang} onDone={() => setShowSplash(false)} />}

      {/* Floating Toast */}
      {toast && (
        <div className="pointer-events-none fixed top-20 inset-x-0 z-[90] flex justify-center px-4">
          <div className="animate-fade-up liquid-glass-strong rounded-full px-5 py-2.5 text-xs font-bold text-[#1e1633] dark:text-white shadow-lg">
            {toast}
          </div>
        </div>
      )}

      {/* Top Glass Header matching reference */}
      <header className="sticky top-0 z-30 border-b border-white/60 dark:border-white/8 bg-white/42 dark:bg-[#140e24]/55 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:h-16">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              setSelectedGameId('all');
              setGameSubFilter('all');
              setSearchQuery('');
              setActiveTab('home');
            }}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <BrandLogoMark size={30} />
            <span
              dir="ltr"
              className="font-display text-[17px] font-extrabold tracking-[0.06em] text-[#2b2042] dark:text-white"
            >
              RIM AZUMI
            </span>
          </button>

          {/* Desktop 3-zone Nav */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[#5c5079] dark:text-violet-200/80">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeTab === 'home'
                  ? 'text-[#f04fa6] border-b-2 border-[#f04fa6]'
                  : 'hover:text-[#1e1633] dark:hover:text-white'
              }`}
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeTab === 'explore'
                  ? 'text-[#f04fa6] border-b-2 border-[#f04fa6]'
                  : 'hover:text-[#1e1633] dark:hover:text-white'
              }`}
            >
              {t.navExplore}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors tabular-nums ${
                activeTab === 'notifications'
                  ? 'text-[#f04fa6] border-b-2 border-[#f04fa6]'
                  : 'hover:text-[#1e1633] dark:hover:text-white'
              }`}
            >
              {t.navNotifications}
              {unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setViewingUserId(null);
                setActiveTab('profile');
              }}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                activeTab === 'profile'
                  ? 'text-[#f04fa6] border-b-2 border-[#f04fa6]'
                  : 'hover:text-[#1e1633] dark:hover:text-white'
              }`}
            >
              {t.navProfile}
            </button>
          </nav>

          {/* Right Header Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handlePublishClick}
              className="hidden lg:inline-flex liquid-btn-primary min-h-[40px] items-center gap-1.5 rounded-full px-5 text-xs font-bold whitespace-nowrap"
            >
              <Plus className="h-4 w-4 stroke-[2.6]" />
              {t.navPublish}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              aria-label={t.navNotifications}
              className="lg:hidden relative liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-[#2b2042] dark:text-white"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -end-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#1f1734]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t.settings}
              className="lg:hidden liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-[#2b2042] dark:text-white"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-3.5 pb-32 pt-3.5 sm:px-6 lg:pb-14 lg:pt-6">
        {activeTab === 'home' && (
          <div className="animate-page-enter space-y-4">
            {/* Reference Rounded Frosted Search Bar + Sort */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 md:max-w-lg">
                <Search className="pointer-events-none absolute top-1/2 start-4 h-4.5 w-4.5 -translate-y-1/2 text-[#7a6f99]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="liquid-input w-full rounded-full py-2.5 ps-11 pe-10 text-sm backdrop-blur-xl"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={t.close}
                    className="absolute top-1/2 end-3 -translate-y-1/2 rounded-full p-1 text-[#7a6f99] hover:text-[#1e1633]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2.5">
                <div className="inline-flex rounded-full bg-white/55 dark:bg-white/10 p-1 backdrop-blur-xl border border-white/75 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setSortMode('trending')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-all ${
                      sortMode === 'trending' ? 'liquid-pill-active' : 'text-[#5c5079] dark:text-violet-200'
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    {t.trending}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortMode('latest')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-all ${
                      sortMode === 'latest' ? 'liquid-pill-active' : 'text-[#5c5079] dark:text-violet-200'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {t.latest}
                  </button>
                </div>

                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    className="liquid-glass-subtle inline-flex min-h-[38px] items-center rounded-full px-4 text-xs font-bold text-[#2b2042] dark:text-white whitespace-nowrap"
                  >
                    {t.signIn}
                  </button>
                )}
              </div>
            </div>

            {/* Reference Horizontal Game Pill Selector + Games Grid Shortcut */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedGameId('all');
                  setGameSubFilter('all');
                }}
                className={`min-h-[36px] shrink-0 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all active:scale-95 ${
                  selectedGameId === 'all'
                    ? 'liquid-pill-active'
                    : 'liquid-glass-subtle text-[#3f335c] dark:text-violet-100'
                }`}
              >
                {t.allGames}
              </button>

              {games.map((g) => {
                const label = lang === 'ar' ? g.nameAr || g.name : g.name;
                const active = selectedGameId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGameId(g.id);
                      setGameSubFilter('all');
                    }}
                    className={`min-h-[36px] shrink-0 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all active:scale-95 ${
                      active
                        ? 'liquid-pill-active'
                        : 'liquid-glass-subtle text-[#3f335c] dark:text-violet-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setActiveTab('explore')}
                aria-label={t.gamesDirectory}
                className="liquid-glass-subtle flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#3f335c] dark:text-violet-100 transition-transform active:scale-95"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            {/* Reference Dedicated Game Section Header (matches bottom-left Minecraft screen) */}
            {selectedGame && (
              <div className="animate-fade-up space-y-3">
                <div className="liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-[26px] p-4 sm:p-5">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="h-14 w-14 shrink-0 overflow-hidden rounded-[18px] shadow-md ring-2 ring-white/80"
                      style={{ background: `linear-gradient(135deg, ${selectedGame.accentFrom}, ${selectedGame.accentTo})` }}
                    >
                      {selectedGame.coverUrl ? (
                        <img
                          src={selectedGame.coverUrl}
                          alt={selectedGame.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white">
                          <Gamepad2 className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h1 className="truncate text-lg font-extrabold text-[#1e1633] dark:text-white">
                        {lang === 'ar' ? selectedGame.nameAr || selectedGame.name : selectedGame.name}
                      </h1>
                      <p className="text-xs font-medium text-[#6c618a] dark:text-violet-200/75 tabular-nums">
                        {selectedGame.postsCount} {t.gamePostsCount} · {lang === 'ar' ? selectedGame.genreAr : selectedGame.genre}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedGameId('all')}
                      className="liquid-glass-subtle inline-flex min-h-[36px] items-center gap-1 rounded-full px-3.5 text-xs font-bold text-[#3f335c] dark:text-white"
                    >
                      {lang === 'ar' ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
                      {t.allGames}
                    </button>
                    <button
                      type="button"
                      onClick={handlePublishClick}
                      className="liquid-pill-active inline-flex min-h-[36px] items-center gap-1 rounded-full px-4 text-xs font-bold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.navPublish}
                    </button>
                  </div>
                </div>

                {/* Game Sub-filter tabs (All · Screenshots · Builds · Art) */}
                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
                  {(['all', 'screenshots', 'builds', 'art'] as const).map((sub) => {
                    const label =
                      sub === 'all'
                        ? t.subAll
                        : sub === 'screenshots'
                        ? t.subScreenshots
                        : sub === 'builds'
                        ? t.subBuilds
                        : t.subArt;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setGameSubFilter(sub)}
                        className={`min-h-[32px] shrink-0 rounded-full px-4 text-xs font-bold transition-all ${
                          gameSubFilter === sub
                            ? 'liquid-pill-active'
                            : 'liquid-glass-subtle text-[#5c5079] dark:text-violet-200'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pinterest-Style Masonry Grid */}
            {loadingPosts ? (
              <div className="masonry-columns">
                {[1.3, 0.85, 1.5, 1.0, 1.25, 0.8].map((ratio, idx) => (
                  <div
                    key={idx}
                    className="masonry-item liquid-glass animate-pulse rounded-[24px]"
                    style={{ aspectRatio: `${1 / ratio}` }}
                  />
                ))}
              </div>
            ) : posts.length === 0 ? (
              <div className="liquid-glass rounded-[30px] px-6 py-16 text-center">
                <Gamepad2 className="mx-auto h-10 w-10 text-[#c06cf2]" />
                <h2 className="mt-3 text-lg font-extrabold text-[#1e1633] dark:text-white">{t.emptyPostsTitle}</h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6c618a] dark:text-violet-200/80">
                  {t.emptyPostsBody}
                </p>
                <button
                  type="button"
                  onClick={handlePublishClick}
                  className="liquid-btn-primary mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 text-sm font-bold"
                >
                  <Plus className="h-4 w-4" />
                  {t.publishFirst}
                </button>
              </div>
            ) : (
              <div className="masonry-columns">
                {posts.map((post) => (
                  <MasonryPostCard
                    key={post.id}
                    post={post}
                    lang={lang}
                    onOpen={(p) => setDetailPostId(p.id)}
                    onToggleLike={(p) => void handleToggleLike(p)}
                    onToggleSave={(p) => void handleToggleSave(p)}
                    onSelectGame={openGameSection}
                    onSelectAuthor={openAuthorProfile}
                    onShare={(p) => void handleSharePost(p)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'explore' && (
          <ExploreView
            games={games}
            lang={lang}
            onSelectGame={openGameSection}
            onOpenAddGame={() => {
              if (!currentUser) {
                setAuthOpen(true);
                return;
              }
              setAddGameOpen(true);
            }}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            lang={lang}
            signedIn={Boolean(currentUser)}
            items={notifications}
            onRequireAuth={() => setAuthOpen(true)}
            onMarkRead={(id) => void handleMarkNotificationRead(id)}
            onMarkAllRead={() => void handleMarkAllRead()}
            onOpenPost={(id) => setDetailPostId(id)}
            onOpenUser={openAuthorProfile}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            lang={lang}
            currentUser={currentUser}
            profile={profileData.profile}
            posts={profileData.posts}
            savedPosts={profileData.savedPosts}
            likedPosts={profileData.likedPosts}
            loading={profileData.loading}
            isViewingOther={Boolean(viewingUserId && viewingUserId !== currentUser?.id)}
            onBackToOwn={() => {
              setViewingUserId(null);
              setActiveTab('home');
            }}
            onRequireAuth={() => setAuthOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onToggleFollow={(uid) => void handleToggleFollowProfile(uid)}
            onOpenPost={(p) => setDetailPostId(p.id)}
            onToggleLike={(p) => void handleToggleLike(p)}
            onToggleSave={(p) => void handleToggleSave(p)}
            onSelectGame={openGameSection}
            onSelectAuthor={openAuthorProfile}
          />
        )}
      </main>

      {/* Reference Floating Bottom Liquid Glass Pill Bar with Big Gradient (+) FAB */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-3 inset-x-3 z-40 mx-auto max-w-md lg:hidden"
      >
        <div className="liquid-glass-strong grid grid-cols-5 items-center rounded-[32px] px-2 py-1.5 pb-safe">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl transition-all active:scale-90 ${
              activeTab === 'home' ? 'text-[#f04fa6]' : 'text-[#5f537e] dark:text-violet-200/75'
            }`}
          >
            <Home className={`h-5 w-5 ${activeTab === 'home' ? 'fill-[#f04fa6]' : ''}`} />
            <span className="mt-0.5 text-[10px] font-bold">{t.navHome}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl transition-all active:scale-90 ${
              activeTab === 'explore' ? 'text-[#f04fa6]' : 'text-[#5f537e] dark:text-violet-200/75'
            }`}
          >
            <Search className={`h-5 w-5 ${activeTab === 'explore' ? 'stroke-[2.6]' : ''}`} />
            <span className="mt-0.5 text-[10px] font-bold">{t.navExplore}</span>
          </button>

          {/* Big Luminous Gradient (+) Button matching reference */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handlePublishClick}
              aria-label={t.navPublish}
              className="fab-gradient-glow -mt-5 flex h-14 w-14 items-center justify-center rounded-full text-white transition-transform hover:scale-105 active:scale-90"
            >
              <Plus className="h-7 w-7 stroke-[2.8] drop-shadow-sm" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`relative flex min-h-[46px] flex-col items-center justify-center rounded-2xl transition-all active:scale-90 ${
              activeTab === 'notifications' ? 'text-[#f04fa6]' : 'text-[#5f537e] dark:text-violet-200/75'
            }`}
          >
            <div className="relative">
              <Bell className={`h-5 w-5 ${activeTab === 'notifications' ? 'fill-[#f04fa6]' : ''}`} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -end-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white tabular-nums ring-2 ring-white dark:ring-[#1f1734]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>
            <span className="mt-0.5 text-[10px] font-bold">{t.navNotifications}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewingUserId(null);
              setActiveTab('profile');
            }}
            className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl transition-all active:scale-90 ${
              activeTab === 'profile' ? 'text-[#f04fa6]' : 'text-[#5f537e] dark:text-violet-200/75'
            }`}
          >
            {currentUser ? (
              <div className={`rounded-full ${activeTab === 'profile' ? 'ring-2 ring-[#f04fa6]' : ''}`}>
                <Avatar src={currentUser.avatarUrl} name={currentUser.displayName} size={23} />
              </div>
            ) : (
              <UserIcon className={`h-5 w-5 ${activeTab === 'profile' ? 'fill-[#f04fa6]' : ''}`} />
            )}
            <span className="mt-0.5 text-[10px] font-bold">{t.navProfile}</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <AuthModal
        open={authOpen}
        lang={lang}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setUnreadCount(user.unreadNotificationsCount);
          void loadPosts();
          void loadNotifications();
        }}
      />

      <PublishModal
        open={publishOpen}
        lang={lang}
        games={games}
        editingPost={editingPost}
        defaultGameId={selectedGameId}
        onClose={() => {
          setPublishOpen(false);
          setEditingPost(null);
        }}
        onSaved={handlePostSaved}
      />

      <AddGameModal
        open={addGameOpen}
        lang={lang}
        onClose={() => setAddGameOpen(false)}
        onCreated={(game) => {
          setGames((prev) => [game, ...prev]);
          notify(t.gameCreated);
          openGameSection(game.id);
        }}
      />

      <PostDetailModal
        postId={detailPostId}
        lang={lang}
        currentUser={currentUser}
        onClose={() => setDetailPostId(null)}
        onRequireAuth={() => setAuthOpen(true)}
        onPostMutated={syncPostInLists}
        onPostDeleted={handlePostDeleted}
        onEditPost={(post) => {
          setEditingPost(post);
          setPublishOpen(true);
        }}
        onSelectGame={openGameSection}
        onSelectAuthor={openAuthorProfile}
        onSearchTag={(tag) => {
          setSearchQuery(tag);
          setSelectedGameId('all');
          setActiveTab('home');
        }}
        onNotify={notify}
      />

      <SettingsModal
        open={settingsOpen}
        lang={lang}
        theme={theme}
        glassIntensity={glassIntensity}
        currentUser={currentUser}
        onClose={() => setSettingsOpen(false)}
        onLanguageChange={handleLanguageChange}
        onThemeChange={handleThemeChange}
        onGlassChange={handleGlassChange}
        onUserUpdated={(user) => {
          setCurrentUser(user);
          setProfileData((prev) =>
            prev.profile && prev.profile.id === user.id ? { ...prev, profile: user } : prev
          );
        }}
        onSignedOut={() => {
          setCurrentUser(null);
          setNotifications([]);
          setUnreadCount(0);
          setViewingUserId(null);
          setActiveTab('home');
          void loadPosts();
        }}
        onReplayIntro={() => setShowSplash(true)}
        onNotify={notify}
      />
    </div>
  );
}
