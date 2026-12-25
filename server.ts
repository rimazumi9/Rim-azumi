import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  getDb,
  saveDb,
  hashPassword,
  verifyPassword,
  createId,
  slugifyGameId,
  sanitizeUsername,
  UPLOADS_DIR,
  type StoredUser,
  type StoredGame,
  type StoredPost,
} from './server/db';
import {
  requireAuth,
  optionalAuth,
  createSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  buildOAuthAuthUrl,
  getOAuthProvidersStatus,
  handleOAuthCallback,
  verifyCsrfForCookieMutation,
  type AuthedRequest,
  type OAuthProvider,
} from './server/auth';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '30mb' }));

// Initialize DB immediately
getDb();

const ALLOWED_IMAGE_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function detectImageTypeFromBuffer(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  const gifSig = buf.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') return 'image/gif';
  return null;
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/game-icons/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildPublicUser(user: StoredUser, viewerId?: string) {
  const db = getDb();
  const followersCount = db.follows.filter((f) => f.followingId === user.id).length;
  const followingCount = db.follows.filter((f) => f.followerId === user.id).length;
  const postsCount = db.posts.filter((p) => p.authorId === user.id).length;
  const isFollowing = viewerId ? db.follows.some((f) => f.followerId === viewerId && f.followingId === user.id) : false;
  return {
    id: user.id,
    displayName: user.displayName,
    username: user.username,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    provider: user.provider,
    createdAt: user.createdAt,
    followersCount,
    followingCount,
    postsCount,
    isFollowing,
    isPrivateSaves: user.settings.privacy.privateSaves,
  };
}

function buildCurrentUser(user: StoredUser) {
  const db = getDb();
  const unreadNotificationsCount = db.notifications.filter((n) => n.recipientId === user.id && !n.read).length;
  return {
    ...buildPublicUser(user, user.id),
    email: user.email,
    settings: user.settings,
    unreadNotificationsCount,
  };
}

function buildGameDto(game: StoredGame) {
  const db = getDb();
  const postsCount = db.posts.filter((p) => p.gameId === game.id).length;
  return {
    ...game,
    postsCount,
  };
}

function buildPostDto(post: StoredPost, viewerId?: string) {
  const db = getDb();
  const author = db.users.find((u) => u.id === post.authorId);
  const game = db.games.find((g) => g.id === post.gameId);
  const likesCount = db.likes.filter((l) => l.postId === post.id).length;
  const savesCount = db.saves.filter((s) => s.postId === post.id).length;
  const commentsCount = db.comments.filter((c) => c.postId === post.id).length;
  const likedByMe = viewerId ? db.likes.some((l) => l.postId === post.id && l.userId === viewerId) : false;
  const savedByMe = viewerId ? db.saves.some((s) => s.postId === post.id && s.userId === viewerId) : false;
  if (!author || !game) return null;
  return {
    ...post,
    likesCount,
    savesCount,
    commentsCount,
    likedByMe,
    savedByMe,
    author: buildPublicUser(author, viewerId),
    game: buildGameDto(game),
  };
}

function createNotification(params: {
  recipientId: string;
  actorId: string;
  type: 'like' | 'save' | 'comment' | 'follow';
  postId?: string;
  commentPreview?: string;
}) {
  if (params.recipientId === params.actorId) return;
  const db = getDb();
  const recipient = db.users.find((u) => u.id === params.recipientId);
  if (!recipient) return;
  if (params.type === 'like' && !recipient.settings.notifications.likes) return;
  if (params.type === 'save' && !recipient.settings.notifications.likes) return;
  if (params.type === 'comment' && !recipient.settings.notifications.comments) return;
  if (params.type === 'follow' && !recipient.settings.notifications.follows) return;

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
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
}

// Serve uploaded images safely with path confinement
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(filename)) {
    res.status(400).end();
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

// Upload image endpoint (authenticated)
app.post('/api/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Invalid image format. Allowed: JPEG, PNG, WEBP, GIF.' });
    return;
  }
  const declaredMime = match[1];
  const base64Body = match[2];
  const buf = Buffer.from(base64Body, 'base64');
  if (buf.length === 0 || buf.length > 20 * 1024 * 1024) {
    res.status(400).json({ error: 'Image size must be between 1 byte and 20 MB.' });
    return;
  }
  const detectedMime = detectImageTypeFromBuffer(buf);
  if (!detectedMime || !ALLOWED_IMAGE_EXT[detectedMime] || detectedMime !== declaredMime) {
    res.status(400).json({ error: 'Uploaded file does not match a valid image header.' });
    return;
  }
  const ext = ALLOWED_IMAGE_EXT[detectedMime];
  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(targetPath, buf);
  res.status(201).json({ url: `/uploads/${filename}` });
});

