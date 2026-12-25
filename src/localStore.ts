import type {
  CommentItem,
  CurrentUser,
  GameCategory,
  NotificationItem,
  OAuthProviderStatus,
  PostItem,
  PublicUser,
  UserSettings,
} from './types';

interface LocalUser {
  id: string;
  email: string;
  passwordSalt: string | null;
  passwordDigest: string | null;
  provider: 'email' | 'google' | 'facebook' | 'x';
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  createdAt: string;
  settings: UserSettings;
}

interface LocalGame {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  genre: string;
  genreAr: string;
  description: string;
  descriptionAr: string;
  coverUrl: string;
  accentFrom: string;
  accentTo: string;
  createdBy: string;
  createdAt: string;
}

interface LocalPost {
  id: string;
  authorId: string;
  gameId: string;
  title: string;
  description: string;
  imageUrl: string;
  aspectRatio: number;
  hashtags: string[];
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

interface LocalComment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

interface LocalDatabase {
  version: number;
  activeUserId: string | null;
  users: LocalUser[];
  games: LocalGame[];
  posts: LocalPost[];
  comments: LocalComment[];
  likes: { userId: string; postId: string; createdAt: string }[];
  saves: { userId: string; postId: string; createdAt: string }[];
  follows: { followerId: string; followingId: string; createdAt: string }[];
  notifications: {
    id: string;
    recipientId: string;
    actorId: string;
    type: 'like' | 'save' | 'comment' | 'follow';
    postId?: string;
    commentPreview?: string;
    read: boolean;
    createdAt: string;
  }[];
}

const STORAGE_KEY = 'rim_azumi_standalone_db_v1';

const SEED_IMAGES = {
  minecraft: '/src/assets/images/game_minecraft_castle_1798194856595.webp',
  genshin: '/src/assets/images/game_genshin_horizon_1798194856404.webp',
  pubg: '/src/assets/images/game_pubg_squad_1798194859270.webp',
  fortnite: '/src/assets/images/game_fortnite_island_1798194860160.webp',
  roblox: '/src/assets/images/game_roblox_city_1798194858873.webp',
  freefire: '/src/assets/images/game_freefire_rooftop_1798194859220.webp',
};

const DEFAULT_SETTINGS: UserSettings = {
  language: 'ar',
  theme: 'light',
  glassIntensity: 'standard',
  notifications: { likes: true, comments: true, follows: true },
  privacy: { privateSaves: false, showActivity: true },
};

function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

function slugifyGameId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || createId('game');
}

function sanitizeUsername(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
  return clean || `gamer_${Math.random().toString(36).slice(2, 7)}`;
}

