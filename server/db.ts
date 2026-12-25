import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string | null;
  provider: 'email' | 'google' | 'facebook' | 'x';
  providerSubject?: string;
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  createdAt: string;
  settings: {
    language: 'ar' | 'en';
    theme: 'light' | 'dark';
    glassIntensity: 'subtle' | 'standard' | 'rich';
    notifications: {
      likes: boolean;
      comments: boolean;
      follows: boolean;
    };
    privacy: {
      privateSaves: boolean;
      showActivity: boolean;
    };
  };
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: number;
}

export interface StoredGame {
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

export interface StoredPost {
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

export interface StoredComment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface StoredLike {
  userId: string;
  postId: string;
  createdAt: string;
}

export interface StoredSave {
  userId: string;
  postId: string;
  createdAt: string;
}

export interface StoredFollow {
  followerId: string;
  followingId: string;
  createdAt: string;
}

export interface StoredNotification {
  id: string;
  recipientId: string;
  actorId: string;
  type: 'like' | 'save' | 'comment' | 'follow';
  postId?: string;
  commentPreview?: string;
  read: boolean;
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  users: StoredUser[];
  sessions: StoredSession[];
  games: StoredGame[];
  posts: StoredPost[];
  comments: StoredComment[];
  likes: StoredLike[];
  saves: StoredSave[];
  follows: StoredFollow[];
  notifications: StoredNotification[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'rim-azumi-db.json');

const SEED_IMAGES = {
  minecraft: '/src/assets/images/game_minecraft_castle_1798194856595.webp',
  genshin: '/src/assets/images/game_genshin_horizon_1798194856404.webp',
  pubg: '/src/assets/images/game_pubg_squad_1798194859270.webp',
  fortnite: '/src/assets/images/game_fortnite_island_1798194860160.webp',
  roblox: '/src/assets/images/game_roblox_city_1798194858873.webp',
  freefire: '/src/assets/images/game_freefire_rooftop_1798194859220.webp',
};

function createSeedDatabase(): DatabaseSchema {
  const now = Date.now();
  const isoAgo = (hours: number) => new Date(now - hours * 3600_000).toISOString();

  const users: StoredUser[] = [
    {
      id: 'creator_luna',
      email: 'luna@creators.rimazumi.local',
      passwordHash: null,
      provider: 'email',
      displayName: 'لونا الكعبي',
      username: 'luna_builds',
      bio: 'معمارية عوالم Minecraft ومصوّرة لقطات الألعاب الهادئة.',
      avatarUrl: '',
      createdAt: isoAgo(720),
      settings: {
        language: 'ar',
        theme: 'light',
        glassIntensity: 'standard',
        notifications: { likes: true, comments: true, follows: true },
        privacy: { privateSaves: false, showActivity: true },
      },
    },
    {
      id: 'creator_reem',
      email: 'reem@creators.rimazumi.local',
      passwordHash: null,
      provider: 'email',
      displayName: 'ريم الزهراني',
      username: 'azumi_shots',
      bio: 'ألتقط أجمل اللحظات والمناظر السينمائية في Genshin Impact وFortnite.',
      avatarUrl: '',
      createdAt: isoAgo(680),
      settings: {
        language: 'ar',
        theme: 'light',
        glassIntensity: 'standard',
        notifications: { likes: true, comments: true, follows: true },
        privacy: { privateSaves: false, showActivity: true },
      },
    },
    {
      id: 'creator_omar',
      email: 'omar@creators.rimazumi.local',
      passwordHash: null,
      provider: 'email',
      displayName: 'عمر المنصور',
      username: 'omar_tactical',
      bio: 'محترف PUBG Mobile وFree Fire — لقطات خرائط وأجواء قتالية مميزة.',
      avatarUrl: '',
      createdAt: isoAgo(620),
      settings: {
        language: 'ar',
        theme: 'light',
        glassIntensity: 'standard',
        notifications: { likes: true, comments: true, follows: true },
        privacy: { privateSaves: false, showActivity: true },
      },
    },
    {
      id: 'creator_sara',
      email: 'sara@creators.rimazumi.local',
      passwordHash: null,
      provider: 'email',
      displayName: 'سارة العتيبي',
      username: 'sara_worlds',
      bio: 'مصممة مدن ومجسمات عصرية داخل Roblox بألوان الباستيل.',
      avatarUrl: '',
      createdAt: isoAgo(590),
      settings: {
        language: 'ar',
        theme: 'light',
        glassIntensity: 'standard',
        notifications: { likes: true, comments: true, follows: true },
        privacy: { privateSaves: false, showActivity: true },
      },
    },
  ];

  const games: StoredGame[] = [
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

  const posts: StoredPost[] = [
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

  const comments: StoredComment[] = [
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
  ];

  const likes: StoredLike[] = [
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
  ];

  const saves: StoredSave[] = [
    { userId: 'creator_luna', postId: 'post_gi_vista', createdAt: isoAgo(7) },
    { userId: 'creator_reem', postId: 'post_mc_citadel', createdAt: isoAgo(4) },
    { userId: 'creator_sara', postId: 'post_fn_lagoon', createdAt: isoAgo(12) },
  ];

  const follows: StoredFollow[] = [
    { followerId: 'creator_reem', followingId: 'creator_luna', createdAt: isoAgo(300) },
    { followerId: 'creator_sara', followingId: 'creator_luna', createdAt: isoAgo(280) },
    { followerId: 'creator_luna', followingId: 'creator_reem', createdAt: isoAgo(260) },
    { followerId: 'creator_omar', followingId: 'creator_reem', createdAt: isoAgo(220) },
    { followerId: 'creator_reem', followingId: 'creator_sara', createdAt: isoAgo(190) },
  ];

  return {
    version: 1,
    users,
    sessions: [],
    games,
    posts,
    comments,
    likes,
    saves,
    follows,
    notifications: [],
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.posts) && Array.isArray(parsed.games)) {
        let migrated = false;
        const toWebp = (u: string) => {
          if (u.startsWith('/src/assets/images/') && u.endsWith('.jpg')) {
            migrated = true;
            return u.replace(/\.jpg$/, '.webp');
          }
          return u;
        };
        for (const g of parsed.games) g.coverUrl = toWebp(g.coverUrl || '');
        for (const p of parsed.posts) p.imageUrl = toWebp(p.imageUrl || '');
        cachedDb = parsed;
        if (migrated) saveDb(cachedDb);
        return cachedDb;
      }
    } catch (err) {
      console.error('Failed to read DB file, recreating:', err);
    }
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema = getDb()): void {
  ensureDirs();
  const tmpPath = `${DB_PATH}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function slugifyGameId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (base.length >= 2) return base.slice(0, 40);
  return `game-${crypto.randomBytes(4).toString('hex')}`;
}

export function sanitizeUsername(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
  return cleaned.length >= 3 ? cleaned : `player_${crypto.randomBytes(3).toString('hex')}`;
}
