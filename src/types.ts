export type Language =
  | 'ar'
  | 'en'
  | 'ja'
  | 'fr'
  | 'es'
  | 'de'
  | 'pt'
  | 'ko'
  | 'zh'
  | 'tr'
  | 'ru'
  | 'hi';

export interface LanguageOption {
  code: Language;
  nativeName: string;
  englishName: string;
  dir: 'rtl' | 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', dir: 'ltr' },
  { code: 'zh', nativeName: '中文', englishName: 'Chinese', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
];

export type FeedMode = 'forYou' | 'following' | 'explore';
export type ThemeMode = 'light' | 'dark';
export type GlassIntensity = 'subtle' | 'standard' | 'rich';

export interface NotificationSettings {
  likes: boolean;
  comments: boolean;
  follows: boolean;
}

export interface PrivacySettings {
  privateSaves: boolean;
  showActivity: boolean;
}

export interface UserSettings {
  language: Language;
  theme: ThemeMode;
  glassIntensity: GlassIntensity;
  notifications: NotificationSettings;
  privacy: PrivacySettings;
}

export interface PublicUser {
  id: string;
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  provider: 'email' | 'google' | 'facebook' | 'x';
  createdAt: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowing?: boolean;
  isPrivateSaves?: boolean;
}

export interface CurrentUser extends PublicUser {
  email: string;
  settings: UserSettings;
  unreadNotificationsCount: number;
}

export interface GameCategory {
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
  postsCount: number;
  createdBy: string;
  createdAt: string;
}

export interface PostItem {
  id: string;
  authorId: string;
  gameId: string;
  title: string;
  description: string;
  imageUrl: string;
  aspectRatio: number; // height / width ratio for clean masonry reservations
  hashtags: string[];
  likesCount: number;
  savesCount: number;
  commentsCount: number;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
  author: PublicUser;
  game: GameCategory;
  likedByMe: boolean;
  savedByMe: boolean;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
  author: PublicUser;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  type: 'like' | 'save' | 'comment' | 'follow';
  postId?: string;
  commentPreview?: string;
  read: boolean;
  createdAt: string;
  actor: PublicUser;
  postTitle?: string;
  postImageUrl?: string;
}

export interface OAuthProviderStatus {
  google: boolean;
  facebook: boolean;
  x: boolean;
  callbackUrl: string;
}

export type TabId = 'home' | 'explore' | 'notifications' | 'profile';