async function digestPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Safe deterministic fallback for older Android WebViews without crypto.subtle
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function createSeedDatabase(): LocalDatabase {
  const now = Date.now();
  const isoAgo = (hours: number) => new Date(now - hours * 3600_000).toISOString();

  const users: LocalUser[] = [
    {
      id: 'creator_luna',
      email: 'luna@creators.rimazumi.local',
      passwordSalt: null,
      passwordDigest: null,
      provider: 'email',
      displayName: 'لونا الكعبي',
      username: 'luna_builds',
      bio: 'معمارية عوالم Minecraft ومصوّرة لقطات الألعاب الهادئة.',
      avatarUrl: '',
      createdAt: isoAgo(720),
      settings: structuredCloneSafe(DEFAULT_SETTINGS),
    },
    {
      id: 'creator_reem',
      email: 'reem@creators.rimazumi.local',
      passwordSalt: null,
      passwordDigest: null,
      provider: 'email',
      displayName: 'ريم الزهراني',
      username: 'azumi_shots',
      bio: 'ألتقط أجمل اللحظات والمناظر السينمائية في Genshin Impact وFortnite.',
      avatarUrl: '',
      createdAt: isoAgo(680),
      settings: structuredCloneSafe(DEFAULT_SETTINGS),
    },
    {
      id: 'creator_omar',
      email: 'omar@creators.rimazumi.local',
      passwordSalt: null,
      passwordDigest: null,
      provider: 'email',
      displayName: 'عمر المنصور',
      username: 'omar_tactical',
      bio: 'محترف PUBG Mobile وFree Fire — لقطات خرائط وأجواء قتالية مميزة.',
      avatarUrl: '',
      createdAt: isoAgo(620),
      settings: structuredCloneSafe(DEFAULT_SETTINGS),
    },
    {
      id: 'creator_sara',
      email: 'sara@creators.rimazumi.local',
      passwordSalt: null,
      passwordDigest: null,
      provider: 'email',
      displayName: 'سارة العتيبي',
      username: 'sara_worlds',
      bio: 'مصممة مدن ومجسمات عصرية داخل Roblox بألوان الباستيل.',
      avatarUrl: '',
      createdAt: isoAgo(590),
      settings: structuredCloneSafe(DEFAULT_SETTINGS),
    },
  ];

  const games: LocalGame[] = [
    {
      id: 'minecraft',
      slug: 'minecraft',
      name: 'Minecraft',
      nameAr: 'ماين كرافت',
      genre: 'Sandbox',
      genreAr: 'بناء وإبداع',
      description: 'Floating castles, cherry blossom sanctuaries, shaders, and survival masterpieces.',
      descriptionAr: 'قلاع عائمة، غابات أزهار الكرز، لقطات شيدر وإبداعات البناء الحر.',
      coverUrl: SEED_IMAGES.minecraft,
      accentFrom: '#7CC6FE',
      accentTo: '#F6B8CC',
      createdBy: 'creator_luna',
      createdAt: isoAgo(720),
    },
    {
      id: 'genshin-impact',
      slug: 'genshin-impact',
      name: 'Genshin Impact',
      nameAr: 'جينشن إمباكت',
      genre: 'Open-World RPG',
      genreAr: 'عالم مفتوح',
      description: 'Dreamy landscapes, floating ruins, golden sunsets, and fantasy vistas.',
      descriptionAr: 'مناظر خيالية، أطلال طائرة، غروب ذهبي ولقطات استكشاف ساحرة.',
      coverUrl: SEED_IMAGES.genshin,
      accentFrom: '#6EB5FF',
      accentTo: '#FFD1E1',
      createdBy: 'creator_reem',
      createdAt: isoAgo(700),
    },
    {
      id: 'pubg-mobile',
      slug: 'pubg-mobile',
      name: 'PUBG Mobile',
      nameAr: 'ببجي موبايل',
      genre: 'Battle Royale',
      genreAr: 'باتل رويال',
      description: 'Coastal overlooks, tactical angles, golden-hour drops, and clutch moments.',
      descriptionAr: 'إطلالات ساحلية، زوايا تكتيكية، لقطات الهبوط والانتصارات الحاسمة.',
      coverUrl: SEED_IMAGES.pubg,
      accentFrom: '#94B8E8',
      accentTo: '#E8C5B0',
      createdBy: 'creator_omar',
      createdAt: isoAgo(690),
    },
    {
      id: 'free-fire',
      slug: 'free-fire',
      name: 'Free Fire',
      nameAr: 'فري فاير',
      genre: 'Action Shooter',
      genreAr: 'أكشن وقتال',
      description: 'Rooftop arenas, twilight reflections, character aesthetics, and highlights.',
      descriptionAr: 'ساحات قتال عالية، انعكاسات الغروب وأجمل لقطات السكواد.',
      coverUrl: SEED_IMAGES.freefire,
      accentFrom: '#F59BB8',
      accentTo: '#79B8F3',
      createdBy: 'creator_omar',
      createdAt: isoAgo(670),
    },
    {
      id: 'fortnite',
      slug: 'fortnite',
      name: 'Fortnite',
      nameAr: 'فورت نايت',
      genre: 'Battle Royale',
      genreAr: 'باتل رويال',
      description: 'Sky islands, creative builds, turquoise lagoons, and vibrant scenes.',
      descriptionAr: 'جزر معلقة، خرائط إبداعية، بحيرات فيروزية ولقطات ملونة.',
      coverUrl: SEED_IMAGES.fortnite,
      accentFrom: '#49B8F6',
      accentTo: '#F9A9BA',
      createdBy: 'creator_reem',
      createdAt: isoAgo(650),
    },
    {
      id: 'roblox',
      slug: 'roblox',
      name: 'Roblox',
      nameAr: 'روبلوكس',
      genre: 'Social Sandbox',
      genreAr: 'عوالم وتصميم',
      description: 'Pastel skybridges, modern city showcases, and cozy roleplay spaces.',
      descriptionAr: 'جسور زجاجية، مدن باستيل حديثة وعوالم مصممة بذوق راقٍ.',
      coverUrl: SEED_IMAGES.roblox,
      accentFrom: '#89CFF0',
      accentTo: '#F7C6D9',
      createdBy: 'creator_sara',
      createdAt: isoAgo(640),
    },
    {
      id: 'call-of-duty',
      slug: 'call-of-duty',
      name: 'Call of Duty',
      nameAr: 'كول أوف ديوتي',
      genre: 'Tactical FPS',
      genreAr: 'تصويب تكتيكي',
      description: 'Sleek tactical maps, crisp weapon showcases, and ranked highlights.',
      descriptionAr: 'خرائط تكتيكية احترافية، استعراض أسلحة ولقطات الرانك.',
      coverUrl: '',
      accentFrom: '#8FA3C8',
      accentTo: '#C7D3E8',
      createdBy: 'creator_omar',
      createdAt: isoAgo(600),
    },
  ];

  const posts: LocalPost[] = [
    {
      id: 'post_mc_citadel',
      authorId: 'creator_luna',
      gameId: 'minecraft',
      title: 'قلعة الكوارتز وأزهار الكرز العائمة',
      description: 'بنيتها خلال 3 أسابيع على ارتفاع 180 بلوك مع شيدر ناعم يعكس السماء والماء مثل الزجاج.',
      imageUrl: SEED_IMAGES.minecraft,
      aspectRatio: 1.33,
      hashtags: ['Minecraft', 'CherryBlossom', 'Shaders', 'Build'],
      viewsCount: 1420,
      createdAt: isoAgo(6),
      updatedAt: isoAgo(6),
    },
    {
      id: 'post_gi_vista',
      authorId: 'creator_reem',
      gameId: 'genshin-impact',
      title: 'فجر الأطلال البيضاء فوق الوادي الأخضر',
      description: 'أهدأ لحظة استكشاف قبل بداية المهمة — تدرّج الأزرق السماوي مع الوردي الفاتح خيالي.',
      imageUrl: SEED_IMAGES.genshin,
      aspectRatio: 1.65,
      hashtags: ['GenshinImpact', 'Landscape', 'Photography', 'Pastel'],
      viewsCount: 2380,
      createdAt: isoAgo(11),
      updatedAt: isoAgo(11),
    },
    {
      id: 'post_fn_lagoon',
      authorId: 'creator_reem',
      gameId: 'fortnite',
      title: 'جزيرة اللاجون الزجاجية في الصباح',
      description: 'تصميم خريطة Creative مستوحاة من المنتجعات الساحلية بإضاءة طبيعية صافية.',
      imageUrl: SEED_IMAGES.fortnite,
      aspectRatio: 1.32,
      hashtags: ['Fortnite', 'Creative', 'SkyIsland', 'Aesthetic'],
      viewsCount: 980,
      createdAt: isoAgo(19),
      updatedAt: isoAgo(19),
    },
    {
      id: 'post_pubg_coast',
      authorId: 'creator_omar',
      gameId: 'pubg-mobile',
      title: 'إطلالة الساحل الذهبية قبل المواجهة',
      description: 'لقطة من أعلى الشرفة الحجرية مع ضباب البحر الصباحي — من أجمل زوايا الخريطة.',
      imageUrl: SEED_IMAGES.pubg,
      aspectRatio: 0.78,
      hashtags: ['PUBGMobile', 'SniperSpot', 'GoldenHour', 'Coastal'],
      viewsCount: 1765,
      createdAt: isoAgo(27),
      updatedAt: isoAgo(27),
    },
    {
      id: 'post_rb_skybridge',
      authorId: 'creator_sara',
      gameId: 'roblox',
      title: 'جسر الساكورا الزجاجي في قلب المدينة',
      description: 'مزيج الفضي والأبيض اللؤلؤي مع أشجار الكرز والمسبح العاكس في مشروع المدينة الجديدة.',
      imageUrl: SEED_IMAGES.roblox,
      aspectRatio: 1.0,
      hashtags: ['Roblox', 'Showcase', 'Sakura', 'ModernCity'],
      viewsCount: 1120,
      createdAt: isoAgo(36),
      updatedAt: isoAgo(36),
    },
    {
      id: 'post_ff_rooftop',
      authorId: 'creator_omar',
      gameId: 'free-fire',
      title: 'ساحة الأفق الزجاجية وقت الغروب',
      description: 'انعكاس السماء الوردية على الأرضية الزجاجية خلال آخر جولة في السكواد.',
      imageUrl: SEED_IMAGES.freefire,
      aspectRatio: 0.78,
      hashtags: ['FreeFire', 'Squad', 'Twilight', 'Clutch'],
      viewsCount: 1590,
      createdAt: isoAgo(44),
      updatedAt: isoAgo(44),
    },
  ];

  return {
    version: 1,
    activeUserId: null,
    users,
    games,
    posts,
    comments: [
      {
        id: 'c_1',
        postId: 'post_mc_citadel',
        authorId: 'creator_reem',
        content: 'الإضاءة وانعكاس الأشجار على الماء مذهلة جداً! ما اسم الشيدر؟',
        createdAt: isoAgo(4),
      },
      {
        id: 'c_2',
        postId: 'post_mc_citadel',
        authorId: 'creator_sara',
        content: 'تفاصيل الجسر الأبيض والأبراج الذهبية فخمة بكل معنى الكلمة.',
        createdAt: isoAgo(2),
      },
      {
        id: 'c_3',
        postId: 'post_gi_vista',
        authorId: 'creator_luna',
        content: 'حفظتها فوراً لتكون خلفية هاتفي الجديدة!',
        createdAt: isoAgo(7),
      },
      {
        id: 'c_4',
        postId: 'post_ff_rooftop',
        authorId: 'creator_reem',
        content: 'ألوان الغروب هنا رائعة للغاية، لقطة احترافية.',
        createdAt: isoAgo(18),
      },
    ],
    likes: [
      { userId: 'creator_reem', postId: 'post_mc_citadel', createdAt: isoAgo(5) },
      { userId: 'creator_sara', postId: 'post_mc_citadel', createdAt: isoAgo(4) },
      { userId: 'creator_omar', postId: 'post_mc_citadel', createdAt: isoAgo(3) },
      { userId: 'creator_luna', postId: 'post_gi_vista', createdAt: isoAgo(8) },
      { userId: 'creator_omar', postId: 'post_gi_vista', createdAt: isoAgo(7) },
      { userId: 'creator_sara', postId: 'post_gi_vista', createdAt: isoAgo(6) },
      { userId: 'creator_luna', postId: 'post_rb_skybridge', createdAt: isoAgo(22) },
      { userId: 'creator_reem', postId: 'post_rb_skybridge', createdAt: isoAgo(20) },
      { userId: 'creator_luna', postId: 'post_pubg_coast', createdAt: isoAgo(15) },
      { userId: 'creator_sara', postId: 'post_ff_rooftop', createdAt: isoAgo(14) },
      { userId: 'creator_reem', postId: 'post_fn_lagoon', createdAt: isoAgo(10) },
    ],
    saves: [
      { userId: 'creator_luna', postId: 'post_gi_vista', createdAt: isoAgo(7) },
      { userId: 'creator_reem', postId: 'post_mc_citadel', createdAt: isoAgo(4) },
      { userId: 'creator_sara', postId: 'post_fn_lagoon', createdAt: isoAgo(12) },
    ],
    follows: [
      { followerId: 'creator_reem', followingId: 'creator_luna', createdAt: isoAgo(300) },
      { followerId: 'creator_sara', followingId: 'creator_luna', createdAt: isoAgo(280) },
      { followerId: 'creator_luna', followingId: 'creator_reem', createdAt: isoAgo(260) },
      { followerId: 'creator_omar', followingId: 'creator_reem', createdAt: isoAgo(220) },
      { followerId: 'creator_reem', followingId: 'creator_sara', createdAt: isoAgo(190) },
    ],
    notifications: [],
  };
}

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

