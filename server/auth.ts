import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, saveDb, hashToken, createId, sanitizeUsername, type StoredUser } from './db';

export const SESSION_COOKIE_NAME = 'rim_azumi_session';
export const OAUTH_NONCE_COOKIE_NAME = 'rim_azumi_oauth_nonce';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export type OAuthProvider = 'google' | 'facebook' | 'x';

interface PendingOAuthState {
  provider: OAuthProvider;
  nonceHash: string;
  codeVerifier?: string;
  expiresAt: number;
}

const globalForOAuth = globalThis as typeof globalThis & {
  __rimAzumiOAuthStates?: Map<string, PendingOAuthState>;
};

const oauthStates = globalForOAuth.__rimAzumiOAuthStates ?? new Map<string, PendingOAuthState>();
globalForOAuth.__rimAzumiOAuthStates = oauthStates;

function pruneOAuthStates() {
  const now = Date.now();
  for (const [k, v] of oauthStates.entries()) {
    if (v.expiresAt < now) oauthStates.delete(k);
  }
  if (oauthStates.size > 500) {
    const oldestKey = oauthStates.keys().next().value;
    if (oldestKey) oauthStates.delete(oldestKey);
  }
}

export function getAppUrl(): string {
  const raw = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (raw && raw !== 'MY_APP_URL') return raw;
  return 'http://localhost:3000';
}

export function isHttpsOrigin(url: string): boolean {
  return url.startsWith('https://');
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const value = pair.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function setSessionCookie(res: Response, token: string): void {
  const secure = isHttpsOrigin(getAppUrl());
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  const secure = isHttpsOrigin(getAppUrl());
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  });
}

export function createSession(userId: string): string {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  db.sessions.push({
    tokenHash,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: now + SESSION_TTL_MS,
  });
  saveDb(db);
  return rawToken;
}

export function deleteSession(rawToken: string | undefined): void {
  if (!rawToken) return;
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const prevLen = db.sessions.length;
  db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
  if (db.sessions.length !== prevLen) saveDb(db);
}

export function extractTokenFromRequest(req: Request): { token?: string; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) return { token: t, fromCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) return { token: cookieToken, fromCookie: true };
  return { fromCookie: false };
}

export function getAuthenticatedUser(req: Request): { user: StoredUser | null; fromCookie: boolean; token?: string } {
  const { token, fromCookie } = extractTokenFromRequest(req);
  if (!token) return { user: null, fromCookie: false };
  const db = getDb();
  const tokenHash = hashToken(token);
  const now = Date.now();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!session) return { user: null, fromCookie };
  const user = db.users.find((u) => u.id === session.userId) ?? null;
  return { user, fromCookie, token };
}

export interface AuthedRequest extends Request {
  user?: StoredUser;
  authFromCookie?: boolean;
  authToken?: string;
}

export function verifyCsrfForCookieMutation(req: Request, res: Response): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'rim-azumi') return true;
  const origin = req.headers.origin;
  const appUrl = getAppUrl();
  if (origin) {
    try {
      const originHost = new URL(origin).origin;
      const expectedOrigin = new URL(appUrl).origin;
      if (originHost === expectedOrigin) return true;
      const fwdHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
      if (fwdHost && new URL(origin).host === fwdHost) return true;
    } catch {
      res.status(403).json({ error: 'Invalid Origin header' });
      return false;
    }
  }
  res.status(403).json({ error: 'Cross-origin request rejected' });
  return false;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { user, fromCookie, token } = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (fromCookie && !verifyCsrfForCookieMutation(req, res)) {
    return;
  }
  req.user = user;
  req.authFromCookie = fromCookie;
  req.authToken = token;
  next();
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const { user, fromCookie, token } = getAuthenticatedUser(req);
  if (user) {
    req.user = user;
    req.authFromCookie = fromCookie;
    req.authToken = token;
  }
  next();
}

export function getOAuthConfig(provider: OAuthProvider) {
  if (provider === 'google') {
    return {
      clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
      clientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    };
  }
  if (provider === 'facebook') {
    return {
      clientId: (process.env.FACEBOOK_CLIENT_ID || '').trim(),
      clientSecret: (process.env.FACEBOOK_CLIENT_SECRET || '').trim(),
    };
  }
  return {
    clientId: (process.env.X_CLIENT_ID || '').trim(),
    clientSecret: (process.env.X_CLIENT_SECRET || '').trim(),
  };
}