// --- Auth & OAuth ---
app.get('/api/auth/providers', (_req: Request, res: Response) => {
  res.json(getOAuthProvidersStatus());
});

app.get('/api/auth/oauth/:provider/url', (req: Request, res: Response) => {
  const provider = req.params.provider as OAuthProvider;
  if (provider !== 'google' && provider !== 'facebook' && provider !== 'x') {
    res.status(400).json({ error: 'Unsupported OAuth provider' });
    return;
  }
  const result = buildOAuthAuthUrl(provider, res);
  if (result.error === 'PROVIDER_NOT_CONFIGURED') {
    res.status(501).json({
      error: 'PROVIDER_NOT_CONFIGURED',
      provider,
      callbackUrl: getOAuthProvidersStatus().callbackUrl,
    });
    return;
  }
  res.json({ url: result.url });
});

app.get(['/auth/callback', '/auth/callback/'], (req: Request, res: Response) => {
  void handleOAuthCallback(req, res);
});

app.get('/api/auth/me', optionalAuth, (req: AuthedRequest, res: Response) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: buildCurrentUser(req.user) });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (displayName.length < 2 || displayName.length > 48) {
    res.status(400).json({ error: 'Display name must be between 2 and 48 characters.' });
    return;
  }

  const db = getDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let baseUsername = sanitizeUsername(rawUsername || email.split('@')[0] || 'player');
  let candidate = baseUsername;
  let suffix = 1;
  while (db.users.some((u) => u.username.toLowerCase() === candidate.toLowerCase())) {
    candidate = `${baseUsername.slice(0, 18)}${suffix++}`;
  }

  const user: StoredUser = {
    id: createId('usr'),
    email,
    passwordHash: hashPassword(password),
    provider: 'email',
    displayName,
    username: candidate,
    bio: '',
    avatarUrl: '',
    createdAt: new Date().toISOString(),
    settings: {
      language: 'ar',
      theme: 'light',
      glassIntensity: 'standard',
      notifications: { likes: true, comments: true, follows: true },
      privacy: { privateSaves: false, showActivity: true },
    },
  };
  db.users.push(user);
  saveDb(db);

  const token = createSession(user.id);
  setSessionCookie(res, token);
  res.status(201).json({ user: buildCurrentUser(user), token });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = createSession(user.id);
  setSessionCookie(res, token);
  res.json({ user: buildCurrentUser(user), token });
});

