import React, { useState, useRef, useEffect } from "react";
import { Search, ShoppingBag, User, X, ArrowRight } from "lucide-react";
import { STORE_CONFIG } from "../config/storeConfig";
import { CustomerUser, Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import ProductVisual from "./ProductVisual";

interface HeaderProps {
  products: Product[];
  cartCount: number;
  currentUser: CustomerUser | null;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  onSelectProduct: (product: Product) => void;
  onGoHome: () => void;
  onOpenCart: () => void;
  onOpenAuth: (tab?: "login" | "register") => void;
  onOpenAccount: () => void;
}

export default function Header({
  products,
  cartCount,
  currentUser,
  searchQuery,
  onSearchSubmit,
  onSelectProduct,
  onGoHome,
  onOpenCart,
  onOpenAuth,
  onOpenAccount,
}: HeaderProps) {
  const [inputVal, setInputVal] = useState(searchQuery || "");
  const [showDropdown, setShowDropdown] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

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

  const trimmed = inputVal.trim().toLowerCase();
  const suggestions = trimmed
    ? products
        .filter((p) => {
          const specText = Object.values(p.specs || {})
            .flat()
            .join(" ")
            .toLowerCase();
          return (
            p.name.toLowerCase().includes(trimmed) ||
            p.category.toLowerCase().includes(trimmed) ||
            specText.includes(trimmed)
          );
        })
        .slice(0, 6)
    : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    setShowDropdown(false);
    onSearchSubmit(inputVal.trim());
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single-line Store Wordmark */}
        <button
          type="button"
          onClick={() => {
            setInputVal("");
            setShowDropdown(false);
            onGoHome();
          }}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 hover:text-emerald-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded-md"
        >
          {STORE_CONFIG.storeName}
        </button>

        {/* Zone 2: Smart Search Bar with Live Autocomplete */}
        <div ref={searchWrapperRef} className="relative flex-1 max-w-2xl">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={inputVal}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setInputVal(e.target.value);
                setShowDropdown(true);
              }}
              placeholder="Search Shirt, Charger Fan, Kettle, Trimmer..."
              aria-label="Search products"
              className="w-full h-10 sm:h-11 pl-10 pr-20 text-sm bg-zinc-100 hover:bg-zinc-200/60 focus:bg-white rounded-lg border border-transparent focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 outline-none transition-all text-zinc-900 placeholder:text-zinc-500"
            />
            {inputVal && (
              <button
                type="button"
                onClick={() => {
                  setInputVal("");
                  setShowDropdown(false);
                }}
                aria-label="Clear search"
                className="absolute right-14 p-1.5 text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 h-8 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>

          {/* Live Autocomplete Dropdown */}
          {showDropdown && trimmed.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-zinc-200 overflow-hidden z-50">
              {suggestions.length > 0 ? (
                <>
                  <div className="px-4 py-2 bg-zinc-50 border-b border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                    <span>Matching products</span>
                    <span className="tabular-nums">{suggestions.length} shown</span>
                  </div>
                  <ul className="divide-y divide-zinc-100 max-h-80 overflow-y-auto">
                    {suggestions.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowDropdown(false);
                            onSelectProduct(item);
                          }}
                          className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-zinc-50 transition-colors text-left"
                        >
                          <div className="w-12 h-10 rounded-md overflow-hidden bg-zinc-100 shrink-0 border border-zinc-200/60">
                            <ProductVisual src={item.images[0]} alt={item.name} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-zinc-900 truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-zinc-500 truncate">
                              {item.category}
                            </p>
                          </div>
                          <div className="text-sm font-bold text-emerald-800 tabular-nums shrink-0">
                            {formatTaka(item.selling_price)}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="w-full px-4 py-2.5 bg-zinc-50 hover:bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-1.5 border-t border-zinc-100 transition-colors"
                  >
                    <span>
                      View all results and filters for &ldquo;{inputVal.trim()}&rdquo;
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <div className="p-5 text-center text-sm text-zinc-500">
                  No matching products found for &ldquo;{inputVal.trim()}&rdquo;
                </div>
              )}
            </div>
          )}
        </div>

        {/* Zone 3: Cart & Account Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Open shopping cart"
            className="relative h-10 px-3 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="hidden md:inline text-sm font-semibold">Cart</span>
            {cartCount > 0 && (
              <span className="bg-emerald-700 text-white text-[11px] font-bold min-w-[20px] h-5 px-1.5 rounded-md flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="h-10 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline text-sm font-semibold max-w-[110px] truncate">
                {currentUser.fullName.split(" ")[0]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="h-10 px-3.5 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-900 text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
