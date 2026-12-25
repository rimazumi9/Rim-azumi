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
    language: 'ar' | 'en' | 'ja' | 'fr' | 'es' | 'de' | 'pt' | 'ko' | 'zh' | 'tr' | 'ru' | 'hi';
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

export const OFFICIAL_GAME_ICONS: Record<string, string> = {
  minecraft: '/src/assets/game-icons/minecraft.png',
  'free-fire': '/src/assets/game-icons/free-fire.png',
  'pubg-mobile': '/src/assets/game-icons/pubg-mobile.png',
  'genshin-impact': '/src/assets/game-icons/genshin-impact.png',
  roblox: '/src/assets/game-icons/roblox.png',
  fortnite: '/src/assets/game-icons/fortnite.png',
  'call-of-duty': '/src/assets/game-icons/call-of-duty.jpg',
};

const DEMO_EMAIL_SUFFIX = '@creators.rimazumi.local';

function isDemoUser(user: StoredUser): boolean {
  return (
    user.email.toLowerCase().endsWith(DEMO_EMAIL_SUFFIX) ||
    user.id === 'creator_luna' ||
    user.id === 'creator_reem' ||
    user.id === 'creator_omar' ||
    user.id === 'creator_sara'
  );
}

function createSeedDatabase(): DatabaseSchema {
  const baseDate = '2026-01-01T00:00:00.000Z';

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
      coverUrl: OFFICIAL_GAME_ICONS.minecraft,
      accentFrom: '#7CC6FE',
      accentTo: '#F6B8CC',
      createdBy: 'system',
      createdAt: baseDate,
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
      coverUrl: OFFICIAL_GAME_ICONS['free-fire'],
      accentFrom: '#F59BB8',
      accentTo: '#79B8F3',
      createdBy: 'system',
      createdAt: baseDate,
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
      coverUrl: OFFICIAL_GAME_ICONS['pubg-mobile'],
      accentFrom: '#94B8E8',
      accentTo: '#E8C5B0',
      createdBy: 'system',
      createdAt: baseDate,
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
      coverUrl: OFFICIAL_GAME_ICONS['genshin-impact'],
      accentFrom: '#6EB5FF',
      accentTo: '#FFD1E1',
      createdBy: 'system',
      createdAt: baseDate,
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
      coverUrl: OFFICIAL_GAME_ICONS.roblox,
      accentFrom: '#89CFF0',
      accentTo: '#F7C6D9',
      createdBy: 'system',
      createdAt: baseDate,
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
      coverUrl: OFFICIAL_GAME_ICONS.fortnite,
      accentFrom: '#49B8F6',
      accentTo: '#F9A9BA',
      createdBy: 'system',
      createdAt: baseDate,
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
      coverUrl: OFFICIAL_GAME_ICONS['call-of-duty'],
      accentFrom: '#8FA3C8',
      accentTo: '#C7D3E8',
      createdBy: 'system',
      createdAt: baseDate,
    },
  ];

  return {
    version: 2,
    users: [],
    sessions: [],
    games,
    posts: [],
    comments: [],
    likes: [],
    saves: [],
    follows: [],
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

        // Safely strip demo creator accounts and their seeded records while preserving all real user data
        const demoUserIds = new Set(parsed.users.filter(isDemoUser).map((u) => u.id));
        if (demoUserIds.size > 0) {
          parsed.users = parsed.users.filter((u) => !demoUserIds.has(u.id));
          const removedPostIds = new Set(parsed.posts.filter((p) => demoUserIds.has(p.authorId)).map((p) => p.id));
          parsed.posts = parsed.posts.filter((p) => !demoUserIds.has(p.authorId));
          parsed.comments = (parsed.comments || []).filter(
            (c) => !demoUserIds.has(c.authorId) && !removedPostIds.has(c.postId)
          );
          parsed.likes = (parsed.likes || []).filter(
            (l) => !demoUserIds.has(l.userId) && !removedPostIds.has(l.postId)
          );
          parsed.saves = (parsed.saves || []).filter(
            (s) => !demoUserIds.has(s.userId) && !removedPostIds.has(s.postId)
          );
          parsed.follows = (parsed.follows || []).filter(
            (f) => !demoUserIds.has(f.followerId) && !demoUserIds.has(f.followingId)
          );
          parsed.notifications = (parsed.notifications || []).filter(
            (n) =>
              !demoUserIds.has(n.recipientId) &&
              !demoUserIds.has(n.actorId) &&
              (!n.postId || !removedPostIds.has(n.postId))
          );
          migrated = true;
        }

        // Remove any lingering orphan posts pointing to deleted bundled demo images
        const beforePosts = parsed.posts.length;
        parsed.posts = parsed.posts.filter((p) => !p.imageUrl?.startsWith('/src/assets/images/'));
        if (parsed.posts.length !== beforePosts) migrated = true;

        // Upgrade built-in games to official Google Play icons
        for (const g of parsed.games) {
          const officialIcon = OFFICIAL_GAME_ICONS[g.id] || OFFICIAL_GAME_ICONS[g.slug];
          if (officialIcon && g.coverUrl !== officialIcon) {
            g.coverUrl = officialIcon;
            migrated = true;
          }
          if (demoUserIds.has(g.createdBy)) {
            g.createdBy = 'system';
            migrated = true;
          }
        }

        // Ensure all built-in games exist
        const seedGames = createSeedDatabase().games;
        for (const sg of seedGames) {
          if (!parsed.games.some((g) => g.id === sg.id)) {
            parsed.games.push(sg);
            migrated = true;
          }
        }

        if ((parsed.version || 1) < 2) {
          parsed.version = 2;
          migrated = true;
        }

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
