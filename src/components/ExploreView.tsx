import { useState } from 'react';
import { Gamepad2, Search, Plus } from 'lucide-react';
import { getTranslations } from '../i18n';
import type { GameCategory, Language } from '../types';

function GameTile({
  game,
  lang,
  onSelect,
}: {
  game: GameCategory;
  lang: Language;
  onSelect: (gameId: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  const displayName = lang === 'ar' ? game.nameAr || game.name : game.name;
  const t = getTranslations(lang);

  return (
    <button
      type="button"
      onClick={() => onSelect(game.id)}
      className="group liquid-glass relative aspect-[4/4.35] w-full overflow-hidden rounded-[26px] text-center transition-all duration-200 hover:-translate-y-1 active:scale-[0.97]"
    >
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(145deg, ${game.accentFrom}, ${game.accentTo})` }}
      >
        {game.coverUrl && !failed ? (
          <img
            src={game.coverUrl}
            alt={displayName}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-white/22 backdrop-blur-md border border-white/40 shadow-inner">
              <Gamepad2 className="h-9 w-9 text-white drop-shadow" />
            </div>
            <span dir="ltr" className="font-display mt-3 text-xl font-extrabold tracking-wide drop-shadow">
              {game.name}
            </span>
          </div>
        )}
      </div>

      {/* Measured contrast scrim matching reference Games screen */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1a1130]/72 via-[#1a1130]/12 to-transparent" />
      <div className="pointer-events-none absolute inset-0 rounded-[26px] ring-1 ring-inset ring-white/55" />

      <div className="absolute inset-x-3 bottom-3.5 flex flex-col items-center text-white">
        <span className="truncate max-w-full text-[16px] font-extrabold tracking-tight drop-shadow-md">
          {displayName}
        </span>
        <span className="mt-0.5 text-[11px] font-medium text-white/85 tabular-nums">
          {game.postsCount} {t.gamePostsCount}
        </span>
      </div>
    </button>
  );
}

export function ExploreView({
  games,
  lang,
  onSelectGame,
  onOpenAddGame,
}: {
  games: GameCategory[];
  lang: Language;
  onSelectGame: (gameId: string) => void;
  onOpenAddGame: () => void;
}) {
  const t = getTranslations(lang);
  const [query, setQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const filtered = query.trim()
    ? games.filter((g) =>
        `${g.name} ${g.nameAr} ${g.genre} ${g.genreAr}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : games;

  return (
    <section className="animate-page-enter space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1e1633] dark:text-white">
            {t.gamesDirectory}
          </h1>
          <p className="mt-0.5 text-xs text-[#6c618a] dark:text-violet-200/75">
            {t.gamesSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSearch((v) => !v)}
          aria-label={t.searchPlaceholder}
          className="liquid-glass-subtle flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#3f335c] dark:text-white"
        >
          <Search className="h-4.5 w-4.5" />
        </button>
      </div>

      {showSearch && (
        <div className="animate-fade-up relative">
          <Search className="pointer-events-none absolute top-1/2 start-4 h-4 w-4 -translate-y-1/2 text-violet-400" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="liquid-input w-full rounded-full py-2.5 ps-10 pe-4 text-sm"
          />
        </div>
      )}

      {/* 2-Column Reference Square-Tall Grid (expands cleanly on tablet/desktop) */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
        {filtered.map((game) => (
          <GameTile key={game.id} game={game} lang={lang} onSelect={onSelectGame} />
        ))}

        {/* "Others" / Add New Game tile matching bottom-right tile of reference Games screen */}
        <button
          type="button"
          onClick={onOpenAddGame}
          className="group liquid-glass relative flex aspect-[4/4.35] w-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-[26px] p-4 text-center transition-all duration-200 hover:-translate-y-1 active:scale-[0.97]"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#f472b6]/22 via-[#c084fc]/22 to-[#7cc4ff]/25 text-[#5b487e] dark:text-violet-200 transition-transform group-hover:scale-105">
            <Gamepad2 className="h-8 w-8" />
          </div>
          <span className="text-[15px] font-extrabold text-[#2b2042] dark:text-white">
            {t.othersTile}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#f04fa6] to-[#9c7dff] px-3 py-1 text-[11px] font-bold text-white shadow-sm">
            <Plus className="h-3.5 w-3.5" />
            {t.addNewGame}
          </span>
        </button>
      </div>
    </section>
  );
}
