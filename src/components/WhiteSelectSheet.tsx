import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useModalHistoryLayer } from "../lib/navigationStack";

export interface WhiteSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface WhiteSelectSheetProps<T extends string = string> {
  isOpen: boolean;
  title: string;
  value: T;
  options: WhiteSelectOption<T>[];
  onSelect: (value: T) => void;
  onClose: () => void;
}

export default function WhiteSelectSheet<T extends string = string>({
  isOpen,
  title,
  value,
  options,
  onSelect,
  onClose,
}: WhiteSelectSheetProps<T>) {
  const sheetIdRef = useRef(
    `white_select_${Math.random().toString(36).slice(2, 10)}`
  );
  const { closeLayer } = useModalHistoryLayer(
    sheetIdRef.current,
    isOpen,
    onClose,
    { lockBodyScroll: true }
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeLayer();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeLayer]);

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
        onClick={closeLayer}
      />

      <div className="relative w-full sm:max-w-md bg-white dark:bg-[#14171c] text-zinc-900 dark:text-zinc-100 rounded-t-2xl sm:rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 max-h-[78vh] flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <span className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        </div>

        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#14171c]">
          <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-zinc-50 truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={closeLayer}
            aria-label="Close"
            className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ul
          role="radiogroup"
          aria-label={title}
          className="overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 py-1 pb-6 sm:pb-2 bg-white dark:bg-[#14171c] overscroll-contain"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    onSelect(opt.value);
                    closeLayer();
                  }}
                  className={`w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    selected
                      ? "bg-brand/10 text-zinc-950 dark:text-white"
                      : "bg-white dark:bg-[#14171c] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 active:bg-zinc-100 dark:active:bg-zinc-800"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block text-sm truncate ${
                        selected
                          ? "font-bold text-zinc-950 dark:text-white"
                          : "font-medium text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {opt.description && (
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {opt.description}
                      </span>
                    )}
                  </div>

                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      selected
                        ? "border-brand bg-white dark:bg-[#14171c]"
                        : "border-zinc-300 dark:border-zinc-600 bg-white dark:bg-[#14171c]"
                    }`}
                  >
                    {selected && (
                      <span className="w-2.5 h-2.5 rounded-full bg-brand" />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body
  );
}
