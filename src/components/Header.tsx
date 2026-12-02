import React, { useState, useRef, useEffect } from "react";
import { Search, ShoppingCart, User, X, ArrowRight } from "lucide-react";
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
    <header className="sticky top-0 z-40 w-full max-w-full bg-white border-b border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="w-full max-w-7xl mx-auto px-2.5 sm:px-5 h-14 sm:h-[60px] flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Single-line Store Wordmark */}
        <button
          type="button"
          onClick={() => {
            setInputVal("");
            setShowDropdown(false);
            onGoHome();
          }}
          className="font-display text-base sm:text-xl font-extrabold tracking-tight text-[#F85606] whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606] rounded"
        >
          {STORE_CONFIG.storeName}
        </button>

        {/* Zone 2: Smart Search Bar with Live Autocomplete */}
        <div ref={searchWrapperRef} className="relative flex-1 min-w-0 max-w-2xl">
          <form onSubmit={handleSubmit} className="relative flex items-center w-full min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute left-2.5 sm:left-3 pointer-events-none" />
            <input
              type="text"
              value={inputVal}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setInputVal(e.target.value);
                setShowDropdown(true);
              }}
              placeholder="Search Shirt, Fan..."
              aria-label="Search products"
              className="w-full min-w-0 h-9 sm:h-10 pl-8 sm:pl-9 pr-14 sm:pr-20 text-xs sm:text-sm bg-[#f5f5f5] hover:bg-zinc-200/70 focus:bg-white rounded-lg border border-zinc-200 focus:border-[#F85606] focus:ring-2 focus:ring-[#F85606]/15 outline-none transition-all text-zinc-900 placeholder:text-zinc-500"
            />
            {inputVal && (
              <button
                type="button"
                onClick={() => {
                  setInputVal("");
                  setShowDropdown(false);
                }}
                aria-label="Clear search"
                className="absolute right-12 sm:right-16 p-1 text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-1 h-7 sm:h-8 px-2 sm:px-3.5 bg-[#F85606] hover:bg-[#e04a02] text-white text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>

          {/* Live Autocomplete Dropdown */}
          {showDropdown && trimmed.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-zinc-200 overflow-hidden z-50">
              {suggestions.length > 0 ? (
                <>
                  <div className="px-3.5 py-2 bg-[#f5f5f5] border-b border-zinc-200/70 flex items-center justify-between text-xs text-zinc-500">
                    <span>Product suggestions</span>
                    <span className="tabular-nums">{suggestions.length} found</span>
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
                          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-orange-50/50 transition-colors text-left"
                        >
                          <div className="w-11 h-9 rounded-md overflow-hidden bg-zinc-100 shrink-0 border border-zinc-200/70">
                            <ProductVisual src={item.images[0]} alt={item.name} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-zinc-900 truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-zinc-500 truncate">
                              {item.category}
                            </p>
                          </div>
                          <div className="text-sm font-bold text-[#F85606] tabular-nums shrink-0">
                            {formatTaka(item.selling_price)}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="w-full px-4 py-2.5 bg-orange-50/70 hover:bg-orange-100/70 text-[#F85606] text-xs font-semibold flex items-center justify-center gap-1.5 border-t border-zinc-100 transition-colors"
                  >
                    <span>
                      See all results & filters for &ldquo;{inputVal.trim()}&rdquo;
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
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Open shopping cart"
            className="relative h-9 sm:h-10 px-2.5 sm:px-3 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
          >
            <ShoppingCart className="w-5 h-5" />
            <span className="hidden md:inline text-sm font-semibold">Cart</span>
            {cartCount > 0 && (
              <span className="bg-[#F85606] text-white text-[11px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline text-sm font-semibold max-w-[96px] truncate">
                {currentUser.fullName.split(" ")[0]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg border border-zinc-300 hover:border-[#F85606] hover:text-[#F85606] text-zinc-800 text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Login</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
