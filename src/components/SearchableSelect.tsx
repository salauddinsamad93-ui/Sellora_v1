import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X } from "lucide-react";

interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  id?: string;
  label?: string;
  value: string;
  options: (string | SearchableSelectOption)[];
  placeholder?: string;
  searchPlaceholder?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

interface DropdownCoords {
  top: number;
  left: number;
  width: number;
  maxListHeight: number;
  openUpward: boolean;
}

export default function SearchableSelect({
  id,
  label,
  value,
  options,
  placeholder = "Select...",
  searchPlaceholder = "Type to search...",
  onChange,
  disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [isMobileSheet, setIsMobileSheet] = useState(false);
  const [coords, setCoords] = useState<DropdownCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetIdRef = useRef(
    `loc_sheet_${Math.random().toString(36).slice(2, 10)}`
  );
  const pushedHistoryRef = useRef(false);

  const normalizedOptions: SearchableSelectOption[] = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : opt
  );

  const selectedOption = normalizedOptions.find((o) => o.value === value);

  const filtered = query.trim()
    ? normalizedOptions.filter((o) =>
        o.label.toLowerCase().includes(query.trim().toLowerCase())
      )
    : normalizedOptions;

  const updatePosition = useCallback(() => {
    if (typeof window === "undefined") return;
    const mobile = window.innerWidth < 640;
    setIsMobileSheet(mobile);

    if (mobile || !triggerRef.current) {
      setCoords(null);
      return;
    }

    const rect = triggerRef.current.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    // Leave safe margin from bottom nav / footer / viewport edges
    const spaceBelow = viewportH - rect.bottom - 20;
    const spaceAbove = rect.top - 20;
    const searchBarH = 54;
    const desiredListH = 240;

    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxListHeight = Math.max(
      140,
      Math.min(desiredListH, availableSpace - searchBarH)
    );

    const width = Math.min(Math.max(rect.width, 220), viewportW - 24);
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));

    setCoords({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      maxListHeight,
      openUpward,
    });
  }, []);

  const closeCleanly = useCallback(() => {
    const shouldPop = pushedHistoryRef.current;
    pushedHistoryRef.current = false;
    setOpen(false);
    if (shouldPop && typeof window !== "undefined") {
      try {
        if (window.history.state?.__vexisoSheetOpen === sheetIdRef.current) {
          window.history.back();
        }
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }

    updatePosition();
    const focusTimer = window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        inputRef.current?.focus();
      }
    }, 30);

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      closeCleanly();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCleanly();
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updatePosition, closeCleanly]);

  // Lock body scroll & push history entry when mobile bottom-sheet is open
  useEffect(() => {
    if (!open || !isMobileSheet || typeof window === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    try {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      if (currentState.__vexisoSheetOpen !== sheetIdRef.current) {
        window.history.pushState(
          {
            ...currentState,
            __vexisoSheetOpen: sheetIdRef.current,
          },
          ""
        );
        pushedHistoryRef.current = true;
      }
    } catch {
      pushedHistoryRef.current = false;
    }

    const handlePopState = (event: PopStateEvent) => {
      if (!pushedHistoryRef.current) return;
      if (event.state?.__vexisoSheetOpen !== sheetIdRef.current) {
        pushedHistoryRef.current = false;
        setOpen(false);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("popstate", handlePopState);
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        try {
          if (window.history.state?.__vexisoSheetOpen === sheetIdRef.current) {
            window.history.back();
          }
        } catch {
          // ignore
        }
      }
    };
  }, [open, isMobileSheet]);

  const handleSelect = (val: string) => {
    onChange(val);
    closeCleanly();
  };

  const renderSearchBar = () => (
    <div className="p-2.5 border-b border-zinc-100 bg-zinc-50 shrink-0">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-zinc-400 absolute left-2.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full h-9 pl-8.5 pr-8 text-sm sm:text-xs bg-white rounded-lg border border-zinc-200 focus:border-brand outline-none text-zinc-900 placeholder:text-zinc-400"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear filter"
            className="absolute right-2.5 text-zinc-400 hover:text-zinc-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  const renderOptionsList = (maxHeightPx?: number) => (
    <ul
      role="listbox"
      style={maxHeightPx ? { maxHeight: `${maxHeightPx}px` } : undefined}
      className={`${
        maxHeightPx ? "overflow-y-auto" : "flex-1 overflow-y-auto"
      } py-1 pb-6 sm:pb-2 overscroll-contain`}
    >
      {filtered.length === 0 ? (
        <li className="px-4 py-6 text-xs text-zinc-500 text-center">
          No matching locations
        </li>
      ) : (
        filtered.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <li key={opt.value} role="option" aria-selected={isSelected}>
              <button
                type="button"
                onClick={() => handleSelect(opt.value)}
                className={`w-full px-4 sm:px-3 py-3 sm:py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? "bg-brand/10 text-brand font-semibold"
                    : "text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span
                  aria-hidden="true"
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? "border-brand bg-white"
                      : "border-zinc-300 bg-white"
                  }`}
                >
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-brand" />
                  )}
                </span>
              </button>
            </li>
          );
        })
      )}
    </ul>
  );

  const portalMenu =
    open && typeof document !== "undefined"
      ? createPortal(
          isMobileSheet ? (
            <div
              className="fixed inset-0 z-[90] flex items-end justify-center"
              role="dialog"
              aria-modal="true"
              aria-label={label || placeholder}
            >
              <div
                className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
                onClick={closeCleanly}
              />
              <div
                ref={dropdownRef}
                className="relative w-full bg-white rounded-t-2xl shadow-2xl border-t border-zinc-200 max-h-[76vh] flex flex-col overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
                  <span className="text-sm font-bold text-zinc-950 truncate">
                    {label || placeholder}
                  </span>
                  <button
                    type="button"
                    onClick={closeCleanly}
                    aria-label="Close selector"
                    className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {renderSearchBar()}
                {renderOptionsList()}
              </div>
            </div>
          ) : coords ? (
            <div
              ref={dropdownRef}
              style={{
                position: "fixed",
                left: `${coords.left}px`,
                width: `${coords.width}px`,
                top: `${coords.top}px`,
                transform: coords.openUpward ? "translateY(-100%)" : undefined,
              }}
              className="z-[90] bg-white rounded-xl border border-zinc-200 shadow-2xl flex flex-col overflow-hidden"
            >
              {renderSearchBar()}
              {renderOptionsList(coords.maxListHeight)}
            </div>
          ) : null,
          document.body
        )
      : null;

  return (
    <div className="relative space-y-1 min-w-0 w-full">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-medium text-zinc-700 block truncate"
        >
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white hover:border-zinc-400 focus:border-brand focus:ring-2 focus:ring-brand/15 outline-none text-sm text-left flex items-center justify-between gap-2 transition-colors disabled:opacity-50 min-w-0"
      >
        <span
          className={`truncate ${
            selectedOption ? "text-zinc-900 font-medium" : "text-zinc-400"
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {portalMenu}
    </div>
  );
}
