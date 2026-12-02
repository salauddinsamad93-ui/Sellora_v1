import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, Check, X } from "lucide-react";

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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedOptions: SearchableSelectOption[] = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : opt
  );

  const selectedOption = normalizedOptions.find((o) => o.value === value);

  const filtered = query.trim()
    ? normalizedOptions.filter((o) =>
        o.label.toLowerCase().includes(query.trim().toLowerCase())
      )
    : normalizedOptions;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative space-y-1 min-w-0 w-full">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-medium text-zinc-700 block truncate"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white hover:border-zinc-400 focus:border-[#F85606] focus:ring-2 focus:ring-[#F85606]/15 outline-none text-sm text-left flex items-center justify-between gap-2 transition-colors disabled:opacity-50 min-w-0"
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

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-xl border border-zinc-200 shadow-xl overflow-hidden w-full max-w-full">
          <div className="p-2 border-b border-zinc-100 bg-zinc-50">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-8 pl-8 pr-7 text-xs bg-white rounded-md border border-zinc-200 focus:border-[#F85606] outline-none text-zinc-900 placeholder:text-zinc-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear filter"
                  className="absolute right-2 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-52 overflow-y-auto py-1 overscroll-contain"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-xs text-zinc-500 text-center">
                No matching locations
              </li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? "bg-orange-50 text-[#F85606] font-semibold"
                          : "text-zinc-700 hover:bg-zinc-50"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