app.post('/api/auth/logout', optionalAuth, (req: AuthedRequest, res: Response) => {
  if (req.authFromCookie && !verifyCsrfForCookieMutation(req, res)) return;
  deleteSession(req.authToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

// --- Profile & Settings ---
app.patch('/api/users/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  if (typeof req.body?.displayName === 'string') {
    const trimmed = req.body.displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 48) {
      res.status(400).json({ error: 'Display name must be between 2 and 48 characters.' });
      return;
    }
    user.displayName = trimmed;
  }

  if (typeof req.body?.username === 'string') {
    const clean = sanitizeUsername(req.body.username);
    const taken = db.users.some((u) => u.id !== user.id && u.username.toLowerCase() === clean.toLowerCase());
    if (taken) {
      res.status(409).json({ error: 'Username is already taken.' });
      return;
    }
    user.username = clean;
  }

  if (typeof req.body?.bio === 'string') {
    user.bio = req.body.bio.trim().slice(0, 240);
  }

  if (typeof req.body?.avatarUrl === 'string') {
    if (!isSafeImageUrl(req.body.avatarUrl)) {
      res.status(400).json({ error: 'Invalid avatar URL.' });
      return;
    }
    user.avatarUrl = req.body.avatarUrl.trim();
  }

  if (req.body?.settings && typeof req.body.settings === 'object') {
    const s = req.body.settings;
    const allowedLanguages = new Set(['ar', 'en', 'ja', 'fr', 'es', 'de', 'pt', 'ko', 'zh', 'tr', 'ru', 'hi']);
    if (typeof s.language === 'string' && allowedLanguages.has(s.language)) {
      user.settings.language = s.language as StoredUser['settings']['language'];
    }
    if (s.theme === 'light' || s.theme === 'dark') user.settings.theme = s.theme;
    if (s.glassIntensity === 'subtle' || s.glassIntensity === 'standard' || s.glassIntensity === 'rich') {
      user.settings.glassIntensity = s.glassIntensity;
    }
    if (s.notifications && typeof s.notifications === 'object') {
      if (typeof s.notifications.likes === 'boolean') user.settings.notifications.likes = s.notifications.likes;
      if (typeof s.notifications.comments === 'boolean') user.settings.notifications.comments = s.notifications.comments;
      if (typeof s.notifications.follows === 'boolean') user.settings.notifications.follows = s.notifications.follows;
    }
    if (s.privacy && typeof s.privacy === 'object') {
      if (typeof s.privacy.privateSaves === 'boolean') user.settings.privacy.privateSaves = s.privacy.privateSaves;
      if (typeof s.privacy.showActivity === 'boolean') user.settings.privacy.showActivity = s.privacy.showActivity;
    }
  }

  saveDb(db);
  res.json({ user: buildCurrentUser(user) });
});

app.post('/api/users/me/password', requireAuth, (req: AuthedRequest, res: Response) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  user.passwordHash = hashPassword(newPassword);
  saveDb(db);
  res.json({ ok: true });
});

app.delete('/api/users/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const userId = req.user!.id;
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const ownedPostIds = new Set(db.posts.filter((p) => p.authorId === userId).map((p) => p.id));

  db.posts = db.posts.filter((p) => p.authorId !== userId);
  db.comments = db.comments.filter((c) => c.authorId !== userId && !ownedPostIds.has(c.postId));
  db.likes = db.likes.filter((l) => l.userId !== userId && !ownedPostIds.has(l.postId));
  db.saves = db.saves.filter((s) => s.userId !== userId && !ownedPostIds.has(s.postId));
  db.follows = db.follows.filter((f) => f.followerId !== userId && f.followingId !== userId);
  db.notifications = db.notifications.filter((n) => n.recipientId !== userId && n.actorId !== userId);
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  db.users = db.users.filter((u) => u.id !== userId);
  saveDb(db);

  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/users/suggested', optionalAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const viewerId = req.user?.id;
  const users = db.users
    .filter((u) => u.id !== viewerId)
    .map((u) => buildPublicUser(u, viewerId))
    .sort((a, b) => b.followersCount * 2 + b.postsCount - (a.followersCount * 2 + a.postsCount))
    .slice(0, 20);
  res.json({ users });
});

