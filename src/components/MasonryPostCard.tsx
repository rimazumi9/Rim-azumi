import { useState } from 'react';
import { Heart, Bookmark, MessageCircle, Share2, Gamepad2, BadgeCheck } from 'lucide-react';
import { formatRelativeTime } from '../i18n';
import type { Language, PostItem } from '../types';
import { Avatar } from './Avatar';

interface MasonryPostCardProps {
  post: PostItem;
  lang: Language;
  compact?: boolean;
  onOpen: (post: PostItem) => void;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onSelectGame: (gameId: string) => void;
  onSelectAuthor: (userId: string) => void;
  onShare?: (post: PostItem) => void;
}

export function MasonryPostCard({
  post,
  lang,
  compact = false,
  onOpen,
  onToggleLike,
  onToggleSave,
  onSelectGame,
  onSelectAuthor,
  onShare,
}: MasonryPostCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [heartPop, setHeartPop] = useState(false);
  const gameName = lang === 'ar' ? post.game.nameAr || post.game.name : post.game.name;

  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), 320);
    onToggleLike(post);
  };

  const handleSaveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleSave(post);
  };

  const handleShareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onShare?.(post);
  };

  if (compact) {
    return (
      <article
        onClick={() => onOpen(post)}
        className="masonry-item group cursor-pointer"
      >
        <div className="liquid-glass overflow-hidden rounded-[22px] p-1.5 transition-all duration-200 hover:-translate-y-0.5">
          <div
            className="relative w-full overflow-hidden rounded-[17px] bg-violet-100/70 dark:bg-violet-950/50"
            style={{ aspectRatio: `${1 / Math.max(0.68, Math.min(1.55, post.aspectRatio || 1.2))}` }}
          >
            {!imgFailed ? (
              <img
                src={post.imageUrl}
                alt={post.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            ) : (
              <div
                className="flex h-full w-full flex-col items-center justify-center p-3 text-white"
                style={{ background: `linear-gradient(135deg, ${post.game.accentFrom}, ${post.game.accentTo})` }}
              >
                <Gamepad2 className="h-7 w-7" />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between px-1.5 pb-1 pt-2 text-[11px] text-[#4c3f6b] dark:text-violet-100 tabular-nums">
            <button
              type="button"
              onClick={handleLikeClick}
              className="inline-flex items-center gap-1 font-semibold"
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  post.likedByMe ? 'fill-[#f04fa6] text-[#f04fa6]' : 'text-[#f04fa6]'
                } ${heartPop ? 'animate-pop-heart' : ''}`}
              />
              {post.likesCount}
            </button>
            <span className="inline-flex items-center gap-1 text-[#6c618a] dark:text-violet-200/75">
              <MessageCircle className="h-3.5 w-3.5" />
              {post.commentsCount}
            </span>
            <button
              type="button"
              onClick={handleSaveClick}
              aria-label="Save"
              className="transition-transform active:scale-90"
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${
                  post.savedByMe ? 'fill-[#9c7dff] text-[#9c7dff]' : 'text-[#6c618a] dark:text-violet-200/80'
                }`}
              />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className="masonry-item group cursor-pointer"
      onClick={() => onOpen(post)}
    >
      <div className="liquid-glass overflow-hidden rounded-[24px] p-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(124,92,200,0.18)]">
        {/* Compact Reference Author Row */}
        <div className="flex items-center justify-between gap-2 px-1.5 pb-2 pt-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectAuthor(post.author.id);
            }}
            className="flex min-w-0 items-center gap-2 text-start"
          >
            <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={26} />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1">
                <span className="truncate text-[12px] font-bold text-[#1e1633] dark:text-white">
                  {post.author.displayName}
                </span>
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 fill-[#f04fa6] text-white dark:text-[#1f1734]" />
              </div>
              <span className="block text-[10px] text-[#7a6f99] dark:text-violet-200/70">
                {formatRelativeTime(post.createdAt, lang)}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectGame(post.game.id);
            }}
            className="max-w-[82px] shrink-0 truncate rounded-full bg-white/75 dark:bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-[#7c3aed] dark:text-violet-200 border border-white/80 dark:border-white/15"
          >
            {gameName}
          </button>
        </div>

        {/* Full-bleed Rounded Pinterest Media Frame */}
        <div
          className="relative w-full overflow-hidden rounded-[18px] bg-violet-100/70 dark:bg-violet-950/50"
          style={{ aspectRatio: `${1 / Math.max(0.66, Math.min(1.62, post.aspectRatio || 1.2))}` }}
        >
          {!imgFailed ? (
            <img
              src={post.imageUrl}
              alt={post.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-white"
              style={{
                background: `linear-gradient(135deg, ${post.game.accentFrom}, ${post.game.accentTo})`,
              }}
            >
              <Gamepad2 className="h-8 w-8 opacity-90" />
              <span className="mt-2 text-xs font-semibold">{gameName}</span>
            </div>
          )}
        </div>

        {/* Post Title */}
        <h3 className="mt-2.5 truncate px-1.5 text-[12.5px] font-semibold text-[#1e1633] dark:text-white">
          {post.title}
        </h3>

        {/* Reference Social Action Strip */}
        <div className="mt-1.5 flex items-center justify-between px-1.5 pb-1 text-[11.5px] font-semibold text-[#4c3f6b] dark:text-violet-100 tabular-nums">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLikeClick}
              aria-label="Like"
              className="inline-flex min-h-[28px] items-center gap-1 transition-transform active:scale-90"
            >
              <Heart
                className={`h-4 w-4 ${
                  post.likedByMe
                    ? 'fill-[#f04fa6] text-[#f04fa6]'
                    : 'fill-[#f04fa6]/18 text-[#f04fa6]'
                } ${heartPop ? 'animate-pop-heart' : ''}`}
              />
              <span>{post.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(post);
              }}
              aria-label="Comments"
              className="inline-flex min-h-[28px] items-center gap-1 text-[#5f537e] dark:text-violet-200/85"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{post.commentsCount}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveClick}
              aria-label="Save"
              className="inline-flex min-h-[28px] items-center transition-transform active:scale-90"
            >
              <Bookmark
                className={`h-4 w-4 ${
                  post.savedByMe
                    ? 'fill-[#8b5cf6] text-[#8b5cf6]'
                    : 'text-[#5f537e] dark:text-violet-200/85'
                }`}
              />
            </button>

            {onShare && (
              <button
                type="button"
                onClick={handleShareClick}
                aria-label="Share"
                className="inline-flex min-h-[28px] items-center text-[#5f537e] dark:text-violet-200/85 transition-transform active:scale-90"
              >
                <Share2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
