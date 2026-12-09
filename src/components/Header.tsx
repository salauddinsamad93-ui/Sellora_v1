import React, { useState, useEffect } from "react";
import { Search, Camera, Bell } from "lucide-react";
import { StoreInfo } from "../types/store";
import { AppLanguage, getTranslations } from "../utils/i18n";

interface HeaderProps {
  store: StoreInfo;
  isLoadingStore?: boolean;
  searchQuery: string;
  unreadNotificationsCount: number;
  language: AppLanguage;
  onOpenSearchPage: () => void;
  onOpenNotifications: () => void;
  onGoHome: () => void;
  onOpenImageSearch: () => void;
}

export default function Header({
  store,
  isLoadingStore = false,
  searchQuery,
  unreadNotificationsCount,
  language,
  onOpenSearchPage,
  onOpenNotifications,
  onGoHome,
  onOpenImageSearch,
}: HeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [store.logoUrl]);

  const t = getTranslations(language);
  const displayName = store.name.trim() || store.slug.trim();

  return (
    <header className="sticky top-0 z-40 w-full max-w-full bg-white border-b border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      {/* Live Seller Announcement Bar (Rendered ONLY when store.announcement_text is set) */}
      {store.announcementText && store.announcementText.trim().length > 0 && (
        <div className="w-full bg-brand text-brand-fg px-3 py-1.5 text-center text-[11px] sm:text-xs font-semibold leading-snug">
          <div className="max-w-7xl mx-auto truncate">
            {store.announcementText.trim()}
          </div>
        </div>
      )}

      <div className="w-full max-w-7xl mx-auto px-3 sm:px-5 h-14 sm:h-[60px] flex items-center gap-2 sm:gap-4">
        {/* Live Store Branding from Supabase */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 font-display text-base sm:text-xl font-extrabold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 max-w-[140px] sm:max-w-[220px] hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
        >
          {isLoadingStore && !displayName && !store.logoUrl ? (
            <span
              aria-label="Loading store"
              className="inline-block h-5 w-20 sm:w-28 rounded bg-zinc-200 animate-pulse"
            />
          ) : (
            <>
              {store.logoUrl && !logoFailed && (
                <img
                  src={store.logoUrl}
                  alt={displayName || "Store logo"}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setLogoFailed(true)}
                  className="h-7 sm:h-8 w-auto max-w-[36px] sm:max-w-[44px] object-contain rounded shrink-0"
                />
              )}
              {displayName && (
                <span className="truncate border-b-2 border-brand pb-0.5">
                  {displayName}
                </span>
              )}
            </>
          )}
        </button>

        {/* Search Trigger Bar -> Opens Dedicated Full-Screen Daraz-Style Search Page */}
        <div className="relative flex-1 min-w-0 flex items-center">
          <div
            role="button"
            tabIndex={0}
            onClick={onOpenSearchPage}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpenSearchPage();
              }
            }}
            aria-label={t.searchPlaceholder}
            className="w-full min-w-0 h-9 sm:h-10 pl-9 pr-[94px] sm:pr-[108px] bg-[#f5f5f5] hover:bg-zinc-200/70 rounded-lg border border-zinc-200 flex items-center cursor-pointer transition-colors relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <span
              className={`text-xs sm:text-sm truncate ${
                searchQuery ? "text-zinc-900 font-medium" : "text-zinc-500"
              }`}
            >
              {searchQuery || t.searchPlaceholder}
            </span>
          </div>

          <div className="absolute right-1 flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={onOpenImageSearch}
              aria-label={t.imageSearchTitle}
              title={t.imageSearchTitle}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-md text-zinc-600 hover:text-brand hover:bg-brand/10 flex items-center justify-center transition-colors shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSearchPage}
              aria-label={t.searchBtn}
              className="h-7 sm:h-8 px-2.5 sm:px-3.5 bg-brand hover:bg-brand-hover text-brand-fg text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {t.searchBtn}
            </button>
          </div>
        </div>

        {/* Customer In-App Notification Bell Icon + Unread Count */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={t.notificationsTitle}
          title={t.notificationsTitle}
          className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Bell className="w-5 h-5" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none ring-2 ring-white">
              {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