app.get('/api/users/:id', optionalAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const target = db.users.find((u) => u.id === req.params.id || u.username === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const viewerId = req.user?.id;
  const posts = db.posts
    .filter((p) => p.authorId === target.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((p) => buildPostDto(p, viewerId))
    .filter(Boolean);

  let savedPosts: ReturnType<typeof buildPostDto>[] = [];
  if (viewerId === target.id || !target.settings.privacy.privateSaves) {
    const savedIds = db.saves
      .filter((s) => s.userId === target.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((s) => s.postId);
    savedPosts = savedIds
      .map((id) => db.posts.find((p) => p.id === id))
      .filter((p): p is StoredPost => Boolean(p))
      .map((p) => buildPostDto(p, viewerId))
      .filter(Boolean);
  }

  let likedPosts: ReturnType<typeof buildPostDto>[] = [];
  if (viewerId === target.id || !target.settings.privacy.privateSaves) {
    const likedIds = db.likes
      .filter((l) => l.userId === target.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((l) => l.postId);
    likedPosts = likedIds
      .map((id) => db.posts.find((p) => p.id === id))
      .filter((p): p is StoredPost => Boolean(p))
      .map((p) => buildPostDto(p, viewerId))
      .filter(Boolean);
  }

  res.json({
    profile: buildPublicUser(target, viewerId),
    posts,
    savedPosts,
    likedPosts,
  });
});

app.post('/api/users/:id/follow', requireAuth, (req: AuthedRequest, res: Response) => {
  const targetId = req.params.id;
  const actorId = req.user!.id;
  if (targetId === actorId) {
    res.status(400).json({ error: 'You cannot follow yourself.' });
    return;
  }
  const db = getDb();
  const target = db.users.find((u) => u.id === targetId);
  if (!target) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const existingIdx = db.follows.findIndex((f) => f.followerId === actorId && f.followingId === targetId);
  let following = false;
  if (existingIdx >= 0) {
    db.follows.splice(existingIdx, 1);
  } else {
    db.follows.push({ followerId: actorId, followingId: targetId, createdAt: new Date().toISOString() });
    following = true;
    createNotification({ recipientId: targetId, actorId, type: 'follow' });
  }
  saveDb(db);
  res.json({
    following,
    followersCount: db.follows.filter((f) => f.followingId === targetId).length,
  });
});

// --- Games ---
app.get('/api/games', (_req: Request, res: Response) => {
  const db = getDb();
  const games = db.games.map(buildGameDto).sort((a, b) => b.postsCount - a.postsCount);
  res.json({ games });
});

app.get('/api/games/:id', (req: Request, res: Response) => {
  const db = getDb();
  const game = db.games.find((g) => g.id === req.params.id || g.slug === req.params.id);
  if (!game) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }
  res.json({ game: buildGameDto(game) });
});

app.post('/api/games', requireAuth, (req: AuthedRequest, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 48) : '';
  const nameAr = typeof req.body?.nameAr === 'string' ? req.body.nameAr.trim().slice(0, 48) : name;
  const genre = typeof req.body?.genre === 'string' ? req.body.genre.trim().slice(0, 32) : 'Gaming';
  const genreAr = typeof req.body?.genreAr === 'string' ? req.body.genreAr.trim().slice(0, 32) : genre;
  const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 200) : '';
  const descriptionAr =
    typeof req.body?.descriptionAr === 'string' ? req.body.descriptionAr.trim().slice(0, 200) : description;
  const coverUrl = typeof req.body?.coverUrl === 'string' ? req.body.coverUrl.trim() : '';
  const accentFrom =
    typeof req.body?.accentFrom === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.accentFrom)
      ? req.body.accentFrom
      : '#7CC6FE';
  const accentTo =
    typeof req.body?.accentTo === 'string' && /^#[0-9a-fA-F]{6}$/.test(req.body.accentTo)
      ? req.body.accentTo
      : '#F6B8CC';

  if (name.length < 2) {
    res.status(400).json({ error: 'Game name must be at least 2 characters.' });
    return;
  }
  if (!isSafeImageUrl(coverUrl)) {
    res.status(400).json({ error: 'Invalid cover URL.' });
    return;
  }

  const db = getDb();
  const slug = slugifyGameId(name);
  if (db.games.some((g) => g.slug === slug || g.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: 'A game section with this name already exists.' });
    return;
  }

  const game: StoredGame = {
    id: slug,
    slug,
    name,
    nameAr: nameAr || name,
    genre,
    genreAr: genreAr || genre,
    description: description || `Dedicated screenshots and moments for ${name}.`,
    descriptionAr: descriptionAr || `قسم مستقل للقطات وصور لعبة ${nameAr || name}.`,
    coverUrl,
    accentFrom,
    accentTo,
    createdBy: req.user!.id,
    createdAt: new Date().toISOString(),
  };

  db.games.push(game);
  saveDb(db);
  res.status(201).json({ game: buildGameDto(game) });
});

