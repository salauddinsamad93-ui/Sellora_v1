import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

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
    `sheet_${Math.random().toString(36).slice(2, 10)}`
  );
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeViaUserAction = () => {
    const shouldPopHistory = pushedHistoryRef.current;
    pushedHistoryRef.current = false;
    onCloseRef.current();
    if (shouldPopHistory && typeof window !== "undefined") {
      try {
        if (window.history.state?.__vexisoSheetOpen === sheetIdRef.current) {
          window.history.back();
        }
      } catch {
        // ignore restricted history access
      }
    }
  };

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;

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
        onCloseRef.current();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeViaUserAction();
      }
    };

    window.addEventListener("popstate", handlePopState);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("keydown", handleKeyDown);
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
  }, [isOpen]);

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
        onClick={closeViaUserAction}
      />

      <div className="relative w-full sm:max-w-md bg-white text-zinc-900 rounded-t-2xl sm:rounded-2xl shadow-2xl border border-zinc-200 max-h-[78vh] flex flex-col overflow-hidden">
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <span className="w-10 h-1 rounded-full bg-zinc-300" />
        </div>

        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0 bg-white">
          <h3 className="text-sm sm:text-base font-bold text-zinc-950 truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={closeViaUserAction}
            aria-label="Close"
            className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ul
          role="radiogroup"
          aria-label={title}
          className="overflow-y-auto divide-y divide-zinc-100 py-1 pb-6 sm:pb-2 bg-white overscroll-contain"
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
                    closeViaUserAction();
                  }}
                  className={`w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    selected
                      ? "bg-brand/8 text-zinc-950"
                      : "bg-white text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block text-sm truncate ${
                        selected
                          ? "font-bold text-zinc-950"
                          : "font-medium text-zinc-800"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {opt.description && (
                      <span className="block text-xs text-zinc-500 mt-0.5">
                        {opt.description}
                      </span>
                    )}
                  </div>

                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      selected
                        ? "border-brand bg-white"
                        : "border-zinc-300 bg-white"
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