let cachedDb: LocalDatabase | null = null;

function getDb(): LocalDatabase {
  if (cachedDb) return cachedDb;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      cachedDb = JSON.parse(raw) as LocalDatabase;
      return cachedDb;
    }
  } catch {
    // ignore corrupt localStorage
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

function saveDb(db: LocalDatabase): void {
  cachedDb = db;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // quota exceeded on very large offline image uploads; keep in-memory copy
  }
}

function getActiveUser(db: LocalDatabase): LocalUser | null {
  if (!db.activeUserId) return null;
  return db.users.find((u) => u.id === db.activeUserId) || null;
}

function requireActiveUser(db: LocalDatabase): LocalUser {
  const user = getActiveUser(db);
  if (!user) {
    const err = new Error('Please sign in to continue.') as Error & { status?: number };
    err.status = 401;
    throw err;
  }
  return user;
}

function buildPublicUser(db: LocalDatabase, user: LocalUser, viewerId?: string): PublicUser {
  return {
    id: user.id,
    displayName: user.displayName,
    username: user.username,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    provider: user.provider,
    createdAt: user.createdAt,
    followersCount: db.follows.filter((f) => f.followingId === user.id).length,
    followingCount: db.follows.filter((f) => f.followerId === user.id).length,
    postsCount: db.posts.filter((p) => p.authorId === user.id).length,
    isFollowing: viewerId ? db.follows.some((f) => f.followerId === viewerId && f.followingId === user.id) : false,
    isPrivateSaves: user.settings.privacy.privateSaves,
  };
}

