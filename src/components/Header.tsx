import React, { useState, useRef, useEffect, useMemo } from "react";
import { Search, Camera, X, ArrowUpLeft } from "lucide-react";
import { Product, StoreInfo } from "../types/store";
import { getSearchSuggestions } from "../utils/searchEngine";
import { AppLanguage, getTranslations } from "../utils/i18n";

interface HeaderProps {
  store: StoreInfo;
  isLoadingStore?: boolean;
  products: Product[];
  searchQuery: string;
  searchHistory: string[];
  language: AppLanguage;
  onSearchSubmit: (query: string) => void;
  onGoHome: () => void;
  onOpenImageSearch: () => void;
}

export default function Header({
  store,
  isLoadingStore = false,
  products,
  searchQuery,
  searchHistory,
  language,
  onSearchSubmit,
  onGoHome,
  onOpenImageSearch,
}: HeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [store.logoUrl]);
  const [inputVal, setInputVal] = useState(searchQuery || "");
  const [showDropdown, setShowDropdown] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const t = getTranslations(language);

  useEffect(() => {
    setInputVal(searchQuery || "");
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const trimmed = inputVal.trim();

  const textSuggestions = useMemo(() => {
    if (!trimmed) return [];
    const generated = getSearchSuggestions(trimmed, products, searchHistory);
    const lowerTyped = trimmed.toLowerCase();
    if (!generated.includes(lowerTyped)) {
      return [lowerTyped, ...generated].slice(0, 7);
    }
    return generated;
  }, [trimmed, products, searchHistory]);

  const executeSearch = (phrase: string) => {
    const clean = phrase.trim();
    if (!clean) return;
    setInputVal(clean);
    setShowDropdown(false);
    onSearchSubmit(clean);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(inputVal);
  };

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

      <div className="w-full max-w-7xl mx-auto px-3 sm:px-5 h-14 sm:h-[60px] flex items-center gap-2.5 sm:gap-5">
        {/* Live Store Branding from Supabase */}
        <button
          type="button"
          onClick={() => {
            setInputVal("");
            setShowDropdown(false);
            onGoHome();
          }}
          className="inline-flex items-center gap-2 font-display text-base sm:text-xl font-extrabold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 max-w-[165px] sm:max-w-[240px] hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
        >
          {isLoadingStore && !displayName && !store.logoUrl ? (
            <span
              aria-label="Loading store"
              className="inline-block h-5 w-24 sm:w-32 rounded bg-zinc-200 animate-pulse"
            />
          ) : (
            <>
              {store.logoUrl && !logoFailed && (
                <img
                  src={store.logoUrl}
                  alt={displayName || "Store logo"}
                  onError={() => setLogoFailed(true)}
                  className="h-7 sm:h-8 w-auto max-w-[38px] sm:max-w-[46px] object-contain rounded shrink-0"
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

        {/* Wide Smart Search Bar with Integrated Camera (Image Search) Icon */}
        <div ref={searchWrapperRef} className="relative flex-1 min-w-0">
          <form
            onSubmit={handleSubmit}
            className="relative flex items-center w-full min-w-0"
          >
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={inputVal}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setInputVal(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchBtn}
              className={`w-full min-w-0 h-9 sm:h-10 pl-9 text-xs sm:text-sm bg-[#f5f5f5] hover:bg-zinc-200/70 focus:bg-white rounded-lg border border-zinc-200 focus:border-brand focus:ring-2 focus:ring-brand/15 outline-none transition-all text-zinc-900 placeholder:text-zinc-500 ${
                inputVal ? "pr-[118px] sm:pr-[132px]" : "pr-[92px] sm:pr-[106px]"
              }`}
            />

            {/* Right Controls Inside Search Bar: Clear + Camera (Image Search) + Search Button */}
            <div className="absolute right-1 flex items-center gap-0.5 sm:gap-1">
              {inputVal && (
                <button
                  type="button"
                  onClick={() => {
                    setInputVal("");
                    setShowDropdown(false);
                  }}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onOpenImageSearch();
                }}
                aria-label={t.imageSearchTitle}
                title={t.imageSearchTitle}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-md text-zinc-600 hover:text-brand hover:bg-brand/10 flex items-center justify-center transition-colors shrink-0"
              >
                <Camera className="w-4 h-4" />
              </button>

              <button
                type="submit"
                aria-label={t.searchBtn}
                className="h-7 sm:h-8 px-2.5 sm:px-3.5 bg-brand hover:bg-brand-hover text-brand-fg text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {t.searchBtn}
              </button>
            </div>
          </form>

          {/* Daraz-Style Vertical Keyword / Text Search Suggestions Dropdown */}
          {showDropdown && trimmed.length > 0 && textSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-zinc-200 overflow-hidden z-50">
              <ul
                role="listbox"
                aria-label={t.searchSuggestions}
                className="divide-y divide-zinc-100 max-h-80 overflow-y-auto"
              >
                {textSuggestions.map((phrase) => {
                  const lower = phrase.toLowerCase();
                  const matchIdx = lower.indexOf(trimmed.toLowerCase());
                  return (
                    <li key={phrase} role="option" aria-selected={false}>
                      <div className="flex items-center hover:bg-brand/5 transition-colors">
                        <button
                          type="button"
                          onClick={() => executeSearch(phrase)}
                          className="flex-1 min-w-0 px-3.5 py-2.5 flex items-center gap-2.5 text-left"
                        >
                          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
                          <span className="text-xs sm:text-sm text-zinc-800 truncate">
                            {matchIdx >= 0 ? (
                              <>
                                {phrase.slice(0, matchIdx)}
                                <strong className="font-bold text-zinc-950">
                                  {phrase.slice(
                                    matchIdx,
                                    matchIdx + trimmed.length
                                  )}
                                </strong>
                                {phrase.slice(matchIdx + trimmed.length)}
                              </>
                            ) : (
                              phrase
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => executeSearch(phrase)}
                          aria-label={`Search ${phrase}`}
                          className="px-3 py-2.5 text-zinc-400 hover:text-brand transition-colors shrink-0"
                        >
                          <ArrowUpLeft className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