export function getOAuthProvidersStatus() {
  const g = getOAuthConfig('google');
  const f = getOAuthConfig('facebook');
  const x = getOAuthConfig('x');
  return {
    google: Boolean(g.clientId && g.clientSecret),
    facebook: Boolean(f.clientId && f.clientSecret),
    x: Boolean(x.clientId && x.clientSecret),
    callbackUrl: `${getAppUrl()}/auth/callback`,
  };
}

function sha256Base64Url(value: string): string {
  return crypto.createHash('sha256').update(value).digest('base64url');
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function buildOAuthAuthUrl(provider: OAuthProvider, res: Response): { url?: string; error?: string } {
  const cfg = getOAuthConfig(provider);
  if (!cfg.clientId || !cfg.clientSecret) {
    return { error: 'PROVIDER_NOT_CONFIGURED' };
  }

  pruneOAuthStates();
  const state = crypto.randomBytes(24).toString('base64url');
  const nonce = crypto.randomBytes(24).toString('base64url');
  const redirectUri = `${getAppUrl()}/auth/callback`;

  const entry: PendingOAuthState = {
    provider,
    nonceHash: sha256Hex(nonce),
    expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
  };

  const secure = isHttpsOrigin(getAppUrl());
  res.cookie(OAUTH_NONCE_COOKIE_NAME, nonce, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/auth/callback',
    maxAge: OAUTH_STATE_TTL_MS,
  });

  if (provider === 'google') {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    entry.codeVerifier = codeVerifier;
    oauthStates.set(state, entry);
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: sha256Base64Url(codeVerifier),
      code_challenge_method: 'S256',
      access_type: 'online',
      prompt: 'select_account',
    });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
  }

  if (provider === 'facebook') {
    oauthStates.set(state, entry);
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public_profile,email',
      state,
    });
    return { url: `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}` };
  }

  // X (Twitter) OAuth 2.0 with PKCE
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  entry.codeVerifier = codeVerifier;
  oauthStates.set(state, entry);
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'users.read tweet.read',
    state,
    code_challenge: sha256Base64Url(codeVerifier),
    code_challenge_method: 'S256',
  });
  return { url: `https://twitter.com/i/oauth2/authorize?${params.toString()}` };
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function findOrCreateOAuthUser(profile: {
  provider: OAuthProvider;
  subject: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}): StoredUser {
  const db = getDb();
  const normalizedEmail = profile.email.trim().toLowerCase();
  let user = db.users.find(
    (u) =>
      (u.provider === profile.provider && u.providerSubject === profile.subject) ||
      (normalizedEmail && u.email.toLowerCase() === normalizedEmail)
  );
  if (user) {
    if (profile.avatarUrl && !user.avatarUrl) user.avatarUrl = profile.avatarUrl;
    saveDb(db);
    return user;
  }

  let baseUsername = sanitizeUsername(profile.displayName || normalizedEmail.split('@')[0] || 'player');
  let candidate = baseUsername;
  let suffix = 1;
  while (db.users.some((u) => u.username.toLowerCase() === candidate.toLowerCase())) {
    candidate = `${baseUsername.slice(0, 18)}${suffix++}`;
  }

  user = {
    id: createId('usr'),
    email: normalizedEmail || `${profile.provider}_${profile.subject}@oauth.rimazumi.local`,
    passwordHash: null,
    provider: profile.provider,
    providerSubject: profile.subject,
    displayName: profile.displayName.slice(0, 48) || candidate,
    username: candidate,
    bio: '',
    avatarUrl: profile.avatarUrl || '',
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
  return user;
}

export async function handleOAuthCallback(req: Request, res: Response): Promise<void> {
  const sendPopupHtml = (ok: boolean, message: string, statusCode = 200) => {
    const safeMsg = JSON.stringify(message);
    const type = ok ? 'OAUTH_AUTH_SUCCESS' : 'OAUTH_AUTH_ERROR';
    res.status(statusCode).type('html').send(`<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>RIM AZUMI Auth</title></head>
  <body style="font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f5f8ff;color:#111827;">
    <p>${ok ? 'تم تسجيل الدخول بنجاح. سيتم إغلاق هذه النافذة تلقائياً.' : 'تعذّر إكمال تسجيل الدخول. يمكنك إغلاق هذه النافذة.'}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: '${type}', message: ${safeMsg} }, window.location.origin);
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
  };

  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

  const secure = isHttpsOrigin(getAppUrl());
  const cookies = parseCookies(req.headers.cookie);
  const nonceCookie = cookies[OAUTH_NONCE_COOKIE_NAME] || '';
  res.clearCookie(OAUTH_NONCE_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/auth/callback',
  });

  if (oauthError) {
    sendPopupHtml(false, oauthError, 400);
    return;
  }
  if (!state || !code) {
    sendPopupHtml(false, 'Missing OAuth code or state', 400);
    return;
  }

  const pending = oauthStates.get(state);
  oauthStates.delete(state);
  if (!pending || pending.expiresAt < Date.now()) {
    sendPopupHtml(false, 'OAuth session expired. Please try again.', 400);
    return;
  }
  if (!nonceCookie || !timingSafeHexEqual(sha256Hex(nonceCookie), pending.nonceHash)) {
    sendPopupHtml(false, 'Invalid CSRF nonce.', 403);
    return;
  }

  const cfg = getOAuthConfig(pending.provider);
  const redirectUri = `${getAppUrl()}/auth/callback`;
  if (!cfg.clientId || !cfg.clientSecret) {
    sendPopupHtml(false, 'OAuth provider is not configured on the server.', 400);
    return;
  }

  try {
    let user: StoredUser;
    if (pending.provider === 'google') {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: pending.codeVerifier || '',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        sendPopupHtml(false, 'Google token exchange failed.', 400);
        return;
      }
      const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const profile = (await profileRes.json()) as { sub?: string; email?: string; name?: string; picture?: string };
      if (!profileRes.ok || !profile.sub) {
        sendPopupHtml(false, 'Google profile lookup failed.', 400);
        return;
      }
      user = findOrCreateOAuthUser({
        provider: 'google',
        subject: profile.sub,
        email: profile.email || '',
        displayName: profile.name || 'Google Player',
        avatarUrl: profile.picture || '',
      });
    } else if (pending.provider === 'facebook') {
      const params = new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: redirectUri,
        code,
      });
      const tokenRes = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?${params.toString()}`);
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        sendPopupHtml(false, 'Facebook token exchange failed.', 400);
        return;
      }
      const profileParams = new URLSearchParams({
        fields: 'id,name,email,picture.type(large)',
        access_token: tokenJson.access_token,
      });
      const profileRes = await fetch(`https://graph.facebook.com/v19.0/me?${profileParams.toString()}`);
      const profile = (await profileRes.json()) as {
        id?: string;
        name?: string;
        email?: string;
        picture?: { data?: { url?: string } };
      };
      if (!profileRes.ok || !profile.id) {
        sendPopupHtml(false, 'Facebook profile lookup failed.', 400);
        return;
      }
      user = findOrCreateOAuthUser({
        provider: 'facebook',
        subject: profile.id,
        email: profile.email || '',
        displayName: profile.name || 'Facebook Player',
        avatarUrl: profile.picture?.data?.url || '',
      });
    } else {
      const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
      const tokenRes = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: new URLSearchParams({
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
          code_verifier: pending.codeVerifier || '',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        sendPopupHtml(false, 'X token exchange failed.', 400);
        return;
      }
      const profileRes = await fetch('https://api.twitter.com/2/users/me?user.fields=profile_image_url,name,username', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const profileBody = (await profileRes.json()) as {
        data?: { id: string; name?: string; username?: string; profile_image_url?: string };
      };
      if (!profileRes.ok || !profileBody.data?.id) {
        sendPopupHtml(false, 'X profile lookup failed.', 400);
        return;
      }
      user = findOrCreateOAuthUser({
        provider: 'x',
        subject: profileBody.data.id,
        email: '',
        displayName: profileBody.data.name || profileBody.data.username || 'X Player',
        avatarUrl: profileBody.data.profile_image_url || '',
      });
    }

    const sessionToken = createSession(user.id);
    setSessionCookie(res, sessionToken);
    sendPopupHtml(true, 'OK', 200);
  } catch (err) {
    console.error('OAuth callback error:', err);
    sendPopupHtml(false, 'Unexpected OAuth error.', 500);
  }
}