// --- Posts ---
app.get('/api/posts', optionalAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const viewerId = req.user?.id;
  const gameId = typeof req.query.gameId === 'string' ? req.query.gameId.trim() : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const sort = req.query.sort === 'trending' ? 'trending' : 'latest';
  const authorId = typeof req.query.authorId === 'string' ? req.query.authorId.trim() : '';
  const feed = typeof req.query.feed === 'string' ? req.query.feed.trim() : 'forYou';

  let list = [...db.posts];
  if (feed === 'following') {
    if (!viewerId) {
      res.json({ posts: [] });
      return;
    }
    const followingIds = new Set(db.follows.filter((f) => f.followerId === viewerId).map((f) => f.followingId));
    list = list.filter((p) => followingIds.has(p.authorId));
  }
  if (gameId && gameId !== 'all') {
    list = list.filter((p) => p.gameId === gameId);
  }
  if (authorId) {
    list = list.filter((p) => p.authorId === authorId);
  }
  if (search) {
    list = list.filter((p) => {
      const game = db.games.find((g) => g.id === p.gameId);
      const author = db.users.find((u) => u.id === p.authorId);
      const haystack = [
        p.title,
        p.description,
        p.hashtags.join(' '),
        game?.name || '',
        game?.nameAr || '',
        author?.displayName || '',
        author?.username || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(search);
    });
  }

  const enriched = list.map((p) => buildPostDto(p, viewerId)).filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (sort === 'trending') {
    enriched.sort((a, b) => {
      const scoreA = a.likesCount * 4 + a.savesCount * 5 + a.commentsCount * 3 + a.viewsCount * 0.02;
      const scoreB = b.likesCount * 4 + b.savesCount * 5 + b.commentsCount * 3 + b.viewsCount * 0.02;
      return scoreB - scoreA;
    });
  } else {
    enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  res.json({ posts: enriched });
});

app.get('/api/posts/:id', optionalAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  post.viewsCount += 1;
  saveDb(db);
  const viewerId = req.user?.id;
  const comments = db.comments
    .filter((c) => c.postId === post.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((c) => {
      const author = db.users.find((u) => u.id === c.authorId);
      if (!author) return null;
      return {
        ...c,
        author: buildPublicUser(author, viewerId),
      };
    })
    .filter(Boolean);

  res.json({
    post: buildPostDto(post, viewerId),
    comments,
  });
});

app.post('/api/posts', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const gameId = typeof req.body?.gameId === 'string' ? req.body.gameId.trim() : '';
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 600) : '';
  const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  const rawRatio = Number(req.body?.aspectRatio);
  const aspectRatio = Number.isFinite(rawRatio) ? Math.max(0.55, Math.min(1.85, rawRatio)) : 1.2;
  const rawTags: unknown[] = Array.isArray(req.body?.hashtags) ? req.body.hashtags : [];
  const hashtags = rawTags
    .filter((t): t is string => typeof t === 'string')
    .map((t: string) => t.replace(/^#+/, '').trim().slice(0, 28))
    .filter(Boolean)
    .slice(0, 10);

  if (!db.games.some((g) => g.id === gameId)) {
    res.status(400).json({ error: 'Please select a valid game section.' });
    return;
  }
  if (title.length < 2) {
    res.status(400).json({ error: 'Title must be at least 2 characters.' });
    return;
  }
  if (!imageUrl || !isSafeImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Please upload a valid screenshot image.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const post: StoredPost = {
    id: createId('post'),
    authorId: req.user!.id,
    gameId,
    title,
    description,
    imageUrl,
    aspectRatio,
    hashtags,
    viewsCount: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.posts.unshift(post);
  saveDb(db);

  res.status(201).json({ post: buildPostDto(post, req.user!.id) });
});

app.patch('/api/posts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  if (post.authorId !== req.user!.id) {
    res.status(403).json({ error: 'Only the author can edit this post.' });
    return;
  }

  if (typeof req.body?.title === 'string') {
    const t = req.body.title.trim().slice(0, 100);
    if (t.length < 2) {
      res.status(400).json({ error: 'Title must be at least 2 characters.' });
      return;
    }
    post.title = t;
  }
  if (typeof req.body?.description === 'string') {
    post.description = req.body.description.trim().slice(0, 600);
  }
  if (typeof req.body?.gameId === 'string') {
    const gId = req.body.gameId.trim();
    if (!db.games.some((g) => g.id === gId)) {
      res.status(400).json({ error: 'Selected game section does not exist.' });
      return;
    }
    post.gameId = gId;
  }
  if (Array.isArray(req.body?.hashtags)) {
    const incomingTags: unknown[] = req.body.hashtags;
    post.hashtags = incomingTags
      .filter((t): t is string => typeof t === 'string')
      .map((t: string) => t.replace(/^#+/, '').trim().slice(0, 28))
      .filter(Boolean)
      .slice(0, 10);
  }
  post.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ post: buildPostDto(post, req.user!.id) });
});

app.delete('/api/posts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const idx = db.posts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  const post = db.posts[idx];
  if (post.authorId !== req.user!.id) {
    res.status(403).json({ error: 'Only the author can delete this post.' });
    return;
  }
  db.posts.splice(idx, 1);
  db.comments = db.comments.filter((c) => c.postId !== post.id);
  db.likes = db.likes.filter((l) => l.postId !== post.id);
  db.saves = db.saves.filter((s) => s.postId !== post.id);
  db.notifications = db.notifications.filter((n) => n.postId !== post.id);
  saveDb(db);
  res.json({ ok: true });
});

