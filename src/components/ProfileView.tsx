import { useState } from 'react';
import { Settings, User as UserIcon, Lock, ArrowRight, ArrowLeft, BadgeCheck, Heart } from 'lucide-react';
import { getTranslations } from '../i18n';
import type { CurrentUser, Language, PostItem, PublicUser } from '../types';
import { Avatar } from './Avatar';
import { MasonryPostCard } from './MasonryPostCard';

interface ProfileViewProps {
  lang: Language;
  currentUser: CurrentUser | null;
  profile: PublicUser | null;
  posts: PostItem[];
  savedPosts: PostItem[];
  likedPosts: PostItem[];
  loading: boolean;
  isViewingOther: boolean;
  onBackToOwn: () => void;
  onRequireAuth: () => void;
  onOpenSettings: () => void;
  onToggleFollow: (userId: string) => void;
  onOpenPost: (post: PostItem) => void;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onSelectGame: (gameId: string) => void;
  onSelectAuthor: (userId: string) => void;
}

export function ProfileView({
  lang,
  currentUser,
  profile,
  posts,
  savedPosts,
  likedPosts,
  loading,
  isViewingOther,
  onBackToOwn,
  onRequireAuth,
  onOpenSettings,
  onToggleFollow,
  onOpenPost,
  onToggleLike,
  onToggleSave,
  onSelectGame,
  onSelectAuthor,
}: ProfileViewProps) {
  const t = getTranslations(lang);
  const [tab, setTab] = useState<'posts' | 'saved' | 'liked'>('posts');

  if (!isViewingOther && !currentUser) {
    return (
      <section className="animate-page-enter space-y-5">
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={onBackToOwn}
            aria-label={t.back}
            className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-[#2b2042] dark:text-white"
          >
            {lang === 'ar' ? <ArrowRight className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-[#2b2042] dark:text-white"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>

        <div className="liquid-glass mx-auto mt-6 max-w-md rounded-[32px] p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#f472b6]/25 via-[#c084fc]/25 to-[#7cc4ff]/25 text-[#9333ea] dark:text-pink-300">
            <UserIcon className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#1e1633] dark:text-white">{t.signInPromptTitle}</h2>
          <p className="mt-2 text-sm text-[#6c618a] dark:text-violet-200/80">{t.signInPromptBody}</p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onRequireAuth}
              className="liquid-btn-primary min-h-[48px] rounded-full px-6 text-sm font-bold"
            >
              {t.goSignIn}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="liquid-glass-subtle min-h-[44px] rounded-full px-6 text-sm font-semibold text-[#3f335c] dark:text-white"
            >
              {t.settings}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (loading || !profile) {
    return (
      <div className="py-16 text-center text-sm text-[#6c618a] dark:text-violet-200">{t.loading}</div>
    );
  }

  const isOwn = Boolean(currentUser && currentUser.id === profile.id);
  const activeList = tab === 'posts' ? posts : tab === 'saved' ? savedPosts : likedPosts;
  const hideOtherPrivate = !isOwn && profile.isPrivateSaves && tab !== 'posts';

  return (
    <section className="animate-page-enter mx-auto max-w-4xl space-y-5">
      {/* Top Action Strip matching reference Profile screen 8 */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBackToOwn}
          aria-label={t.back}
          className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-[#2b2042] dark:text-white transition-transform active:scale-95"
        >
          {lang === 'ar' ? <ArrowRight className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
        </button>

        {isOwn ? (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-[#2b2042] dark:text-white transition-transform active:scale-95"
          >
            <Settings className="h-5 w-5" />
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* Centered Reference Profile Header */}
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <div className="avatar-ring-gradient rounded-full shadow-[0_14px_34px_rgba(240,79,166,0.24)]">
            <Avatar
              src={profile.avatarUrl}
              name={profile.displayName}
              size={112}
              className="ring-[3px] ring-white dark:ring-[#18112a]"
            />
          </div>
          <span className="absolute bottom-1 end-1 flex h-7 w-7 items-center justify-center rounded-full bg-white dark:bg-[#1f1734] shadow-sm">
            <BadgeCheck className="h-5.5 w-5.5 fill-[#f04fa6] text-white" />
          </span>
        </div>

        <h1 className="mt-3.5 inline-flex items-center gap-1.5 text-[22px] font-extrabold text-[#1e1633] dark:text-white">
          <span>{profile.displayName}</span>
          <Heart className="h-4.5 w-4.5 fill-[#f04fa6] text-[#f04fa6]" />
        </h1>
        <p dir="ltr" className="text-xs font-semibold text-[#7a6f99] dark:text-violet-200/75">
          @{profile.username}
        </p>

        {profile.bio && (
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#5c5079] dark:text-violet-100/85">
            {profile.bio}
          </p>
        )}

        {/* 3-Column Bold Centered Stats matching reference screen 8 */}
        <div className="mt-4 grid w-full max-w-xs grid-cols-3 gap-2 tabular-nums">
          <div>
            <p className="text-xl font-extrabold text-[#1e1633] dark:text-white">{profile.followersCount}</p>
            <p className="text-[11px] font-medium text-[#7a6f99] dark:text-violet-200/70">{t.followers}</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-[#1e1633] dark:text-white">{profile.followingCount}</p>
            <p className="text-[11px] font-medium text-[#7a6f99] dark:text-violet-200/70">{t.followingLabel}</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-[#1e1633] dark:text-white">{profile.postsCount}</p>
            <p className="text-[11px] font-medium text-[#7a6f99] dark:text-violet-200/70">{t.profilePosts}</p>
          </div>
        </div>

        {/* Full-Width Frosted Edit Profile / Follow Pill Button */}
        <div className="mt-4 w-full max-w-sm">
          {isOwn ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="liquid-glass-strong min-h-[44px] w-full rounded-full text-sm font-bold text-[#2b2042] dark:text-white transition-transform active:scale-[0.985]"
            >
              {t.editProfile}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleFollow(profile.id)}
              className={`min-h-[44px] w-full rounded-full text-sm font-bold transition-transform active:scale-[0.985] ${
                profile.isFollowing ? 'liquid-glass-strong text-[#2b2042] dark:text-white' : 'liquid-btn-primary'
              }`}
            >
              {profile.isFollowing ? t.following : t.follow}
            </button>
          )}
        </div>
      </div>

      {/* 3 Underline Tabs: Posts · Saved · Liked */}
      <div className="grid grid-cols-3 border-b border-violet-200/70 dark:border-white/10 pt-1">
        {(['posts', 'saved', 'liked'] as const).map((key) => {
          const active = tab === key;
          const label = key === 'posts' ? t.profilePosts : key === 'saved' ? t.profileSaved : t.profileLiked;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`relative pb-3 text-center text-sm font-bold transition-colors ${
                active ? 'text-[#1e1633] dark:text-white' : 'text-[#7a6f99] dark:text-violet-200/65'
              }`}
            >
              {label}
              {active && (
                <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-[#f04fa6] to-[#9c7dff]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Reference 3-Column Tight Photo Grid (screen 8) */}
      {hideOtherPrivate ? (
        <div className="liquid-glass rounded-[28px] py-14 text-center">
          <Lock className="mx-auto h-7 w-7 text-violet-400" />
          <p className="mt-2.5 text-sm text-[#6c618a] dark:text-violet-200/75">{t.privateSavesNotice}</p>
        </div>
      ) : activeList.length === 0 ? (
        <div className="liquid-glass rounded-[28px] py-14 text-center text-sm text-[#6c618a] dark:text-violet-200/75">
          {tab === 'posts' ? t.noProfilePosts : tab === 'saved' ? t.noSavedPosts : t.noLikedPosts}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {activeList.map((post) => (
            <MasonryPostCard
              key={post.id}
              post={post}
              lang={lang}
              gridTile
              onOpen={onOpenPost}
              onToggleLike={onToggleLike}
              onToggleSave={onToggleSave}
              onSelectGame={onSelectGame}
              onSelectAuthor={onSelectAuthor}
            />
          ))}
        </div>
      )}
    </section>
  );
}