function buildCurrentUser(db: LocalDatabase, user: LocalUser): CurrentUser {
  return {
    ...buildPublicUser(db, user, user.id),
    email: user.email,
    settings: user.settings,
    unreadNotificationsCount: db.notifications.filter((n) => n.recipientId === user.id && !n.read).length,
  };
}

function buildGameDto(db: LocalDatabase, game: LocalGame): GameCategory {
  return {
    ...game,
    postsCount: db.posts.filter((p) => p.gameId === game.id).length,
  };
}

function buildPostDto(db: LocalDatabase, post: LocalPost, viewerId?: string): PostItem | null {
  const author = db.users.find((u) => u.id === post.authorId);
  const game = db.games.find((g) => g.id === post.gameId);
  if (!author || !game) return null;
  return {
    ...post,
    likesCount: db.likes.filter((l) => l.postId === post.id).length,
    savesCount: db.saves.filter((s) => s.postId === post.id).length,
    commentsCount: db.comments.filter((c) => c.postId === post.id).length,
    likedByMe: viewerId ? db.likes.some((l) => l.postId === post.id && l.userId === viewerId) : false,
    savedByMe: viewerId ? db.saves.some((s) => s.postId === post.id && s.userId === viewerId) : false,
    author: buildPublicUser(db, author, viewerId),
    game: buildGameDto(db, game),
  };
}