// Likes & Saves
app.post('/api/posts/:id/like', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  const userId = req.user!.id;
  const idx = db.likes.findIndex((l) => l.postId === post.id && l.userId === userId);
  let liked = false;
  if (idx >= 0) {
    db.likes.splice(idx, 1);
  } else {
    db.likes.push({ userId, postId: post.id, createdAt: new Date().toISOString() });
    liked = true;
    createNotification({ recipientId: post.authorId, actorId: userId, type: 'like', postId: post.id });
  }
  saveDb(db);
  res.json({
    liked,
    likesCount: db.likes.filter((l) => l.postId === post.id).length,
  });
});

app.post('/api/posts/:id/save', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  const userId = req.user!.id;
  const idx = db.saves.findIndex((s) => s.postId === post.id && s.userId === userId);
  let saved = false;
  if (idx >= 0) {
    db.saves.splice(idx, 1);
  } else {
    db.saves.push({ userId, postId: post.id, createdAt: new Date().toISOString() });
    saved = true;
    createNotification({ recipientId: post.authorId, actorId: userId, type: 'save', postId: post.id });
  }
  saveDb(db);
  res.json({
    saved,
    savesCount: db.saves.filter((s) => s.postId === post.id).length,
  });
});

// Comments
app.post('/api/posts/:id/comments', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 400) : '';
  if (!content) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }
  const comment = {
    id: createId('cmt'),
    postId: post.id,
    authorId: req.user!.id,
    content,
    createdAt: new Date().toISOString(),
  };
  db.comments.push(comment);
  createNotification({
    recipientId: post.authorId,
    actorId: req.user!.id,
    type: 'comment',
    postId: post.id,
    commentPreview: content,
  });
  saveDb(db);
  res.status(201).json({
    comment: {
      ...comment,
      author: buildPublicUser(req.user!, req.user!.id),
    },
    commentsCount: db.comments.filter((c) => c.postId === post.id).length,
  });
});

app.delete('/api/comments/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const idx = db.comments.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  const comment = db.comments[idx];
  const post = db.posts.find((p) => p.id === comment.postId);
  if (comment.authorId !== req.user!.id && post?.authorId !== req.user!.id) {
    res.status(403).json({ error: 'Not allowed to delete this comment.' });
    return;
  }
  db.comments.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true, commentsCount: db.comments.filter((c) => c.postId === comment.postId).length });
});

// Notifications
app.get('/api/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const userId = req.user!.id;
  const items = db.notifications
    .filter((n) => n.recipientId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 80)
    .map((n) => {
      const actor = db.users.find((u) => u.id === n.actorId);
      if (!actor) return null;
      const post = n.postId ? db.posts.find((p) => p.id === n.postId) : undefined;
      return {
        ...n,
        actor: buildPublicUser(actor, userId),
        postTitle: post?.title,
        postImageUrl: post?.imageUrl,
      };
    })
    .filter(Boolean);
  res.json({
    notifications: items,
    unreadCount: db.notifications.filter((n) => n.recipientId === userId && !n.read).length,
  });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const userId = req.user!.id;
  for (const n of db.notifications) {
    if (n.recipientId === userId) n.read = true;
  }
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
  const db = getDb();
  const userId = req.user!.id;
  const notif = db.notifications.find((n) => n.id === req.params.id && n.recipientId === userId);
  if (!notif) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  notif.read = true;
  saveDb(db);
  res.json({ ok: true });
});

// Mount Vite in dev, static dist in prod
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RIM AZUMI server listening on http://localhost:${port}`);
  });
}

void startServer();
