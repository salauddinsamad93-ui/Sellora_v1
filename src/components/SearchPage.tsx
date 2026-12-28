import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Search,
  Camera,
  X,
  Trash2,
  Clock,
  ArrowUpLeft,
} from "lucide-react";
import { Product } from "../types/store";
import { getSearchSuggestions } from "../utils/searchEngine";
import { AppLanguage, getTranslations } from "../utils/i18n";

interface SearchPageProps {
  products: Product[];
  initialQuery: string;
  searchHistory: string[];
  language: AppLanguage;
  onBack: () => void;
  onSubmitSearch: (query: string) => void;
  onDeleteHistoryItem: (term: string) => void;
  onClearHistory: () => void;
  onOpenImageSearch: () => void;
}

export default function SearchPage({
  products,
  initialQuery,
  searchHistory,
  language,
  onBack,
  onSubmitSearch,
  onDeleteHistoryItem,
  onClearHistory,
  onOpenImageSearch,
}: SearchPageProps) {
  const t = getTranslations(language);
  const [inputVal, setInputVal] = useState(initialQuery || "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputVal(initialQuery || "");
  }, [initialQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  const trimmed = inputVal.trim();

  const suggestions = useMemo(() => {
    if (!trimmed) return [];
    const generated = getSearchSuggestions(trimmed, products, searchHistory);
    const lowerTyped = trimmed.toLowerCase();
    if (!generated.some((g) => g.toLowerCase() === lowerTyped)) {
      return [trimmed, ...generated].slice(0, 8);
    }
    return generated;
  }, [trimmed, products, searchHistory]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    onSubmitSearch(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] bg-white flex flex-col overflow-hidden">
      {/* Top Search Header */}
      <div className="border-b border-zinc-200 bg-white px-2.5 sm:px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 shrink-0">
        <form
          onSubmit={handleFormSubmit}
          className="max-w-4xl mx-auto flex items-center gap-2"
        >
          <button
            type="button"
            onClick={onBack}
            aria-label={t.back}
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="relative flex-1 min-w-0 flex items-center">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={t.typeToSearch}
              aria-label={t.searchBtn}
              className="w-full h-10 pl-9 pr-18 text-sm bg-[#f5f5f5] focus:bg-white rounded-lg border border-zinc-200 focus:border-brand focus:ring-2 focus:ring-brand/15 outline-none transition-all text-zinc-900 placeholder:text-zinc-500"
            />

            <div className="absolute right-1.5 flex items-center gap-0.5">
              {inputVal && (
                <button
                  type="button"
                  onClick={() => {
                    setInputVal("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear input"
                  className="w-7 h-7 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenImageSearch}
                aria-label={t.imageSearchTitle}
                title={t.imageSearchTitle}
                className="w-7 h-7 rounded-md text-zinc-600 hover:text-brand hover:bg-brand/10 flex items-center justify-center transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="h-10 px-3.5 sm:px-4 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            {t.searchBtn}
          </button>
        </form>
      </div>

      {/* Body: Live Suggestions OR Search History */}
      <div className="flex-1 overflow-y-auto bg-[#fafafa]">
        <div className="max-w-4xl mx-auto p-3.5 sm:p-5 space-y-5">
          {trimmed.length > 0 && suggestions.length > 0 ? (
            <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
              <ul
                role="listbox"
                aria-label={t.searchSuggestions}
                className="divide-y divide-zinc-100"
              >
                {suggestions.map((phrase) => {
                  const lower = phrase.toLowerCase();
                  const matchIdx = lower.indexOf(trimmed.toLowerCase());
                  return (
                    <li key={phrase} role="option" aria-selected={false}>
                      <div className="flex items-center hover:bg-brand/5 transition-colors">
                        <button
                          type="button"
                          onClick={() => onSubmitSearch(phrase)}
                          className="flex-1 min-w-0 px-4 py-3 flex items-center gap-3 text-left"
                        >
                          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
                          <span className="text-sm text-zinc-800 truncate">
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
                          onClick={() => {
                            setInputVal(phrase);
                            inputRef.current?.focus();
                          }}
                          aria-label={`Fill ${phrase}`}
                          className="px-3.5 py-3 text-zinc-400 hover:text-brand transition-colors shrink-0"
                        >
                          <ArrowUpLeft className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : (
            <section className="bg-white rounded-xl border border-zinc-200/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
                  <h2 className="text-sm font-bold text-zinc-900 truncate">
                    {t.searchHistoryTitle}
                  </h2>
                </div>

                {searchHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-rose-600 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.clearAll}</span>
                  </button>
                )}
              </div>

              {searchHistory.length === 0 ? (
                <p className="text-xs sm:text-sm text-zinc-500 py-6 text-center">
                  {t.noSearchHistory}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {searchHistory.map((term) => (
                    <div
                      key={term}
                      className="inline-flex items-center rounded-lg bg-[#f5f5f5] border border-zinc-200/80 hover:border-brand/50 transition-colors max-w-full overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onSubmitSearch(term)}
                        className="pl-3 pr-1.5 py-1.5 text-xs sm:text-[13px] font-medium text-zinc-800 hover:text-brand truncate max-w-[200px] transition-colors"
                      >
                        {term}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHistoryItem(term)}
                        aria-label={`Remove ${term}`}
                        className="pr-2 pl-1 py-1.5 text-zinc-400 hover:text-rose-600 transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