function addNotification(
  db: LocalDatabase,
  params: { recipientId: string; actorId: string; type: 'like' | 'save' | 'comment' | 'follow'; postId?: string; commentPreview?: string }
) {
  if (params.recipientId === params.actorId) return;
  const recipient = db.users.find((u) => u.id === params.recipientId);
  if (!recipient) return;
  db.notifications.unshift({
    id: createId('notif'),
    recipientId: params.recipientId,
    actorId: params.actorId,
    type: params.type,
    postId: params.postId,
    commentPreview: params.commentPreview?.slice(0, 90),
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 200) db.notifications = db.notifications.slice(0, 200);
}

export const localApi = {
  getProviders: async (): Promise<OAuthProviderStatus> => ({
    google: false,
    facebook: false,
    x: false,
    callbackUrl: 'rimazumi://oauth-callback',
  }),

  getOAuthUrl: async (): Promise<{ url: string }> => {
    const err = new Error('OAuth requires a configured production server URL. Use email sign up inside offline APK mode.') as Error & { status?: number };
    err.status = 501;
    throw err;
  },

  me: async (): Promise<{ user: CurrentUser | null }> => {
    const db = getDb();
    const user = getActiveUser(db);
    return { user: user ? buildCurrentUser(db, user) : null };
  },

  register: async (body: { email: string; password: string; displayName: string; username?: string }) => {
    const db = getDb();
    const email = body.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
    if (body.password.length < 8) throw new Error('Password must be at least 8 characters long.');
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    const baseUsername = sanitizeUsername(body.username || body.displayName || email.split('@')[0]);
    let username = baseUsername;
    let suffix = 1;
    while (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      username = `${baseUsername}${suffix++}`;
    }
    const salt = createId('salt');
    const digest = await digestPassword(body.password, salt);
    const user: LocalUser = {
      id: createId('usr'),
      email,
      passwordSalt: salt,
      passwordDigest: digest,
      provider: 'email',
      displayName: body.displayName.trim() || username,
      username,
      bio: '',
      avatarUrl: '',
      createdAt: new Date().toISOString(),
      settings: structuredCloneSafe(DEFAULT_SETTINGS),
    };
    db.users.push(user);
    db.activeUserId = user.id;
    saveDb(db);
    return { user: buildCurrentUser(db, user), token: `local_${user.id}` };
  },

  login: async (body: { email: string; password: string }) => {
    const db = getDb();
    const email = body.email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordSalt || !user.passwordDigest) {
      throw new Error('Invalid email or password.');
    }
    const digest = await digestPassword(body.password, user.passwordSalt);
    if (digest !== user.passwordDigest) {
      throw new Error('Invalid email or password.');
    }
    db.activeUserId = user.id;
    saveDb(db);
    return { user: buildCurrentUser(db, user), token: `local_${user.id}` };
  },

  logout: async () => {
    const db = getDb();
    db.activeUserId = null;
    saveDb(db);
    return { ok: true as const };
  },

  updateMe: async (body: {
    displayName?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string;
    settings?: Partial<UserSettings>;
  }) => {
    const db = getDb();
    const user = requireActiveUser(db);
    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      user.displayName = body.displayName.trim().slice(0, 48);
    }
    if (typeof body.username === 'string' && body.username.trim()) {
      const next = sanitizeUsername(body.username);
      if (db.users.some((u) => u.id !== user.id && u.username.toLowerCase() === next.toLowerCase())) {
        throw new Error('Username is already taken.');
      }
      user.username = next;
    }
    if (typeof body.bio === 'string') user.bio = body.bio.slice(0, 240);
    if (typeof body.avatarUrl === 'string') user.avatarUrl = body.avatarUrl;
    if (body.settings) {
      user.settings = {
        ...user.settings,
        ...body.settings,
        notifications: { ...user.settings.notifications, ...(body.settings.notifications || {}) },
        privacy: { ...user.settings.privacy, ...(body.settings.privacy || {}) },
      };
    }
    saveDb(db);
    return { user: buildCurrentUser(db, user) };
  },

  changePassword: async (body: { currentPassword: string; newPassword: string }) => {
    const db = getDb();
    const user = requireActiveUser(db);
    if (body.newPassword.length < 8) throw new Error('New password must be at least 8 characters long.');
    if (user.passwordSalt && user.passwordDigest) {
      const check = await digestPassword(body.currentPassword, user.passwordSalt);
      if (check !== user.passwordDigest) throw new Error('Current password is incorrect.');
    }
    const salt = createId('salt');
    user.passwordSalt = salt;
    user.passwordDigest = await digestPassword(body.newPassword, salt);
    saveDb(db);
    return { ok: true as const };
  },

  deleteAccount: async () => {
    const db = getDb();
    const user = requireActiveUser(db);
    db.posts = db.posts.filter((p) => p.authorId !== user.id);
    db.comments = db.comments.filter((c) => c.authorId !== user.id);
    db.likes = db.likes.filter((l) => l.userId !== user.id);
    db.saves = db.saves.filter((s) => s.userId !== user.id);
    db.follows = db.follows.filter((f) => f.followerId !== user.id && f.followingId !== user.id);
    db.notifications = db.notifications.filter((n) => n.recipientId !== user.id && n.actorId !== user.id);
    db.users = db.users.filter((u) => u.id !== user.id);
    db.activeUserId = null;
    saveDb(db);
    return { ok: true as const };
  },

  getUserProfile: async (id: string) => {
    const db = getDb();
    const viewer = getActiveUser(db);
    const target = db.users.find((u) => u.id === id);
    if (!target) throw new Error('User not found.');
    const isMe = viewer?.id === target.id;
    const posts = db.posts
      .filter((p) => p.authorId === target.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => buildPostDto(db, p, viewer?.id))
      .filter((p): p is PostItem => p !== null);
    const savedIds = isMe || !target.settings.privacy.privateSaves ? db.saves.filter((s) => s.userId === target.id).map((s) => s.postId) : [];
    const savedPosts = savedIds
      .map((pid) => db.posts.find((p) => p.id === pid))
      .filter((p): p is LocalPost => Boolean(p))
      .map((p) => buildPostDto(db, p, viewer?.id))
      .filter((p): p is PostItem => p !== null);
    const likedIds = db.likes.filter((l) => l.userId === target.id).map((l) => l.postId);
    const likedPosts = likedIds
      .map((pid) => db.posts.find((p) => p.id === pid))
      .filter((p): p is LocalPost => Boolean(p))
      .map((p) => buildPostDto(db, p, viewer?.id))
      .filter((p): p is PostItem => p !== null);
    return { profile: buildPublicUser(db, target, viewer?.id), posts, savedPosts, likedPosts };
  },

  toggleFollow: async (userId: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    if (me.id === userId) throw new Error('Cannot follow yourself.');
    const idx = db.follows.findIndex((f) => f.followerId === me.id && f.followingId === userId);
    let following = false;
    if (idx >= 0) {
      db.follows.splice(idx, 1);
    } else {
      db.follows.push({ followerId: me.id, followingId: userId, createdAt: new Date().toISOString() });
      following = true;
      addNotification(db, { recipientId: userId, actorId: me.id, type: 'follow' });
    }
    saveDb(db);
    return { following, followersCount: db.follows.filter((f) => f.followingId === userId).length };
  },

  getGames: async () => {
    const db = getDb();
    return { games: db.games.map((g) => buildGameDto(db, g)) };
  },

  createGame: async (body: {
    name: string;
    nameAr?: string;
    genre?: string;
    genreAr?: string;
    description?: string;
    descriptionAr?: string;
    coverUrl?: string;
    accentFrom?: string;
    accentTo?: string;
  }) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const slug = slugifyGameId(body.name);
    let id = slug;
    let i = 1;
    while (db.games.some((g) => g.id === id)) id = `${slug}-${i++}`;
    const game: LocalGame = {
      id,
      slug: id,
      name: body.name.trim(),
      nameAr: (body.nameAr || body.name).trim(),
      genre: (body.genre || 'Gaming').trim(),
      genreAr: (body.genreAr || body.genre || 'ألعاب').trim(),
      description: (body.description || '').trim(),
      descriptionAr: (body.descriptionAr || body.description || '').trim(),
      coverUrl: body.coverUrl || '',
      accentFrom: body.accentFrom || '#7CC6FE',
      accentTo: body.accentTo || '#F6B8CC',
      createdBy: me.id,
      createdAt: new Date().toISOString(),
    };
    db.games.push(game);
    saveDb(db);
    return { game: buildGameDto(db, game) };
  },

  uploadImage: async (dataUrl: string): Promise<{ url: string }> => {
    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('Invalid image format.');
    }
    return { url: dataUrl };
  },

  getPosts: async (params: { gameId?: string; q?: string; sort?: 'latest' | 'trending'; authorId?: string }) => {
    const db = getDb();
    const viewer = getActiveUser(db);
    let items = [...db.posts];
    if (params.gameId && params.gameId !== 'all') {
      items = items.filter((p) => p.gameId === params.gameId);
    }
    if (params.authorId) {
      items = items.filter((p) => p.authorId === params.authorId);
    }
    if (params.q?.trim()) {
      const q = params.q.trim().toLowerCase().replace(/^#/, '');
      items = items.filter((p) => {
        const game = db.games.find((g) => g.id === p.gameId);
        const author = db.users.find((u) => u.id === p.authorId);
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.hashtags.some((h) => h.toLowerCase().includes(q)) ||
          (game?.name.toLowerCase().includes(q) ?? false) ||
          (game?.nameAr.toLowerCase().includes(q) ?? false) ||
          (author?.displayName.toLowerCase().includes(q) ?? false) ||
          (author?.username.toLowerCase().includes(q) ?? false)
        );
      });
    }
    const mapped = items
      .map((p) => buildPostDto(db, p, viewer?.id))
      .filter((p): p is PostItem => p !== null);
    if (params.sort === 'trending') {
      mapped.sort((a, b) => b.likesCount * 4 + b.savesCount * 5 + b.viewsCount * 0.05 - (a.likesCount * 4 + a.savesCount * 5 + a.viewsCount * 0.05));
    } else {
      mapped.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return { posts: mapped };
  },

  getPostDetail: async (id: string) => {
    const db = getDb();
    const viewer = getActiveUser(db);
    const post = db.posts.find((p) => p.id === id);
    if (!post) throw new Error('Post not found.');
    post.viewsCount += 1;
    saveDb(db);
    const dto = buildPostDto(db, post, viewer?.id);
    if (!dto) throw new Error('Post not found.');
    const comments: CommentItem[] = db.comments
      .filter((c) => c.postId === id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => {
        const author = db.users.find((u) => u.id === c.authorId);
        if (!author) return null;
        return { ...c, author: buildPublicUser(db, author, viewer?.id) };
      })
      .filter((c): c is CommentItem => c !== null);
    return { post: dto, comments };
  },

  createPost: async (body: {
    gameId: string;
    title: string;
    description: string;
    imageUrl: string;
    aspectRatio: number;
    hashtags: string[];
  }) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const now = new Date().toISOString();
    const post: LocalPost = {
      id: createId('post'),
      authorId: me.id,
      gameId: body.gameId,
      title: body.title.trim(),
      description: body.description.trim(),
      imageUrl: body.imageUrl,
      aspectRatio: Math.max(0.6, Math.min(1.75, body.aspectRatio || 1.2)),
      hashtags: body.hashtags.map((h) => h.replace(/^#/, '').trim()).filter(Boolean).slice(0, 10),
      viewsCount: 1,
      createdAt: now,
      updatedAt: now,
    };
    db.posts.unshift(post);
    saveDb(db);
    return { post: buildPostDto(db, post, me.id)! };
  },

  updatePost: async (
    id: string,
    body: { gameId?: string; title?: string; description?: string; hashtags?: string[] }
  ) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const post = db.posts.find((p) => p.id === id);
    if (!post || post.authorId !== me.id) throw new Error('Not authorized to edit this post.');
    if (body.gameId) post.gameId = body.gameId;
    if (typeof body.title === 'string' && body.title.trim()) post.title = body.title.trim();
    if (typeof body.description === 'string') post.description = body.description.trim();
    if (Array.isArray(body.hashtags)) post.hashtags = body.hashtags.map((h) => h.replace(/^#/, '').trim()).filter(Boolean);
    post.updatedAt = new Date().toISOString();
    saveDb(db);
    return { post: buildPostDto(db, post, me.id)! };
  },

  deletePost: async (id: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const post = db.posts.find((p) => p.id === id);
    if (!post || post.authorId !== me.id) throw new Error('Not authorized to delete this post.');
    db.posts = db.posts.filter((p) => p.id !== id);
    db.comments = db.comments.filter((c) => c.postId !== id);
    db.likes = db.likes.filter((l) => l.postId !== id);
    db.saves = db.saves.filter((s) => s.postId !== id);
    saveDb(db);
    return { ok: true as const };
  },

  toggleLike: async (postId: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const post = db.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found.');
    const idx = db.likes.findIndex((l) => l.postId === postId && l.userId === me.id);
    let liked = false;
    if (idx >= 0) {
      db.likes.splice(idx, 1);
    } else {
      db.likes.push({ userId: me.id, postId, createdAt: new Date().toISOString() });
      liked = true;
      addNotification(db, { recipientId: post.authorId, actorId: me.id, type: 'like', postId });
    }
    saveDb(db);
    return { liked, likesCount: db.likes.filter((l) => l.postId === postId).length };
  },

  toggleSave: async (postId: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const post = db.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found.');
    const idx = db.saves.findIndex((s) => s.postId === postId && s.userId === me.id);
    let saved = false;
    if (idx >= 0) {
      db.saves.splice(idx, 1);
    } else {
      db.saves.push({ userId: me.id, postId, createdAt: new Date().toISOString() });
      saved = true;
      addNotification(db, { recipientId: post.authorId, actorId: me.id, type: 'save', postId });
    }
    saveDb(db);
    return { saved, savesCount: db.saves.filter((s) => s.postId === postId).length };
  },

  addComment: async (postId: string, content: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const post = db.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found.');
    const comment: LocalComment = {
      id: createId('c'),
      postId,
      authorId: me.id,
      content: content.trim().slice(0, 600),
      createdAt: new Date().toISOString(),
    };
    db.comments.push(comment);
    addNotification(db, {
      recipientId: post.authorId,
      actorId: me.id,
      type: 'comment',
      postId,
      commentPreview: comment.content,
    });
    saveDb(db);
    return {
      comment: { ...comment, author: buildPublicUser(db, me, me.id) },
      commentsCount: db.comments.filter((c) => c.postId === postId).length,
    };
  },

  deleteComment: async (commentId: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const c = db.comments.find((item) => item.id === commentId);
    if (!c) throw new Error('Comment not found.');
    const post = db.posts.find((p) => p.id === c.postId);
    if (c.authorId !== me.id && post?.authorId !== me.id) throw new Error('Not authorized.');
    db.comments = db.comments.filter((item) => item.id !== commentId);
    saveDb(db);
    return { ok: true as const, commentsCount: db.comments.filter((item) => item.postId === c.postId).length };
  },

  getNotifications: async () => {
    const db = getDb();
    const me = requireActiveUser(db);
    const notifications: NotificationItem[] = db.notifications
      .filter((n) => n.recipientId === me.id)
      .map((n) => {
        const actor = db.users.find((u) => u.id === n.actorId);
        if (!actor) return null;
        return {
          ...n,
          actor: buildPublicUser(db, actor, me.id),
        };
      })
      .filter((n): n is NotificationItem => n !== null);
    return {
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
    };
  },

  markNotificationRead: async (id: string) => {
    const db = getDb();
    const me = requireActiveUser(db);
    const item = db.notifications.find((n) => n.id === id && n.recipientId === me.id);
    if (item) item.read = true;
    saveDb(db);
    return { ok: true as const };
  },

  markAllNotificationsRead: async () => {
    const db = getDb();
    const me = requireActiveUser(db);
    db.notifications.forEach((n) => {
      if (n.recipientId === me.id) n.read = true;
    });
    saveDb(db);
    return { ok: true as const };
  },
};
